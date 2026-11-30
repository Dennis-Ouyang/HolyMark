//! HolyMark 后端：文件夹、读写、版本库、外部修改监听。
mod demo;
mod export;
mod fsops;
mod import;
mod menuspec;
mod preview;
#[cfg(target_os = "macos")]
mod menu;
mod versions;
mod xml;

use notify::{RecommendedWatcher, RecursiveMode, Watcher};
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use tauri::{Emitter, State};
use fsops::slash;
use versions::{Meta, Source, Store};

#[derive(Default)]
struct Inner {
    root: Option<PathBuf>,
    /// 单独打开的文件（从访达 / 资源管理器双击、不在当前工作区里）：只读这一个文件，只监听它
    single: Option<PathBuf>,
    /// 应用自己的数据目录，单独打开的文件的版本存在这里
    data_dir: Option<PathBuf>,
    /// 编辑器自己最近写入的内容，用来区分外部修改。键用 key() 统一过斜杠方向
    written: HashMap<String, String>,
    merge_ms: u64,
    /// 用户在「存储为」窗口里亲自选过的保存位置（可以在文件夹以外），只有这些允许写到文件夹外面
    granted: HashSet<String>,
    /// 可以单独打开（open_single）的文件：系统交来的（访达 / 资源管理器双击、命令行参数）或用户在系统文件窗口里亲自选的。
    /// 页面被注入脚本时，不能拿任意路径调 open_single 再借单文件模式写进去
    openable: HashSet<String>,
}

#[derive(Default)]
struct AppState {
    inner: Arc<Mutex<Inner>>,
    watcher: Mutex<Option<RecommendedWatcher>>,
    /// 从访达 / 资源管理器打开、但前端还没来得及处理的文件
    pending_open: Arc<Mutex<Vec<String>>>,
    fonts: Mutex<Option<Vec<FontFamily>>>,
}

#[derive(Serialize, Clone)]
struct FontFamily {
    /// CSS 里用的名字
    name: String,
    /// 给用户看的名字（有中文名时用中文名）
    display: String,
    /// 是否包含中文字形
    cjk: bool,
}

fn err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

/// written 表的键：同一个文件不管前端传来的是 C:/a/b.md，还是文件监听给的 C:\\a\\b.md，都对得上
fn key(p: &Path) -> String {
    slash(p)
}

/* ---------- 路径校验 ----------
   页面一旦被注入脚本（比如文稿里的恶意 HTML），就能调用这里的全部命令。
   所以写入、删除、移动类命令只接受当前打开的文件夹里的路径；
   要写到文件夹外面（导出），必须是用户在系统「存储为」窗口里亲自选的位置（见 pick_save）。
   读取类命令不限制：预览文件夹外的文件、插入文件夹外的图片都是正常用法。 */

/// 路径必须在当前打开的文件夹里
fn guard(state: &State<AppState>, p: &Path) -> Result<(), String> {
    let i = state.inner.lock().unwrap();
    let root = i.root.as_ref().ok_or("还没有打开文件夹")?;
    if fsops::within(root, p) {
        Ok(())
    } else {
        Err(format!("不能改动文件夹以外的文件：{}", slash(p)))
    }
}

/// 用户亲自选过（系统窗口）或从访达 / 资源管理器打开过的文件夹，存在应用配置目录里。
/// 只有这些文件夹能作为工作区打开，免得注入的脚本把整个磁盘当成「打开的文件夹」。
fn known_roots_file(app: &tauri::AppHandle) -> Option<PathBuf> {
    use tauri::Manager;
    app.path().app_config_dir().ok().map(|d| d.join("known-folders.json"))
}

fn read_known_roots(app: &tauri::AppHandle) -> Option<Vec<String>> {
    let f = known_roots_file(app)?;
    let s = std::fs::read_to_string(f).ok()?;
    serde_json::from_str(&s).ok()
}

fn remember_root(app: &tauri::AppHandle, dir: &Path) {
    let Some(f) = known_roots_file(app) else { return };
    let mut list = read_known_roots(app).unwrap_or_default();
    let k = key(&fsops::lexical(dir));
    if !list.contains(&k) {
        list.push(k);
        if let Some(d) = f.parent() {
            let _ = std::fs::create_dir_all(d);
        }
        let _ = std::fs::write(&f, serde_json::to_string(&list).unwrap_or_default());
    }
}

/// 第一次运行这个版本时还没有名单（老用户上次打开的文件夹在前端的设置里），这时放行并记下来
fn root_allowed(app: &tauri::AppHandle, dir: &Path) -> bool {
    match read_known_roots(app) {
        None => true,
        Some(list) => list.contains(&key(&fsops::lexical(dir))),
    }
}

/// 在文件夹里，或者是用户亲自选过的保存位置，或者是单独打开的那一个文件（同一文件夹里的其他文件仍然不行）
fn guard_write(state: &State<AppState>, p: &Path) -> Result<(), String> {
    {
        let i = state.inner.lock().unwrap();
        let k = key(&fsops::lexical(p));
        if i.granted.contains(&k) {
            return Ok(());
        }
        if i.root.is_none() && i.single.as_ref().is_some_and(|f| key(&fsops::lexical(f)) == k) {
            return Ok(());
        }
    }
    guard(state, p)
}

/// 删除暂存区（.holymark/trash）里的路径
fn guard_staged(state: &State<AppState>, p: &Path) -> Result<(), String> {
    let i = state.inner.lock().unwrap();
    let root = i.root.as_ref().ok_or("还没有打开文件夹")?;
    if fsops::within(&root.join(".holymark").join("trash"), p) {
        Ok(())
    } else {
        Err("不是暂存的文件".into())
    }
}

