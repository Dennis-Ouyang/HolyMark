import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { UpdateRow } from "../features/updater/UpdateUI";
import { ProfileRows } from "../features/profile/UserBar";
import { ThemePane } from "../features/themes/ThemePane";
import { editorFont, Settings } from "../lib/settings";
import type { FontFamily } from "../lib/backend";
import { FontSelect } from "./Select";
import { NumberField } from "./NumberField";
import { Icon } from "./Icons";
import { kbd } from "../lib/platform";
import { clickedOutside } from "../lib/outside";
import { matchesQuery } from "../lib/match";
import { CATEGORY_TITLE, CommandCategory, commandsIn, keyText, shortcutOf } from "../lib/commandRegistry";
import { Segmented } from "./Segmented";
import { EnvSettings, FontPresets, TidySettings } from "./FeatureSettings";
import { KeyEditor } from "./KeyEditor";
import { Toggle } from "./Toggle";

function Scrim({ onClose, center, children }: { onClose: () => void; center?: boolean; children: React.ReactNode }) {
  useEffect(() => {
    // Esc 只关最上面一层：下拉、菜单、主题设置浮层开着时先关它们（H28）
    const f = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector(".select-pop, .menu, .kbtn.on, .thset")) { e.stopPropagation(); onClose(); } };
    addEventListener("keydown", f, true);
    return () => removeEventListener("keydown", f, true);
  }, [onClose]);
  return <div className={"scrim" + (center ? " center" : "")} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>{children}</div>;
}