/// 文件监听关心的文件类型：文稿（外部修改要记版本、合并），文献库（Zotero 这类程序改写后通知前端重读，N21）
#[derive(Debug, PartialEq, Clone, Copy)]
enum Watched {
    Markdown,
    Bib,
}

fn watched(p: &Path) -> Option<Watched> {
    match p.extension()?.to_str()?.to_ascii_lowercase().as_str() {
        "md" | "markdown" => Some(Watched::Markdown),
        "bib" => Some(Watched::Bib),
        _ => None,
    }
}

fn rel(root: &Path, p: &Path) -> String {
    p.strip_prefix(root).unwrap_or(p).to_string_lossy().replace('\\', "/")
}

/// 单独打开的文件的版本库：应用数据目录下，按文件的绝对路径分开记（键就是绝对路径）
fn single_store(data_dir: &Path) -> Store {
    Store::at(data_dir.join("single-file-versions"))
}

/// 这个文件的版本存在哪个版本库、用什么键：工作区里的用 .holymark/ 和相对路径；单独打开的用应用数据目录和绝对路径
fn locate(i: &Inner, p: &Path) -> Option<(Store, String)> {
    if let Some(root) = &i.root {
        if p.starts_with(root) {
            return Some((Store::new(root), rel(root, p)));
        }
    }
    if let (Some(single), Some(data)) = (&i.single, &i.data_dir) {
        if key(single) == key(p) {
            return Some((single_store(data), key(p)));
        }
    }
    None
}

/// 文件被外部程序写过：先给编辑器里最后保存的状态留一个自动版本，再记外部写入的版本，通知前端
fn on_external_write(inner: &Arc<Mutex<Inner>>, handle: &tauri::AppHandle, p: &Path) {
    let Ok(now) = std::fs::read_to_string(p) else { return };
    let (prev, merge, loc) = {
        let i = inner.lock().unwrap();
        (i.written.get(&key(p)).cloned(), i.merge_ms, locate(&i, p))
    };
    if prev.as_deref() == Some(now.as_str()) {
        return; // 编辑器自己写的
    }
    let Some((store, file)) = loc else { return };
    if let Some(prev) = prev {
        let _ = store.save(&file, &prev, Source::Auto, None, None, merge);
    }
    let version = store.save(&file, &now, Source::External, None, None, merge).ok().flatten();
    inner.lock().unwrap().written.insert(key(p), now);
    let _ = handle.emit("external-change", ExternalChange { path: slash(p), version });
}

#[derive(Serialize, Clone)]
struct ExternalChange {
    path: String,
    version: Option<Meta>,
}

#[tauri::command]
fn open_folder(app: tauri::AppHandle, state: State<AppState>, root: String) -> Result<Vec<fsops::Node>, String> {
    let rootp = PathBuf::from(&root);
    if !rootp.is_absolute() || !rootp.is_dir() {
        return Err("找不到这个文件夹".into());
    }
    if !root_allowed(&app, &rootp) {
        return Err("请用「打开文件夹…」重新选择这个文件夹".into());
    }
    remember_root(&app, &rootp);
    let tree = fsops::tree(&rootp).map_err(err)?;
    {
        let r = rootp.clone();
        std::thread::spawn(move || purge_staged(&r));
    }
    {
        let mut i = state.inner.lock().unwrap();
        i.root = Some(rootp.clone());
        i.single = None;
        i.written.clear();
        if i.merge_ms == 0 {
            i.merge_ms = 5000;
        }
    }
    let inner = state.inner.clone();
    let handle = app.clone();
    // 图片、PDF 预览走 asset 协议：打开的文件夹整个放行（静态范围之外的位置，比如另一个磁盘）
    {
        use tauri::Manager;
        let _ = app.asset_protocol_scope().allow_directory(&rootp, true);
    }
    let mut w = notify::recommended_watcher(move |res: notify::Result<notify::Event>| {
        let Ok(ev) = res else { return };
        if !(ev.kind.is_modify() || ev.kind.is_create()) {
            return;
        }
        for p in ev.paths {
            if p.components().any(|c| c.as_os_str() == ".holymark") {
                continue;
            }
            match watched(&p) {
                Some(Watched::Markdown) => on_external_write(&inner, &handle, &p),
                Some(Watched::Bib) => {
                    let _ = handle.emit("bib-change", slash(&p));
                }
                None => {}
            }
        }
    })
    .map_err(err)?;
    w.watch(&rootp, RecursiveMode::Recursive).map_err(err)?;
    *state.watcher.lock().unwrap() = Some(w);
    Ok(tree)
}

/// 关闭文件夹：停止监听，回到没有打开工作区的状态
#[tauri::command]
fn close_folder(state: State<AppState>) {
    *state.watcher.lock().unwrap() = None;
    let mut i = state.inner.lock().unwrap();
    i.root = None;
    i.single = None;
    i.written.clear();
}

/// 单独打开一个文件（不在当前工作区里）：不扫描目录树，不在那个文件夹里写任何东西。
/// 只监听这个文件：监听它所在的目录（很多程序保存时先写临时文件再改名），但只处理这一个文件。
#[tauri::command]
fn open_single(app: tauri::AppHandle, state: State<AppState>, path: String) -> Result<(), String> {
    let p = PathBuf::from(&path);
    if !p.is_file() {
        return Err("找不到这个文件".into());
    }
    let dir = p.parent().ok_or("没有上一级文件夹")?.to_path_buf();
    {
        let mut i = state.inner.lock().unwrap();
        // 只接受系统交来的、或用户在文件窗口里亲自选的文件
        if !i.openable.contains(&key(&fsops::lexical(&p))) {
            return Err("请用「打开文件夹…」或在访达、资源管理器里双击打开这个文件".into());
        }
        i.root = None;
        i.single = Some(p.clone());
        i.written.clear();
        if i.merge_ms == 0 {
            i.merge_ms = 5000;
        }
    }
    let inner = state.inner.clone();
    let handle = app.clone();
    let target = key(&p);
    let mut w = notify::recommended_watcher(move |res: notify::Result<notify::Event>| {
        let Ok(ev) = res else { return };
        if !(ev.kind.is_modify() || ev.kind.is_create()) {
            return;
        }
        for q in ev.paths {
            if key(&q) == target {
                on_external_write(&inner, &handle, &q);
            }
        }
    })
    .map_err(err)?;
    w.watch(&dir, RecursiveMode::NonRecursive).map_err(err)?;
    *state.watcher.lock().unwrap() = Some(w);
    // 文稿里的图片（同一文件夹和它下面的 assets/ 之类）走 asset 协议显示
    {
        use tauri::Manager;
        let _ = app.asset_protocol_scope().allow_directory(&dir, true);
    }
    Ok(())
}

/// 单独打开的文件改用「所在文件夹」作工作区：之前的版本搬进那个文件夹的 .holymark/（没有版本就什么都不写）。
/// 这是用户亲自点的「打开所在文件夹」，所以把那个文件夹记进已知名单，接下来的 open_folder 才不会被拦下。
/// 只认当前单独打开的那个文件和它的上一级文件夹。
#[tauri::command]
fn adopt_single(app: tauri::AppHandle, state: State<AppState>, path: String, root: String) -> Result<usize, String> {
    let (p, r) = (PathBuf::from(&path), PathBuf::from(&root));
    let data = {
        let i = state.inner.lock().unwrap();
        let single = i.single.as_ref().ok_or("没有单独打开的文件")?;
        if key(&fsops::lexical(single)) != key(&fsops::lexical(&p)) || single.parent().map(|d| key(&fsops::lexical(d))) != Some(key(&fsops::lexical(&r))) {
            return Err("只能打开这个文件所在的文件夹".into());
        }
        i.data_dir.clone().ok_or("找不到应用数据目录")?
    };
    remember_root(&app, &r);
    Store::new(&r).import(&single_store(&data), &key(&p), &rel(&r, &p)).map_err(err)
}

#[tauri::command]
fn list_tree(root: String) -> Result<Vec<fsops::Node>, String> {
    fsops::tree(Path::new(&root)).map_err(err)
}

#[tauri::command]
fn read_text(state: State<AppState>, path: String) -> Result<String, String> {
    let p = PathBuf::from(&path);
    let s = fsops::read_text(&p).map_err(err)?;
    state.inner.lock().unwrap().written.insert(key(&p), s.clone());
    Ok(s)
}

#[tauri::command]
fn write_text(state: State<AppState>, path: String, content: String) -> Result<(), String> {
    let p = PathBuf::from(&path);
    guard_write(&state, &p)?;
    state.inner.lock().unwrap().written.insert(key(&p), content.clone());
    fsops::write_text(&p, &content).map_err(err)
}

fn store_for(state: &State<AppState>, path: &str) -> Result<(Store, String, u64), String> {
    let i = state.inner.lock().unwrap();
    let (store, file) = locate(&i, Path::new(path)).ok_or("还没有打开文件夹")?;
    Ok((store, file, i.merge_ms))
}

#[tauri::command]
fn save_version(
    state: State<AppState>,
    path: String,
    content: String,
    source: Source,
    name: Option<String>,
    note: Option<String>,
) -> Result<Option<Meta>, String> {
    let (store, file, merge) = store_for(&state, &path)?;
    store.save(&file, &content, source, name, note, merge).map_err(err)
}

#[tauri::command]
fn list_versions(state: State<AppState>, path: String) -> Result<Vec<Meta>, String> {
    let (store, file, _) = store_for(&state, &path)?;
    // 稀疏规则（G7）：自动版本一天内全留，两周内每小时一个，更早每天一个；你保存的全留
    Ok(versions::thin(&store.records(&file), versions::now_ms()).into_iter().rev().map(Meta::from).collect())
}

#[tauri::command]
fn read_version(state: State<AppState>, path: String, id: String) -> Result<String, String> {
    let (store, file, _) = store_for(&state, &path)?;
    let recs = store.records(&file);
    let r = recs.iter().find(|r| r.id == id).ok_or("找不到这个版本")?;
    store.content(r).map_err(err)
}

/// 目录里不重名的文件路径：重名时加 -1、-2…
fn unique_path(dir: &Path, stem: &str, ext: &str) -> PathBuf {
    let mut dest = dir.join(format!("{}{}", stem, ext));
    let mut n = 1;
    while dest.exists() {
        dest = dir.join(format!("{}-{}{}", stem, n, ext));
        n += 1;
    }
    dest
}

/// 把图片等文件复制进文件夹（默认放在文档旁的 assets/），返回新路径
#[tauri::command]
fn copy_into_folder(state: State<AppState>, src: String, dir: String) -> Result<String, String> {
    let srcp = PathBuf::from(&src);
    let dirp = PathBuf::from(&dir);
    guard(&state, &dirp)?;
    if !srcp.is_file() {
        return Err("只能复制文件".into());
    }
    std::fs::create_dir_all(&dirp).map_err(err)?;
    let stem = srcp.file_stem().and_then(|s| s.to_str()).unwrap_or("image").to_string();
    let ext = srcp.extension().and_then(|s| s.to_str()).map(|e| format!(".{}", e)).unwrap_or_default();
    let dest = unique_path(&dirp, &stem, &ext);
    std::fs::copy(&srcp, &dest).map_err(err)?;
    Ok(slash(&dest))
}