/* ---------------- 保存版本 ---------------- */
export function SaveVersionDialog({ changes, fileName, onSave, onClose }: { changes: number; fileName: string; onSave: (name: string, note: string) => void; onClose: () => void }) {
  const d = new Date();
  const ph = `${d.getMonth() + 1}月${d.getDate()}日 ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  return (
    <Scrim onClose={onClose} center>
      <form className="sheetdlg" role="dialog" aria-label="保存版本" onSubmit={(e) => { e.preventDefault(); onSave(name.trim() || ph, note.trim()); }}>
        <div className="dh"><h3>保存版本</h3></div>
        <div className="db">
          <div className="fld"><label htmlFor="vname">名称</label><input id="vname" autoFocus placeholder={ph} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" /></div>
          <div className="fld"><label htmlFor="vnote">备注</label><textarea id="vnote" placeholder="可以不填" value={note} onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); onSave(name.trim() || ph, note.trim()); } }} /></div>
          <div className="dnote">{changes ? <>和上一个版本相比改了 <b>{changes}</b> 处</> : "和上一个版本相比没有改动"}</div>
        </div>
        <div className="df"><span className="dhint">{kbd("⌘↩ 保存")}</span><button type="button" className="btn" onClick={onClose}>取消</button><button type="submit" className="btn acc">保存</button></div>
      </form>
    </Scrim>
  );
}

/* ---------------- 设置 ---------------- */
/** 「字数统计」「版本」两页各只有两行，合成一页「写作与版本」（H29）；加「关于」（H30）；N10 加「排版整理」 */
export type Pane = "general" | "theme" | "editor" | "writing" | "tidy" | "keys" | "about";
const PANES: [Pane, string][] = [["general", "通用"], ["theme", "主题"], ["editor", "编辑器"], ["writing", "写作与版本"], ["tidy", "排版整理"], ["keys", "快捷键"], ["about", "关于"]];
/** 左栏每一页的图标；「关于」和前面的设置之间画一条细线 */
const PANE_ICON: Record<Pane, string> = { general: "adjust", theme: "palette", editor: "typography", writing: "writing", tidy: "spell", keys: "keyboard", about: "info" };
const SEP_BEFORE = new Set<Pane>(["about"]);

/** 关于：版本号和用到的开源项目（H30） */
const LICENSES: [string, string, string][] = [
  ["Tauri", "MIT / Apache-2.0", "https://tauri.app"], ["React", "MIT", "https://react.dev"], ["CodeMirror", "MIT", "https://codemirror.net"],
  ["KaTeX", "MIT", "https://katex.org"], ["Mermaid", "MIT", "https://mermaid.js.org"], ["marked", "MIT", "https://marked.js.org"],
  ["DOMPurify", "Apache-2.0 / MPL-2.0", "https://github.com/cure53/DOMPurify"], ["pdf.js", "Apache-2.0", "https://mozilla.github.io/pdf.js/"],
  ["Tabler Icons", "MIT", "https://tabler.io/icons"], ["Pandoc（导出时调用）", "GPL-2.0", "https://pandoc.org"], ["Typst（导出 PDF 时调用）", "Apache-2.0", "https://typst.app"],
];
function About({ autoSwitch }: { autoSwitch: React.ReactNode }) {
  return <div className="about">
    <p className="ab-v"><b>HolyMark</b><span>版本 {__APP_VERSION__}</span></p>
    <p className="ab-d">面向长篇中文写作的本地 Markdown 阅读器和编辑器。</p>
    <UpdateRow />
    <Row label="自动更新" hint="在后台检查并下载，下载好后在左下角出现更新按钮，点一下重新启动"><label className="inline">{autoSwitch}<span>自动下载更新</span></label></Row>
    <h5>开源许可</h5>
    <table className="kt"><tbody>{LICENSES.map(([n, l]) => <tr key={n}><td>{n}</td><td>{l}</td></tr>)}</tbody></table>
  </div>;
}

/** 设置里的一行：左边名称（可带说明），右边控件 */
function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return <div className="prow"><div className="pl">{label}{hint && <small>{hint}</small>}</div><div className="pc">{children}</div></div>;
}

export function SettingsDialog({ s, fonts, onChange, onClose, onReset, initialPane }: { s: Settings; fonts: FontFamily[]; onChange: (p: Partial<Settings>) => void; onClose: () => void; onReset: () => void; initialPane?: Pane }) {
  const [pane, setPane] = useState<Pane>(initialPane ?? PANES[0][0]);
  const num = (k: keyof Settings, attrs: { min: number; max?: number; step?: number; disabled?: boolean }, unit?: string) => (
    <NumberField value={String(s[k])} {...attrs} unit={unit} ariaLabel={String(k)} onCommit={(v) => { const n = parseFloat(v); if (!Number.isNaN(n)) onChange({ [k]: n } as Partial<Settings>); }} />
  );
  const sw = (k: "showAllFiles" | "goalOn" | "reopenLast" | "eqNumbers" | "externalReading" | "autoUpdate", label: string) => (
    <Toggle on={s[k]} label={label} onChange={(v) => onChange({ [k]: v } as Partial<Settings>)} />
  );
  return (
    <Scrim onClose={onClose} center>
      <div className="prefs" role="dialog" aria-label="设置">
        <nav>
          <div className="tl"><Icon name="gear" size={20} /><span>设置</span></div>
          {PANES.map(([k, l]) => <Fragment key={k}>
            {SEP_BEFORE.has(k) && <i className="psep" aria-hidden="true" />}
            <button className={pane === k ? "on" : ""} aria-current={pane === k ? "page" : undefined} title={l} onClick={() => setPane(k)}><Icon name={PANE_ICON[k]} /><span>{l}</span></button>
          </Fragment>)}
        </nav>
        <div className="pb">
          <div className="pbh"><h4>{PANES.find(([k]) => k === pane)![1]}</h4><button className="ib" onClick={onClose} aria-label="关闭"><Icon name="close" /></button></div>
          {pane === "general" && <>
            <h5 className="psec first">个人资料</h5>
            <ProfileRows name={s.noteAuthor} onName={(n) => onChange({ noteAuthor: n })} Row={Row} />
            <h5 className="psec">界面与文件</h5>
            <Row label="文件树" hint="关闭时只显示 Markdown 文件"><label className="inline">{sw("showAllFiles", "显示所有文件")}<span>显示所有文件</span></label></Row>
            <Row label="启动时" hint="关掉的话，每次从开始页开始"><label className="inline">{sw("reopenLast", "打开上次的文件夹")}<span>打开上次的文件夹</span></label></Row>
            <Row label="从外部打开的文件" hint="双击、拖到程序图标上打开的单个文件"><label className="inline">{sw("externalReading", "默认用阅读模式")}<span>默认用阅读模式</span></label></Row>
            <Row label="新建文稿放在" hint={`${kbd("⌘N")} 新建的文稿放在哪个文件夹`}>
              <Segmented label="新建文稿放在" value={s.newDocPlace} options={[["current", "当前文稿旁边"], ["root", "文件夹最外层"]]} onChange={(v) => onChange({ newDocPlace: v })} />
            </Row>
            <Row label="图片保存位置" hint="粘贴、拖进来的图片存在文稿旁边的这个文件夹里">
              <input className="tin" style={{ width: 200 }} value={s.imageDir} placeholder="assets" aria-label="图片保存位置" maxLength={60}
                onChange={(e) => onChange({ imageDir: e.target.value.replace(/[\\:*?"<>|]/g, "").replace(/^\/+|\/+$/g, "") })} />
            </Row>
            <Row label="恢复默认设置" hint="外观、字体、写作目标等回到默认值；最近打开的文件夹保留。可以撤销"><button className="btn" onClick={onReset}>恢复默认设置</button></Row>
          </>}
          {pane === "theme" && <ThemePane s={s} onChange={onChange} Row={Row} />}
          {pane === "editor" && <>
            <EditorPreview s={s} />
            <FontPresets s={s} onChange={onChange} />
            <Row label="标题字体"><FontSelect value={s.headingFont} fonts={fonts} ariaLabel="标题字体" onChange={(v) => onChange({ headingFont: v })} /></Row>
            <Row label="正文字体"><FontSelect value={s.bodyFont} fonts={fonts} ariaLabel="正文字体" onChange={(v) => onChange({ bodyFont: v })} /></Row>
            <Row label="字号">{num("fontSize", { min: 12, max: 28 }, "px")}</Row>
            <Row label="行距">{num("lineHeight", { min: 1.2, max: 2.6, step: 0.05 }, "倍")}</Row>
            <Row label="版心宽度" hint="每行大约多少个字">{num("measure", { min: 24, max: 60 }, "字")}</Row>
            <EnvSettings s={s} onChange={onChange} />
            <Row label="公式编号" hint="单独成行的公式右侧显示 (1) (2)…"><label className="inline">{sw("eqNumbers", "公式编号")}<span>显示编号</span></label></Row>
            <Row label="Markdown 符号"><Segmented label="Markdown 符号" value={s.syntax} options={[["active", "光标所在处显示"], ["always", "始终显示"]]} onChange={(v) => onChange({ syntax: v })} /></Row>
          </>}
          {pane === "writing" && <>
            <Row label="状态栏字数"><Segmented label="状态栏字数" value={s.countPunct} options={[[false, "不含标点"], [true, "含标点"]]} onChange={(v) => onChange({ countPunct: v })} /></Row>
            <Row label="写作目标" hint="统计当前打开的文件的每日写作数，开启后，状态栏会显示进度。"><div className="inline">{sw("goalOn", "写作目标")}{num("goal", { min: 100, step: 500, disabled: !s.goalOn }, "字")}</div></Row>
            <Row label="自动版本间隔">{num("autoMinutes", { min: 1, max: 240 }, "分钟")}</Row>
            <Row label="外部修改合并" hint="这段时间内的连续写入记为一条">{num("mergeSeconds", { min: 1, max: 600 }, "秒")}</Row>
          </>}
          {pane === "tidy" && <TidySettings s={s} onChange={onChange} />}
          {pane === "keys" && <KeyEditor />}
          {pane === "about" && <About autoSwitch={sw("autoUpdate", "自动下载更新")} />}
        </div>
      </div>
    </Scrim>
  );
}

/** 编辑器默认值的实时预览：标题和正文放在一起，按设置的字号、行距、版心宽度排出来；
 *  版心比卡片宽时整体等比缩小（换行位置和真实一样），右上角标出缩放比例，免得一行字被卡片截断 */
function EditorPreview({ s }: { s: Settings }) {
  const width = s.measure * s.fontSize;
  const box = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(() => setRoom(el.clientWidth - 32)); // 减去左右内边距
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const k = room > 0 ? Math.min(1, room / width) : 1;
  return (
    <div className={"edprev" + (s.paraFocus ? " pf" : "")} data-paper={s.paper} aria-label="预览">
      {k < 1 && <span className="epv-k" title="版心比这里宽，预览按比例缩小显示">{Math.round(k * 100)}%</span>}
      <div className="epv-scroll" ref={box}>
        <div className="epv-col" style={{ width, fontSize: s.fontSize, lineHeight: s.lineHeight, zoom: k < 1 ? k : undefined }}>
          <div className="epv-h" style={{ fontFamily: editorFont(s.headingFont, "heading") }}>这是标题的预览。</div>
          <p className="epv-b" style={{ fontFamily: editorFont(s.bodyFont, "body") }}>这是正文部分的预览。你在此设置的是 HolyMark 打开所有文件时的默认值，如果你只想设置单个文件的显示方式，请在功能区「本文显示」中单独设置。</p>
          {s.paraFocus && <p className="epv-b epv-dim" style={{ fontFamily: editorFont(s.bodyFont, "body") }}>开了段落聚焦时，光标不在的段落会像这样变淡。</p>}
        </div>
      </div>
    </div>
  );
}

/* ---------------- ⌘K：搜索与命令 ---------------- */
export interface PaletteItem { group: string; icon: string; title: string; sub?: string; /** 跟在标题后面的灰色小字（比如文件所在的文件夹） */ hint?: string; /** 只用来搜、不显示的别名 */ alias?: string; keys?: string[]; run: () => void }
export function Palette({ items, search, onClose, placeholder, pinned }: { items: PaletteItem[]; search: (q: string) => PaletteItem[]; onClose: () => void; placeholder: string; pinned?: PaletteItem }) {
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const list = useMemo(() => {
    const ql = q.trim().toLowerCase();
    const cmds = items.filter((c) => c !== pinned && matchesQuery(ql, c.title, c.sub, c.alias));
    const out = ql ? [...search(q.trim()), ...cmds.slice(0, 12)] : cmds;
    // 固定项（比如“选择其他文件…”）搜索时也一直在最后
    return pinned ? [...out, pinned] : out;
  }, [q, items, search, pinned]);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.querySelector(".sel")?.scrollIntoView({ block: "nearest" }); }, [sel]);
  const run = (i: number) => { const it = list[i]; onClose(); it?.run(); };
  let group = "";
  return (
    <Scrim onClose={onClose}>
      <div className="palette" role="dialog" aria-label="搜索">
        <div className="q"><Icon name="search" /><input autoFocus placeholder={placeholder} value={q} aria-label="搜索"
          onChange={(e) => { setQ(e.target.value); setSel(0); }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (list.length) setSel((sel + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length); }
            if (e.key === "Enter") { e.preventDefault(); run(sel); }
          }} /><kbd>Esc</kbd></div>
        <div className="plist" ref={box}>
          {list.length ? list.map((c, i) => {
            const head = c.group !== group ? <div className="pg">{(group = c.group)}</div> : null;
            return <div key={i}>{head}<button className={"pi" + (i === sel ? " sel" : "")} onMouseMove={() => setSel(i)} onClick={() => run(i)}>
              <Icon name={c.icon} /><span className="tx"><div>{c.title}{c.hint && <span className="pdir">{c.hint}</span>}</div>{c.sub && <small>{c.sub}</small>}</span>
              {c.keys && <span className="sc">{c.keys.map((k) => <kbd key={k}>{k}</kbd>)}</span>}</button></div>;
          }) : <div className="empty">没有找到相关内容</div>}
        </div>
        <div className="pfoot"><span><kbd>↑</kbd> <kbd>↓</kbd> 选择</span><span><kbd>↵</kbd> 打开</span></div>
      </div>
    </Scrim>
  );
}

/* ---------------- 字数浮窗 ---------------- */
export function CountPop({ title, text, count, anchor, onClose, children }: { title: string; text: string; count: (t: string, p: boolean) => number; anchor: DOMRect; onClose: () => void; children?: React.ReactNode }) {
  useEffect(() => {
    // 点状态栏上打开它的那个按钮由按钮自己处理（再点一次是关闭），这里不抢；点旁边的首次使用提示也不关
    const f = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest("[data-countpop]") && clickedOutside(null, e.target)) onClose(); };
    setTimeout(() => addEventListener("mousedown", f), 0);
    return () => removeEventListener("mousedown", f);
  }, [onClose]);
  return (
    <div className="pop countpop" style={{ left: anchor.left, bottom: innerHeight - anchor.top + 6 }} onMouseDown={(e) => e.stopPropagation()}>
      <div className="lbl">{title}</div>
      <div className="cnt">
        <span>字数（不含标点）</span><b>{count(text, false).toLocaleString()}</b>
        <span>字数（含标点）</span><b>{count(text, true).toLocaleString()}</b>
        <span>字符数（含空格）</span><b>{text.length.toLocaleString()}</b>
        <span>字符数（不含空格）</span><b>{text.replace(/\s/g, "").length.toLocaleString()}</b>
      </div>
      {children}
    </div>
  );
}

/** 快捷键表（H36）：由命令注册表生成，按「文件 / 编辑 / 段落 / 插入 / 格式 / 视图」分组；
 *  编辑器自己处理的几个键（Tab、Esc）放在「编辑」最后 */
const EXTRA_KEYS: Partial<Record<CommandCategory, [string, string][]>> = {
  edit: [["撤销 / 重做", "⌘ Z / ⌘ ⇧ Z"]],
  paragraph: [["子列表 / 回到上一级", "Tab / ⇧ Tab"]],
  view: [["表格里换格", "Tab / ⇧ Tab"], ["离开当前块或表格", "Esc"]],
};
export function KeyTable() {
  const cats = (Object.keys(CATEGORY_TITLE) as CommandCategory[]).filter((c) => c !== "help");
  return <div className="ktg">{cats.map((cat) => {
    const rows: [string, string][] = [
      ...commandsIn(cat).filter((c) => shortcutOf(c.id) && c.id !== "undo" && c.id !== "redo" && c.id !== "quit").map((c) => [c.title.replace(/…$/, ""), keyText(shortcutOf(c.id))] as [string, string]),
      ...(EXTRA_KEYS[cat] ?? []).map(([a, b]) => [a, kbd(b)] as [string, string]),
    ];
    if (!rows.length) return null;
    return <section key={cat}><h4>{CATEGORY_TITLE[cat]}</h4><table className="kt"><tbody>{rows.map(([a, b]) => <tr key={a}><td>{a}</td><td><kbd>{b}</kbd></td></tr>)}</tbody></table></section>;
  })}</div>;
}

const SYNTAX: [string, string][] = [
  ["# 标题", "一级到六级标题，# 越多级别越低"], ["**粗体**  *斜体*", "强调"], ["~~删除线~~", "删除线"], ["==高亮==", "高亮（导出 Word 是黄色底）"], ["x^2^  H~2~O", "上标、下标"], ["![说明](图.png){width=60%}", "图片宽度（点图片可以直接拖）"], ["`代码`", "行内代码"],
  ["- 项目", "无序列表；1. 是有序列表"], ["- [ ] 待办", "任务列表，点方框可以勾选"], ["> 引用", "引用块"],
  ["[文字](地址)", "链接；地址可以是文件夹里的文件"], ["![说明](图片路径)", "图片"], ["$公式$  $$公式$$", "行内公式与单独成行的公式（LaTeX）"],
  ["```python", "代码块，后面写语言名"], ["```mermaid", "流程图、时序图等图表"], ["| 列 | 列 |", "表格，第二行是 | --- | --- |"],
  ["[@key]", "引用 .bib 里的文献"], ["{==原文==}{>>批注<<}", "批注（CriticMarkup）"], ["---", "分隔线；写在文件开头时是属性区"],
];
export function HelpDialog({ kind, onClose }: { kind: "syntax" | "keys"; onClose: () => void }) {
  return (
    <Scrim onClose={onClose} center>
      <div className="sheetdlg help" role="dialog" aria-label={kind === "syntax" ? "Markdown 语法速查" : "快捷键"}>
        <div className="dh"><h3>{kind === "syntax" ? "Markdown 语法速查" : "快捷键"}</h3><button className="ib close-x" onClick={onClose} aria-label="关闭"><Icon name="close" /></button></div>
        <div className="db">{kind === "syntax"
          ? <table className="kt syn"><tbody>{SYNTAX.map(([a, b]) => <tr key={a}><td><code>{a}</code></td><td>{b}</td></tr>)}</tbody></table>
          : <KeyTable />}</div>
        <div className="df"><button className="btn acc" onClick={onClose}>好</button></div>
      </div>
    </Scrim>
  );
}