/// 保存粘贴或拖进来的图片（base64），返回新路径
#[tauri::command]
fn save_image(state: State<AppState>, dir: String, name: String, data: String) -> Result<String, String> {
    use base64::Engine;
    let bytes = base64::engine::general_purpose::STANDARD.decode(data.as_bytes()).map_err(err)?;
    let dirp = PathBuf::from(&dir);
    guard(&state, &dirp)?;
    std::fs::create_dir_all(&dirp).map_err(err)?;
    let np = Path::new(Path::new(&name).file_name().ok_or("文件名不对")?);
    let stem = np.file_stem().and_then(|s| s.to_str()).unwrap_or("image");
    let ext = np.extension().and_then(|s| s.to_str()).map(|e| format!(".{}", e)).unwrap_or_else(|| ".png".into());
    let dest = unique_path(&dirp, stem, &ext);
    std::fs::write(&dest, bytes).map_err(err)?;
    Ok(slash(&dest))
}

/// 读任意文件，返回 base64（导出预设把参考文档、引用样式内嵌进去时用）。读取类命令不限制位置
#[tauri::command]
fn read_base64(path: String) -> Result<String, String> {
    use base64::Engine;
    let bytes = std::fs::read(&path).map_err(|_| "找不到这个文件".to_string())?;
    Ok(base64::engine::general_purpose::STANDARD.encode(bytes))
}

/// 把 base64 写成文件（导入导出预设时解出参考文档、引用样式）。只能写进打开的文件夹
#[tauri::command]
fn write_base64(state: State<AppState>, path: String, data: String) -> Result<(), String> {
    use base64::Engine;
    let p = PathBuf::from(&path);
    guard_write(&state, &p)?;
    let bytes = base64::engine::general_purpose::STANDARD.decode(data.as_bytes()).map_err(err)?;
    if let Some(d) = p.parent() {
        std::fs::create_dir_all(d).map_err(err)?;
    }
    std::fs::write(&p, bytes).map_err(err)
}

#[tauri::command]
fn set_merge_window(state: State<AppState>, secs: u64) {
    state.inner.lock().unwrap().merge_ms = secs.max(1) * 1000;
}

/// 列出系统里装的字体家族。结果缓存，第一次调用大约需要几百毫秒。
#[tauri::command]
fn list_fonts(state: State<AppState>) -> Vec<FontFamily> {
    let mut cache = state.fonts.lock().unwrap();
    if let Some(f) = cache.as_ref() {
        return f.clone();
    }
    let mut db = fontdb::Database::new();
    db.load_system_fonts();
    let mut map: std::collections::BTreeMap<String, FontFamily> = Default::default();
    for face in db.faces() {
        let Some((en, _)) = face.families.first() else { continue };
        if en.starts_with('.') {
            continue; // 系统内部字体
        }
        let zh = face.families.iter().find(|(_, l)| format!("{:?}", l).starts_with("Chinese")).map(|(n, _)| n.clone());
        let entry = map.entry(en.clone()).or_insert_with(|| FontFamily { name: en.clone(), display: en.clone(), cjk: false });
        if let Some(z) = zh {
            entry.display = z;
            entry.cjk = true;
        }
        if !entry.cjk && face.families.iter().any(|(n, _)| n.chars().any(|c| ('\u{4e00}'..='\u{9fff}').contains(&c))) {
            entry.cjk = true;
        }
    }
    let mut list: Vec<FontFamily> = map.into_values().collect();
    list.sort_by(|a, b| b.cjk.cmp(&a.cjk).then(a.display.cmp(&b.display)));
    *cache = Some(list.clone());
    list
}

/// 在指定目录新建一个不重名的 Markdown 文件，返回路径
#[tauri::command]
fn create_file(state: State<AppState>, dir: String, base: String) -> Result<String, String> {
    let d = PathBuf::from(&dir);
    guard(&state, &d)?;
    fsops::valid_name(&base)?;
    let mut p = d.join(format!("{}.md", base));
    let mut n = 2;
    while p.exists() {
        p = d.join(format!("{} {}.md", base, n));
        n += 1;
    }
    let title = p.file_stem().and_then(|s| s.to_str()).unwrap_or("未命名").to_string();
    let content = format!("# {}\n\n", title);
    state.inner.lock().unwrap().written.insert(key(&p), content.clone());
    fsops::write_text(&p, &content).map_err(err)?;
    Ok(slash(&p))
}

/* ---------- 文件管理：新建文件夹、改名、副本、移动、删除到废纸篓 ---------- */

/// 改名或移动之后：版本历史跟着搬，编辑器写入记录的键也换成新路径
fn after_move(state: &State<AppState>, from: &Path, to: &Path) {
    let mut i = state.inner.lock().unwrap();
    let moved: Vec<(String, String)> = i
        .written
        .keys()
        .filter_map(|k| {
            let rest = PathBuf::from(k).strip_prefix(from).ok()?.to_path_buf();
            Some((k.clone(), if rest.as_os_str().is_empty() { key(to) } else { key(&to.join(rest)) }))
        })
        .collect();
    for (old, new) in moved {
        if let Some(v) = i.written.remove(&old) {
            i.written.insert(new, v);
        }
    }
    if let Some(root) = i.root.clone() {
        if from.starts_with(&root) && to.starts_with(&root) {
            let _ = Store::new(&root).rename(&rel(&root, from), &rel(&root, to));
        }
    }
}

#[tauri::command]
fn create_dir(state: State<AppState>, dir: String, base: String) -> Result<String, String> {
    guard(&state, Path::new(&dir))?;
    fsops::valid_name(&base)?;
    let p = fsops::unique_in(Path::new(&dir), &base, "");
    std::fs::create_dir_all(&p).map_err(err)?;
    Ok(slash(&p))
}

#[tauri::command]
fn rename_path(state: State<AppState>, path: String, name: String) -> Result<String, String> {
    fsops::valid_name(&name)?;
    let from = PathBuf::from(&path);
    let to = from.parent().ok_or("没有上一级文件夹")?.join(name.trim());
    guard(&state, &from)?;
    guard(&state, &to)?;
    if to == from {
        return Ok(path);
    }
    // 只改大小写时（macOS、Windows 上同一个文件）允许
    if to.exists() && to.to_string_lossy().to_lowercase() != from.to_string_lossy().to_lowercase() {
        return Err(format!("已经有一个叫「{}」的文件了", name.trim()));
    }
    std::fs::rename(&from, &to).map_err(err)?;
    after_move(&state, &from, &to);
    Ok(slash(&to))
}

#[tauri::command]
fn duplicate_path(state: State<AppState>, path: String) -> Result<String, String> {
    let from = PathBuf::from(&path);
    guard(&state, &from)?;
    if from.is_dir() {
        return Err("文件夹不能直接创建副本".into());
    }
    let stem = from.file_stem().and_then(|s| s.to_str()).unwrap_or("副本");
    let ext = from.extension().and_then(|s| s.to_str()).map(|e| format!(".{e}")).unwrap_or_default();
    let to = fsops::unique_in(from.parent().ok_or("没有上一级文件夹")?, &format!("{stem} 副本"), &ext);
    std::fs::copy(&from, &to).map_err(err)?;
    Ok(slash(&to))
}

#[tauri::command]
fn move_path(state: State<AppState>, path: String, dir: String) -> Result<String, String> {
    let from = PathBuf::from(&path);
    let dest = PathBuf::from(&dir);
    guard(&state, &from)?;
    guard(&state, &dest)?;
    if dest.starts_with(&from) {
        return Err("不能把文件夹移到它自己里面".into());
    }
    let name = from.file_name().ok_or("路径不对")?;
    let to = dest.join(name);
    if to == from {
        return Ok(path);
    }
    if to.exists() {
        return Err(format!("「{}」里已经有同名的文件了", dest.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default()));
    }
    std::fs::rename(&from, &to).map_err(err)?;
    after_move(&state, &from, &to);
    Ok(slash(&to))
}

/// 「没能移到废纸篓」：Windows 上叫回收站
fn trash_err(e: impl std::fmt::Display) -> String {
    if cfg!(target_os = "windows") {
        format!("没能移到回收站：{e}")
    } else {
        format!("没能移到废纸篓：{e}")
    }
}

/// 移到废纸篓（Windows 是回收站），可以从那里找回来
#[tauri::command]
fn trash_path(state: State<AppState>, path: String) -> Result<(), String> {
    guard(&state, Path::new(&path))?;
    trash::delete(&path).map_err(trash_err)
}

/* 删除可以撤销：先挪到文件夹里的 .holymark/trash/<时间>/ 暂存，提示条消失后再移到废纸篓；撤销就挪回原处。
   macOS 的废纸篓不能用程序恢复，所以不直接丢进去。 */

/// 暂存要删除的文件或文件夹，返回暂存后的路径
#[tauri::command]
fn stage_delete(state: State<AppState>, path: String) -> Result<String, String> {
    let root = state.inner.lock().unwrap().root.clone().ok_or("还没有打开文件夹")?;
    let from = PathBuf::from(&path);
    guard(&state, &from)?;
    if fsops::lexical(&from) == fsops::lexical(&root) {
        return Err("不能删除整个文件夹".into());
    }
    let name = from.file_name().ok_or("路径不对")?;
    let hold = root.join(".holymark").join("trash").join(versions::now_ms().to_string());
    std::fs::create_dir_all(&hold).map_err(err)?;
    let to = hold.join(name);
    std::fs::rename(&from, &to).map_err(err)?;
    Ok(slash(&to))
}

/// 撤销删除：挪回原处
#[tauri::command]
fn restore_staged(state: State<AppState>, staged: String, original: String) -> Result<(), String> {
    guard_staged(&state, Path::new(&staged))?;
    guard(&state, Path::new(&original))?;
    let to = PathBuf::from(&original);
    if to.exists() {
        return Err("原来的位置已经有同名的文件了".into());
    }
    let from = PathBuf::from(&staged);
    std::fs::rename(&from, &to).map_err(err)?;
    if let Some(d) = from.parent() {
        let _ = std::fs::remove_dir(d);
    }
    Ok(())
}

/// 真正删除暂存的文件：移到废纸篓，再清掉暂存用的空文件夹
#[tauri::command]
fn commit_staged(state: State<AppState>, staged: String) -> Result<(), String> {
    let p = PathBuf::from(&staged);
    guard_staged(&state, &p)?;
    if p.exists() {
        trash::delete(&p).map_err(trash_err)?;
    }
    if let Some(d) = p.parent() {
        let _ = std::fs::remove_dir(d);
    }
    Ok(())
}

/// 上次没来得及处理的暂存（比如应用被强行关掉），打开文件夹时移到废纸篓
fn purge_staged(root: &Path) {
    let dir = root.join(".holymark").join("trash");
    let Ok(entries) = std::fs::read_dir(&dir) else { return };
    for e in entries.filter_map(|e| e.ok()) {
        if let Ok(kids) = std::fs::read_dir(e.path()) {
            for k in kids.filter_map(|k| k.ok()) {
                let _ = trash::delete(k.path());
            }
        }
        let _ = std::fs::remove_dir(e.path());
    }
}

#[derive(Serialize)]
struct ExportTools {
    pandoc: Option<export::Tool>,
    typst: Option<export::Tool>,
}

/// 导出要用的 Pandoc、Typst 在不在、是什么版本
#[tauri::command]
async fn export_tools() -> ExportTools {
    ExportTools { pandoc: export::tool_info("pandoc"), typst: export::tool_info("typst") }
}

/// 导出过程中每进入一个阶段发一次 "export-progress"，前端据此显示进度
#[tauri::command]
async fn export_run(app: tauri::AppHandle, state: State<'_, AppState>, job: export::ExportJob) -> Result<export::ExportResult, String> {
    guard_write(&state, Path::new(&job.output))?;
    // 配置文件写进文件夹的 .holymark/export/，不允许别处
    guard(&state, Path::new(&job.defaults_dir))?;
    tauri::async_runtime::spawn_blocking(move || export::run(job, &|stage| {
        let _ = app.emit("export-progress", stage.to_string());
    }))
    .await
    .map_err(err)?
}

/// 读参考文档（.docx / .dotx）里的样式，填进导出选项
#[tauri::command]
fn read_reference(path: String) -> Result<export::RefStyles, String> {
    export::read_reference(Path::new(&path))
}

#[tauri::command]
fn reveal(path: String) -> Result<(), String> {
    export::reveal(&path)
}

/// 文件预览卡片要画的内容（标题、开头几段、页数、修改时间）
#[tauri::command]
async fn file_preview(path: String) -> Result<preview::FilePreview, String> {
    tauri::async_runtime::spawn_blocking(move || preview::preview(Path::new(&path))).await.map_err(err)?
}

/// 联网取 DOI 用的客户端：20 秒超时，跟着重定向走；环境变量里设了代理（HTTPS_PROXY）就用它
fn doi_agent() -> ureq::Agent {
    ureq::AgentBuilder::new().timeout(std::time::Duration::from_secs(20)).redirects(8).try_proxy_from_env(true).build()
}

#[cfg(test)]
mod doi_net {
    /// 真的联网：cargo test --lib doi_live -- --ignored --nocapture
    #[test]
    #[ignore]
    fn doi_live() {
        let r = super::doi_agent().get("https://doi.org/10.1207/s15516709cog1202_4").set("Accept", "application/x-bibtex; charset=utf-8").call();
        match r {
            Ok(r) => { let b = r.into_string().unwrap(); println!("{b}"); assert!(b.trim_start().starts_with('@')); }
            Err(e) => panic!("{e}"),
        }
    }
}

/// 用 DOI 取 BibTeX：先向 https://doi.org/<DOI> 请求，失败或未返回 BibTeX 时自动回退到 Crossref。
/// 在 Rust 端发请求，避开浏览器的跨域限制，也不用放宽前端的 CSP。只在用户主动操作时调用
#[tauri::command]
async fn fetch_doi(doi: String) -> Result<String, String> {
    let ok = doi.starts_with("10.") && doi.contains('/') && !doi.chars().any(|c| c.is_whitespace() || c.is_control());
    if !ok {
        return Err("这不像一个 DOI".into());
    }
    // DOI 里可能有 < > # ? 这类字符，按路径编码
    let path: String = doi.bytes().map(|b| match b {
        b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'.' | b'_' | b'~' | b'/' | b'(' | b')' | b';' | b':' => (b as char).to_string(),
        _ => format!("%{:02X}", b),
    }).collect();
    let urls = [
        format!("https://doi.org/{path}"),
        format!("https://api.crossref.org/works/{path}/transform/application/x-bibtex"),
    ];
    tauri::async_runtime::spawn_blocking(move || {
        let agent = doi_agent();
        let mut last_err = String::from("没有拿到 BibTeX，这个 DOI 的注册机构可能不提供");
        for url in urls {
            match agent
                .get(&url)
                .set("Accept", "application/x-bibtex")
                .set("User-Agent", "HolyMark (https://github.com/Dennis-Ouyang/HolyMark)")
                .call()
            {
                Ok(r) => {
                    if let Ok(body) = r.into_string() {
                        if body.trim_start().starts_with('@') {
                            return Ok(body);
                        }
                    }
                    last_err = "没有拿到 BibTeX，这个 DOI 的注册机构可能不提供".into();
                }
                Err(ureq::Error::Status(404, _)) => last_err = "找不到这个 DOI".into(),
                Err(ureq::Error::Status(code, _)) => last_err = format!("文献服务返回了错误（{code}）"),
                Err(ureq::Error::Transport(_)) => last_err = "连不上 doi.org，检查一下网络或代理设置后再试".into(),
            }
        }
        Err(last_err)
    })
    .await
    .map_err(err)?
}

/// 非 Markdown 文件的阅读版（正文区的只读预览）
#[tauri::command]
async fn file_document(path: String) -> Result<preview::FileDocument, String> {
    tauri::async_runtime::spawn_blocking(move || preview::document(Path::new(&path))).await.map_err(err)?
}

/// 用默认程序打开（导出完成后的「打开」）
#[tauri::command]
fn open_path(path: String) -> Result<(), String> {
    let p = Path::new(&path);
    if !p.is_absolute() {
        return Err("路径不对".into());
    }
    if fsops::is_executable_like(p) {
        return Err("为了安全，HolyMark 不直接打开程序和脚本。可以在访达或资源管理器里找到它再打开。".into());
    }
    export::open_path(&path)
}

/// 从 Word 导入：把 .docx 转成文件夹里的 .md（图片放进 image_dir），返回新文件路径
#[tauri::command]
async fn import_docx(state: State<'_, AppState>, src: String, dir: String, image_dir: String) -> Result<String, String> {
    let d = PathBuf::from(&dir);
    guard(&state, &d)?;
    if image_dir.contains("..") {
        return Err("图片文件夹的名字不对".into());
    }
    let p = tauri::async_runtime::spawn_blocking(move || import::docx_to_md(Path::new(&src), &d, &image_dir)).await.map_err(err)??;
    Ok(slash(&p))
}

/// 清掉以前应用内更新留下的安装包。
/// Windows 上更新插件把安装程序写进系统临时文件夹的「HolyMark-<版本>-updater-<随机>」目录里，
/// 交给安装程序以后自己直接退出，这个目录不会被删，每次更新都留下一个完整的安装包。
/// 新版启动后把这些目录删掉；安装程序可能还没完全退出、文件被占着，删不掉就留到下次启动再试。
/// macOS 上新版本只在内存里下载，解压和替换用的临时文件夹插件自己会删，不需要这一步。
#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
fn clean_update_leftovers(tmp: &Path, app: &str) -> usize {
    let prefix = format!("{app}-");
    let Ok(rd) = std::fs::read_dir(tmp) else { return 0 };
    let mut n = 0;
    for e in rd.flatten() {
        let name = e.file_name().to_string_lossy().into_owned();
        if !name.starts_with(&prefix) || !name.contains("-updater-") {
            continue;
        }
        if e.file_type().map(|t| t.is_dir()).unwrap_or(false) && std::fs::remove_dir_all(e.path()).is_ok() {
            n += 1;
        }
    }
    n
}

/// 按前端命令注册表重建原生菜单（快捷键在运行时改了以后调用）。只有 macOS 有菜单栏，其他系统什么都不做
#[tauri::command]
fn set_menu(app: tauri::AppHandle, sections: Vec<menuspec::SpecSection>, settings_accel: Option<String>) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        menuspec::build_from(&app, &sections, settings_accel.as_deref()).and_then(|b| b.install(&app)).map_err(err)?;
    }
    let _ = (&app, &sections, &settings_accel);
    Ok(())
}

/// 系统用户名，给批注署名做默认值。macOS 上优先用账户的全名（「张三」），拿不到就用登录名
#[tauri::command]
fn user_name() -> String {
    #[cfg(target_os = "macos")]
    if let Ok(out) = std::process::Command::new("id").arg("-F").output() {
        let full = String::from_utf8_lossy(&out.stdout).trim().to_string();
        if out.status.success() && !full.is_empty() {
            return full;
        }
    }
    std::env::var("USERNAME").or_else(|_| std::env::var("USER")).unwrap_or_default()
}

/// 用系统浏览器打开网页链接（只认 http、https、mailto）
#[tauri::command]
fn open_url(url: String) -> Result<(), String> {
    let lower = url.to_ascii_lowercase();
    if !(lower.starts_with("https://") || lower.starts_with("http://") || lower.starts_with("mailto:")) {
        return Err("只能打开网页和邮件链接".into());
    }
    if url.chars().any(|c| c.is_control()) {
        return Err("链接不对".into());
    }
    export::open_path(&url)
}

/// 选保存位置（系统「存储为」窗口）。选中的路径记下来，之后允许写到这里，即使在文件夹以外
#[tauri::command]
async fn pick_save(app: tauri::AppHandle, state: State<'_, AppState>, title: String, default_path: String, extension: String) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    let def = PathBuf::from(&default_path);
    let mut d = app.dialog().file().set_title(&title).add_filter(extension.to_uppercase(), &[extension.as_str()]);
    if let Some(dir) = def.parent().filter(|p| p.is_dir()) {
        d = d.set_directory(dir);
    }
    if let Some(name) = def.file_name().and_then(|n| n.to_str()) {
        d = d.set_file_name(name);
    }
    let Some(fp) = d.blocking_save_file() else { return Ok(None) };
    let p = fp.into_path().map_err(err)?;
    state.inner.lock().unwrap().granted.insert(key(&fsops::lexical(&p)));
    Ok(Some(slash(&p)))
}

/// 选文件夹（系统窗口）。选中的文件夹记进名单，之后才能作为工作区打开
#[tauri::command]
async fn pick_folder(app: tauri::AppHandle, title: String) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    let Some(fp) = app.dialog().file().set_title(&title).blocking_pick_folder() else { return Ok(None) };
    let p = fp.into_path().map_err(err)?;
    remember_root(&app, &p);
    Ok(Some(slash(&p)))
}

/// 示例文稿（演练工作区）：在应用数据目录下重新铺一份，记进可打开的文件夹名单，返回它的路径
#[tauri::command]
fn prepare_demo(app: tauri::AppHandle, files: Vec<demo::DemoFile>) -> Result<String, String> {
    use tauri::Manager;
    let base = app.path().app_data_dir().map_err(err)?.join("示例文稿");
    demo::lay_out(&base, &files)?;
    remember_root(&app, &base);
    Ok(slash(&base))
}

/// 从访达 / 资源管理器打开的文件：系统交来的，它所在的文件夹记进名单，文件本身可以单独打开
#[tauri::command]
fn take_pending_open(app: tauri::AppHandle, state: State<AppState>) -> Vec<String> {
    let files = std::mem::take(&mut *state.pending_open.lock().unwrap());
    let mut i = state.inner.lock().unwrap();
    for f in &files {
        i.openable.insert(key(&fsops::lexical(Path::new(f))));
        if let Some(d) = Path::new(f).parent() {
            remember_root(&app, d);
        }
    }
    files
}

/// 选一个文件（系统窗口）。选中的文件记下来，之后允许单独打开它（open_single）
#[tauri::command]
async fn pick_file(app: tauri::AppHandle, state: State<'_, AppState>, title: String, extensions: Option<Vec<String>>) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    let mut d = app.dialog().file().set_title(&title);
    if let Some(ext) = extensions.as_ref().filter(|e| !e.is_empty()) {
        let refs: Vec<&str> = ext.iter().map(|e| e.as_str()).collect();
        d = d.add_filter(title.clone(), &refs);
    }
    let Some(fp) = d.blocking_pick_file() else { return Ok(None) };
    let p = fp.into_path().map_err(err)?;
    state.inner.lock().unwrap().openable.insert(key(&fsops::lexical(&p)));
    Ok(Some(slash(&p)))
}

/// 命令行参数里的 Markdown 文件（Windows 上双击 .md、或「打开方式」选 HolyMark 时，文件路径从这里传进来）
#[cfg(not(target_os = "macos"))]
fn md_args(args: &[String], cwd: &Path) -> Vec<String> {
    args.iter()
        .skip(1)
        .filter(|a| !a.starts_with('-'))
        .map(|a| cwd.join(a))
        .filter(|p| p.is_file() && matches!(p.extension().and_then(|e| e.to_str()).map(|e| e.to_ascii_lowercase()).as_deref(), Some("md" | "markdown")))
        .map(|p| slash(&p))
        .collect()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let state = AppState::default();
    let pending = state.pending_open.clone();
    #[cfg(not(target_os = "macos"))]
    if let Ok(cwd) = std::env::current_dir() {
        let args: Vec<String> = std::env::args().collect();
        pending.lock().unwrap().extend(md_args(&args, &cwd));
    }
    let builder = tauri::Builder::default();
    // 只开一个窗口：应用已经在运行时再双击 .md，交给已有的窗口打开（单实例插件必须最先注册）
    #[cfg(not(target_os = "macos"))]
    let builder = {
        let pending = pending.clone();
        builder.plugin(tauri_plugin_single_instance::init(move |app, args, cwd| {
            use tauri::Manager;
            let files = md_args(&args, Path::new(&cwd));
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.set_focus();
            }
            if !files.is_empty() {
                pending.lock().unwrap().extend(files.iter().cloned());
                let _ = app.emit("open-file", files.last().cloned());
            }
        }))
    };
    let app = builder
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .manage(state)
        .setup(|app| {
            // Windows：过 20 秒（等安装程序完全退出）清掉以前更新留下的安装包
            #[cfg(target_os = "windows")]
            std::thread::spawn(|| {
                std::thread::sleep(std::time::Duration::from_secs(20));
                clean_update_leftovers(&std::env::temp_dir(), "HolyMark");
            });
            {
                use tauri::Manager;
                let dir = app.path().app_data_dir().ok();
                app.state::<AppState>().inner.lock().unwrap().data_dir = dir;
            }
            // macOS 用原生菜单栏；Windows 上窗口没有系统标题栏，菜单里的命令在功能区、⌘K 和快捷键里都有
            #[cfg(target_os = "macos")]
            {
                menu::build(app.handle())?.install(app.handle())?;
            }
            let _ = app;
            Ok(())
        })
        .on_menu_event(|app, e| {
            let _ = app.emit("menu", e.id().0.clone());
        })
        .invoke_handler(tauri::generate_handler![
            open_folder,
            close_folder,
            file_preview,
            file_document,
            fetch_doi,
            list_tree,
            read_text,
            write_text,
            save_version,
            list_versions,
            read_version,
            set_merge_window,
            copy_into_folder,
            save_image,
            list_fonts,
            create_file,
            take_pending_open,
            prepare_demo,
            export_tools,
            export_run,
            read_reference,
            reveal,
            open_path,
            open_url,
            open_single,
            adopt_single,
            set_menu,
            import_docx,
            user_name,
            pick_save,
            pick_folder,
            pick_file,
            read_base64,
            write_base64,
            create_dir,
            rename_path,
            duplicate_path,
            move_path,
            trash_path,
            stage_delete,
            restore_staged,
            commit_staged
        ])
        .build(tauri::generate_context!())
        .expect("HolyMark 启动失败");
    app.run(move |handle, event| {
        // 在访达里用 HolyMark 打开 .md 文件
        #[cfg(any(target_os = "macos", target_os = "ios"))]
        if let tauri::RunEvent::Opened { urls } = &event {
            for u in urls {
                if let Ok(p) = u.to_file_path() {
                    let p = slash(&p);
                    pending.lock().unwrap().push(p.clone());
                    let _ = handle.emit("open-file", p);
                }
            }
        }
        let _ = (&handle, &event, &pending);
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cleans_only_our_update_leftovers() {
        let t = tempfile::tempdir().unwrap();
        let ours = t.path().join("HolyMark-0.12.0-updater-abc123");
        std::fs::create_dir_all(&ours).unwrap();
        std::fs::write(ours.join("HolyMark-0.12.0-installer.exe"), b"x").unwrap();
        let other_app = t.path().join("Other-1.0.0-updater-xyz");
        std::fs::create_dir_all(&other_app).unwrap();
        let not_updater = t.path().join("HolyMark-notes");
        std::fs::create_dir_all(&not_updater).unwrap();
        let a_file = t.path().join("HolyMark-1.0.0-updater-file");
        std::fs::write(&a_file, b"x").unwrap();
        assert_eq!(clean_update_leftovers(t.path(), "HolyMark"), 1);
        assert!(!ours.exists());
        assert!(other_app.exists() && not_updater.exists() && a_file.exists());
    }

    #[test]
    fn watches_markdown_in_any_case() {
        assert_eq!(watched(Path::new("/a/稿件.md")), Some(Watched::Markdown));
        assert_eq!(watched(Path::new("/a/稿件.MD")), Some(Watched::Markdown));
        assert_eq!(watched(Path::new("/a/稿件.markdown")), Some(Watched::Markdown));
        assert_eq!(watched(Path::new("/a/稿件.Markdown")), Some(Watched::Markdown));
        assert_eq!(watched(Path::new("/a/文献.bib")), Some(Watched::Bib));
        assert_eq!(watched(Path::new("/a/图.png")), None);
        assert_eq!(watched(Path::new("/a/README")), None);
    }
}
