/**
 * 导出对话框：左边是选项，右边是实时预览（页面 / 配置文件）。
 * 选项没有预设，空着就是“不改”；选了参考文档时，读出来的值会填进字段并标上颜色。
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Backend, ExportTools, FontFamily, RefStyles, TreeNode } from "../lib/backend";
import type { BibEntry } from "../lib/bib";
import {
  cloneOpts, CN_SIZES, defaultsName, defaultsYaml, docxStyle, DOCX_HINTS, DEFAULT_OPTS, ExportOptions, Fmt, Level, loadSaved, markdownOut,
  normalizeOpts, PAPERS, PDF_DEFAULTS, prepareForPandoc, save, splitArgs, splitFrontMatter, typstTemplate,
} from "../lib/exporting";
import { effective, previewHTML } from "../lib/exportPreview";
import { renderMermaid, svgToPng } from "../lib/mermaidImage";
import { FontSelect, Option, Select } from "./Select";
import { NumberField } from "./NumberField";
import { Icon } from "./Icons";
import { baseName, dirOf, join, normalize, relative } from "../lib/paths";
import { Segmented } from "./Segmented";
import { isWindows, isMac } from "../lib/platform";
import { applyScene, loadProject, saveProject, SCENES } from "../lib/exportPresets";
import { usePresetIO } from "../features/usePresetIO";
import { htmlCss } from "../lib/htmlExport";
import type { NoticeAction, NoticeKind } from "../editor/notice";

interface Props {
  be: Backend;
  path: string;
  root: string;
  text: string;
  tree: TreeNode[];
  bib: BibEntry[];
  fonts: FontFamily[];
  resolveImage: (src: string) => string;
  onClose: () => void;
  /**
   * 批量导出（G3）：一个文件夹里的几篇文稿。mode「合并成一个文件」时按顺序拼成一篇再导出；
   * 「分别导出」时每篇用同样的设置各导出一个文件，放进这个文件夹里的「导出」文件夹。
   */
  batch?: { name: string; dir: string; files: { path: string; text: string }[] };
  /** 应用的提示条（导出成功、恢复默认的撤销） */
  say: (msg: string, kind?: NoticeKind, action?: NoticeAction | NoticeAction[]) => void;
}

const flatten = (ns: TreeNode[]): TreeNode[] => ns.flatMap((x) => (x.dir ? flatten(x.children) : [x]));
const rel = (root: string, p: string) => (p.startsWith(root + "/") ? p.slice(root.length + 1) : p);

/**
 * 导出格式。新格式（比如 HTML）在这里加一行：名字、扩展名、走不走 Pandoc；
 * 选项面板和导出流程按 pandoc 字段分两路（Markdown 不经过 Pandoc）。
 */
export const FORMATS: { id: Fmt; label: string; ext: string; pandoc: boolean }[] = [
  { id: "docx", label: "Word", ext: "docx", pandoc: true },
  { id: "pdf", label: "PDF", ext: "pdf", pandoc: true },
  { id: "md", label: "Markdown", ext: "md", pandoc: false },
  { id: "html", label: "HTML", ext: "html", pandoc: true },
];
const FMTS: [Fmt, string][] = FORMATS.map((f) => [f.id, f.label]);
const EXT = Object.fromEntries(FORMATS.map((f) => [f.id, f.ext])) as Record<Fmt, string>;
const LEVELS: [Level, string][] = [["1", "一级标题"], ["2", "二级标题"], ["3", "三级标题"]];
const Seg = Segmented;

/** 页边距预设（厘米，上 下 左 右），和 Word「布局 → 页边距」里的一样 */
const MARGINS: [string, string, [string, string, string, string]][] = [
  ["normal", "常规", ["2.54", "2.54", "3.18", "3.18"]],
  ["narrow", "窄", ["1.27", "1.27", "1.27", "1.27"]],
  ["moderate", "适中", ["2.54", "2.54", "1.91", "1.91"]],
  ["wide", "宽", ["2.54", "2.54", "5.08", "5.08"]],
];

/** 导出进行到的阶段，后端每进入一个阶段发一次事件 */
type Stage = "prepare" | "style" | "pandoc" | "typst" | "write";
const STAGES: Record<Fmt, [Stage, string][]> = {
  docx: [["prepare", "整理文稿、把图表转成图片"], ["style", "写入 Word 样式"], ["pandoc", "Pandoc 生成 Word 文档"], ["write", "保存文件"]],
  pdf: [["prepare", "整理文稿、把图表转成图片"], ["style", "写入版式模板"], ["pandoc", "Pandoc 转换"], ["typst", "Typst 排版"], ["write", "保存文件"]],
  md: [["write", "保存文件"]],
  html: [["prepare", "整理文稿、把图表转成图片"], ["style", "写入阅读版式"], ["pandoc", "Pandoc 生成网页"], ["write", "保存文件"]],
};
type Job = { state: "running"; stage: Stage } | { state: "done"; out: string; warnings: string } | { state: "error"; error: string };

/** 合并几篇文稿：第一篇的属性区保留，后面的去掉；子文件夹里文稿的相对路径（图片、文件链接）改成相对合并后的位置 */
export function mergeDocs(dir: string, files: { path: string; text: string }[]): string {
  return files.map((f, i) => {
    const { fm, body } = splitFrontMatter(f.text);
    const sub = relative(dir, dirOf(f.path));
    const fixed = sub === "." ? body : body.replace(/(!?\[[^\]]*\]\()(?!https?:|mailto:|\/|[A-Za-z]:|#|<)([^)\s]+)/g, (_m, a: string, h: string) => `${a}${sub}/${h}`);
    return (i === 0 && fm ? fm.replace(/\n?$/, "\n") : "") + fixed.trim();
  }).join("\n\n") + "\n";
}

export function ExportDialog({ be, path: path0, root, text: text0, tree, bib, fonts, resolveImage, onClose, say, batch }: Props) {
  const [mode, setMode] = useState<"merge" | "each">("merge");
  const merged = useMemo(() => (batch ? mergeDocs(batch.dir, batch.files) : null), [batch]);
  const text = merged ?? text0;
  const path = batch ? join(batch.dir, batch.name + ".md") : path0;
  const saved = useMemo(loadSaved, []);
  const [o, setO] = useState<ExportOptions>(() => saved.last || cloneOpts(DEFAULT_OPTS));
  const [presets, setPresets] = useState(saved.presets);
  // 导出设置按文件夹存（.holymark/export/options.json），打开时读这个文件夹的（G2）
  const loaded = useRef(false);
  useEffect(() => {
    loadProject(be, root).then((p) => { if (p.last) setO(p.last); setPresets(p.presets); loaded.current = true; });
  }, [be, root]);
  // 窄窗口：选项和预览用分段切换（H26）
  const [narrow, setNarrow] = useState(() => innerWidth < 980);
  const [side, setSide] = useState<"opts" | "pv">("opts");
  useEffect(() => { const f = () => setNarrow(innerWidth < 980); addEventListener("resize", f); return () => removeEventListener("resize", f); }, []);
  const [fromRef, setFromRef] = useState<Set<string>>(new Set());
  const [lv, setLv] = useState<Level>("1");
  const [pv, setPv] = useState<"page" | "yaml">("page");
  const [tools, setTools] = useState<ExportTools | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [naming, setNaming] = useState<string | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [mermaid, setMermaid] = useState<Map<string, string>>(new Map());

  const docDir = dirOf(path);
  const files = useMemo(() => flatten(tree), [tree]);
  // N16 导出预设的导入和导出；最近套用的预设名当导出时的文件名，activePreset 驱动下拉按钮显示当前已选预设
  const [lastPreset, setLastPreset] = useState("");
  const [activePreset, setActivePreset] = useState("");
  const presetIO = usePresetIO({
    be, root, docDir, o, setO, presets, setPresets, lastName: lastPreset, say,
    onImported: (applied) => {
      setFromRef(new Set());
      setActivePreset(applied ? String(applied.index) : "");
      if (applied) setLastPreset(applied.name);
    },
  });
  const bibMap = useMemo(() => new Map(bib.map((b) => [b.key, b])), [bib]);
  const prepared = useMemo(() => prepareForPandoc(text, o, docDir), [text, o, docDir]);
  const docTitle = prepared.title || baseName(path).replace(/\.(md|markdown)$/i, "");
  const isMd = o.fmt === "md";

  useEffect(() => { be.exportTools().then(setTools).catch(() => setTools({ pandoc: null, typst: null })); }, [be]);
  // 记住上次的选项（这个文件夹里）
  useEffect(() => { if (loaded.current) saveProject(be, root, { last: o, presets }); else save({ last: o, presets }); }, [o, presets, be, root]);

  // Escape 关闭；正在导出时不关，出错时回到选项
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector(".select-pop")) return;
      e.stopPropagation();
      if (job?.state === "running") return;
      if (job?.state === "error") setJob(null); else onClose();
    };
    addEventListener("keydown", f, true);
    return () => removeEventListener("keydown", f, true);
  }, [onClose, job]);

  // 预览里的图表：按代码缓存
  useEffect(() => {
    let alive = true;
    const todo = prepared.mermaid.filter((c) => !mermaid.has(c));
    if (!todo.length) return;
    (async () => {
      const next = new Map(mermaid);
      for (const c of todo) next.set(c, await renderMermaid(c).catch(() => ""));
      if (alive) setMermaid(next);
    })();
    return () => { alive = false; };
  }, [prepared.mermaid, mermaid]);

  const set = useCallback((patch: Partial<ExportOptions>) => {
    setO((x) => ({ ...x, ...patch }));
    setFromRef((s) => { const n = new Set(s); Object.keys(patch).forEach((k) => n.delete(k)); return n; });
    setActivePreset("");
  }, []);
  const setH = (patch: Partial<ExportOptions["H"][Level]>) => {
    setO((x) => ({ ...x, H: { ...x.H, [lv]: { ...x.H[lv], ...patch } } }));
    setFromRef((s) => { const n = new Set(s); Object.keys(patch).forEach((k) => n.delete(`H.${lv}.${k}`)); return n; });
    setActivePreset("");
  };

  /* ---------- 参考文档 ---------- */
  async function applyReference(p: string) {
    if (!p) { set({ ref: "" }); setFromRef(new Set()); return; }
    try {
      const r: RefStyles = await be.readReference(p);
      const next = cloneOpts({ ...o, ref: p });
      const filled = new Set<string>();
      const put = (k: keyof ExportOptions, v: string | null | undefined) => { if (v) { (next as unknown as Record<string, string>)[k] = v; filled.add(k); } };
      if (r.pageMm) {
        const [w, h] = r.pageMm.map(Number);
        const named = Object.entries(PAPERS).find(([, [pw, ph]]) => Math.abs(pw - w) < 1.5 && Math.abs(ph - h) < 1.5);
        if (named) put("paper", named[0]); else { put("paper", "custom"); put("pw", String(w)); put("ph", String(h)); }
      }
      (["mt", "mb", "ml", "mr"] as const).forEach((k, i) => put(k, r.marginsCm[i]));
      put("cjk", r.cjk); put("latin", r.latin); put("size", r.size);
      if (r.line) { put("lsMode", r.line[0]); put("ls", r.line[1]); }
      put("indent", r.indent); put("before", r.before); put("after", r.after); put("align", r.align);
      r.headings.slice(0, 3).forEach((h, i) => {
        const l = String(i + 1) as Level;
        const hp = (k: keyof ExportOptions["H"][Level], v: string | null | undefined) => { if (v) { (next.H[l] as unknown as Record<string, string>)[k] = v; filled.add(`H.${l}.${k}`); } };
        hp("font", h.font); hp("size", h.size); hp("bold", h.bold === null || h.bold === undefined ? "" : h.bold ? "1" : "0");
        hp("align", h.align === "center" || h.align === "left" ? h.align : ""); hp("before", h.before); hp("after", h.after);
      });
      setO(next);
      setFromRef(filled);
      setActivePreset("");
      setErr("");
    } catch (e) { setErr(String(e)); }
  }
  async function pickReference() {
    const p = await be.pickFile("选择参考文档", ["docx", "dotx"]);
    if (p) await applyReference(p);
  }
  async function pickCsl() {
    const p = await be.pickFile("选择引用样式（.csl）", ["csl"]);
    if (p) set({ csl: p });
  }

  /* ---------- 导出 ---------- */
  // 文件夹里扫到的和属性区写的可能是同一个文件：按规范化后的路径去重（H23）
  const bibFiles = useMemo(() => [...new Map([...files.filter((f) => f.name.endsWith(".bib")).map((f) => f.path), ...prepared.bibliography].map((p) => [normalize(p), normalize(p)])).values()], [files, prepared.bibliography]);
  const yaml = useMemo(() => (isMd ? "" : defaultsYaml(o, { bibliography: bibFiles, docDir })), [o, bibFiles, docDir, isMd]);
  const template = useMemo(() => (o.fmt === "pdf" ? typstTemplate(o, docTitle) : ""), [o, docTitle]);
  const missing = o.fmt === "md" || !tools || be.isDemo ? [] : [!tools.pandoc && "Pandoc", o.fmt === "pdf" && !tools.typst && "Typst"].filter(Boolean) as string[];

  /**
   * 导出成功：关掉对话框，用提示条说「已导出「研究设计.docx」」，带「打开」「在访达中显示」（H25）。
   * 有 Pandoc / Typst 提示时留在对话框里显示（文件已经生成），只有出错时停在错误页。
   */
  function finished(out: string, warnings: string) {
    if (summarizeWarnings(warnings).length) { setJob({ state: "done", out, warnings }); return; }
    setJob(null);
    onClose();
    const acts: NoticeAction[] = be.isDemo ? [] : [
      { label: "打开", run: () => { be.openPath(out).catch((e) => say(String((e as Error)?.message ?? e).replace(/^Error:\s*/, "") || "没能打开这个文件", "error")); } },
      { label: isWindows ? "在资源管理器中显示" : "在访达中显示", run: () => { be.reveal(out).catch(() => {}); } },
    ];
    say(`已导出「${baseName(out)}」`, "success", acts);
  }

  /** 分别导出：每篇各导出一个文件，放进这个文件夹里的「导出」文件夹 */
  async function runEach() {
    if (!batch) return;
    const ext = EXT[o.fmt];
    const outDir = join(batch.dir, "导出");
    setBusy(true);
    setJob({ state: "running", stage: isMd ? "write" : "prepare" });
    const outs: string[] = [];
    const warns: string[] = [];
    try {
      for (const f of batch.files) {
        const stem = baseName(f.path).replace(/\.(md|markdown)$/i, "");
        const out = join(outDir, `${stem}.${ext}`);
        if (isMd) { await be.writeText(out, markdownOut(f.text, o, bibMap)); outs.push(out); continue; }
        const dd = dirOf(f.path);
        const prep = prepareForPandoc(f.text, o, dd);
        const title = prep.title || stem;
        const assets: { name: string; data: string }[] = [];
        for (let i = 0; i < prep.mermaid.length; i++) {
          const svg = await renderMermaid(prep.mermaid[i]).catch(() => "");
          if (svg) assets.push({ name: `mermaid-${i + 1}.png`, data: await svgToPng(svg, 3) });
        }
        const r = await be.exportRun({
          format: o.fmt as "docx" | "pdf" | "html", markdown: prep.markdown, output: out, htmlCss: o.fmt === "html" ? htmlCss(o) : null,
          defaultsDir: join(root || dd, ".holymark/export"), defaultsName: defaultsName(o.fmt), defaultsYaml: defaultsYaml(o, { bibliography: bibFiles, docDir: dd }),
          referenceDoc: o.fmt === "docx" && o.ref ? o.ref : null,
          docxStyle: o.fmt === "docx" ? docxStyle(o, title) : null,
          typstTemplate: o.fmt === "pdf" ? typstTemplate(o, title) : null,
          assets, extraArgs: splitArgs(o.extra),
        });
        outs.push(r.output);
        if (r.warnings.trim()) warns.push(r.warnings);
      }
      setJob(null);
      onClose();
      say(`已分别导出 ${outs.length} 篇到「导出」文件夹${warns.length ? `，其中 ${warns.length} 篇有提示` : ""}`, warns.length ? "warn" : "success",
        be.isDemo || !outs.length ? [] : [{ label: isWindows ? "在资源管理器中显示" : "在访达中显示", run: () => { be.reveal(outs[0]).catch(() => {}); } }]);
    } catch (e) {
      setJob({ state: "error", error: `${outs.length ? `已导出 ${outs.length} 篇，第 ${outs.length + 1} 篇出错：\n` : ""}${e}` });
    } finally { setBusy(false); }
  }

  async function run() {
    setErr("");
    if (be.isDemo && !isMd) { setErr("浏览器预览里不能导出 Word 和 PDF，请在 HolyMark 应用里导出。"); return; }
    if (batch && mode === "each") { await runEach(); return; }
    const ext = EXT[o.fmt];
    const stem = baseName(path).replace(/\.(md|markdown)$/i, "");
    let out: string | null;
    if (be.isDemo) out = join(docDir, `${stem}-导出.md`);
    else out = await be.pickSave("导出到", join(docDir, `${stem}${isMd ? "-导出" : ""}.${ext}`), ext);
    if (!out) return;
    if (isMd && out === path) { setErr("不能覆盖正在编辑的文件，换个文件名吧。"); return; }
    setBusy(true);
    setJob({ state: "running", stage: isMd ? "write" : "prepare" });
    const un = be.onExportProgress((st) => setJob((j) => (j?.state === "running" ? { state: "running", stage: st as Stage } : j)));
    try {
      if (isMd) {
        await be.writeText(out, markdownOut(text, o, bibMap));
        finished(out, "");
        return;
      }
      const assets: { name: string; data: string }[] = [];
      for (let i = 0; i < prepared.mermaid.length; i++) {
        const svg = mermaid.get(prepared.mermaid[i]) || (await renderMermaid(prepared.mermaid[i]).catch(() => ""));
        if (svg) assets.push({ name: `mermaid-${i + 1}.png`, data: await svgToPng(svg, 3) });
      }
      const r = await be.exportRun({
        format: o.fmt as "docx" | "pdf" | "html", markdown: prepared.markdown, output: out, htmlCss: o.fmt === "html" ? htmlCss(o) : null,
        defaultsDir: join(root || docDir, ".holymark/export"), defaultsName: defaultsName(o.fmt), defaultsYaml: yaml,
        referenceDoc: o.fmt === "docx" && o.ref ? o.ref : null,
        docxStyle: o.fmt === "docx" ? docxStyle(o, docTitle) : null,
        typstTemplate: o.fmt === "pdf" ? template : null,
        assets, extraArgs: splitArgs(o.extra),
      });
      finished(r.output, r.warnings);
    } catch (e) {
      setJob({ state: "error", error: String(e) });
    } finally { un(); setBusy(false); }
  }

  const pvImage = useCallback((src: string) => {
    const m = src.match(/^hm-asset:mermaid-(\d+)\.png$/);
    if (m) { const svg = mermaid.get(prepared.mermaid[+m[1] - 1]); return svg ? "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg) : ""; }
    return resolveImage(src);
  }, [mermaid, prepared.mermaid, resolveImage]);

  /* ---------- 字段 ---------- */
  const D = o.fmt === "pdf" ? PDF_DEFAULTS : DOCX_HINTS;
  const hint = (k: keyof typeof DOCX_HINTS & keyof typeof PDF_DEFAULTS) => String(D[k]);
  const xf = (k: string, node: React.ReactNode) => <span className={"xf" + (fromRef.has(k) ? " from" : "")} title={fromRef.has(k) ? "来自参考文档" : undefined}>{node}</span>;
  const numf = (k: "mt" | "mb" | "ml" | "mr" | "indent" | "before" | "after" | "pw" | "ph", label: string, attrs: { min: number; max: number; step?: number }, unit?: string, ph?: string) =>
    xf(k, <NumberField value={o[k]} placeholder={ph ?? (k in D ? String((D as Record<string, unknown>)[k]) : "")} {...attrs} unit={unit} unitLabel={/^m[tblr]$/.test(k) ? "厘米" : undefined} ariaLabel={label} onCommit={(v) => set({ [k]: v })} />);
  const sizeOpts = (dflt: string): Option<string>[] => [
    { value: "", label: `默认（${dflt} pt）` },
    ...CN_SIZES.map(([v, l]) => ({ value: v, label: l, hint: `${v} pt` })),
    ...["8", "9", "10", "11", "12", "13", "14", "16", "18", "20", "24", "28", "32"].filter((v) => !CN_SIZES.some(([x]) => x === v)).map((v) => ({ value: v, label: `${v} pt` })),
  ];
  const withCustom = (opts: Option<string>[], v: string) => (v && !opts.some((x) => x.value === v) ? [...opts, { value: v, label: `${v} pt` }] : opts);
  const fontDefault = (k: "cjk" | "latin") => (o.fmt === "pdf" ? `默认（${k === "cjk" ? PDF_DEFAULTS.cjk : PDF_DEFAULTS.latin}）` : o.fmt === "html" ? "默认（系统界面字体）" : o.ref ? "参考文档里的字体" : "Word 默认字体");

  const refFiles = files.filter((f) => /\.(docx|dotx)$/i.test(f.name) && !f.name.startsWith("~$"));
  const refOptions: Option<string>[] = [
    { value: "", label: "不使用（Pandoc 默认样式）" },
    ...refFiles.map((f) => ({ value: f.path, label: rel(root, f.path), group: "文件夹里的 Word 文件" })),
    ...(o.ref && !refFiles.some((f) => f.path === o.ref) ? [{ value: o.ref, label: baseName(o.ref), hint: dirOf(o.ref), group: "其他位置" }] : []),
    { value: "__pick", label: "选择其他文件…", group: "其他位置" },
  ];
  const cslFiles = files.filter((f) => f.name.endsWith(".csl"));
  const cslOptions: Option<string>[] = [
    { value: "", label: "默认（Chicago 作者-年份）" },
    ...cslFiles.map((f) => ({ value: f.path, label: rel(root, f.path), group: "文件夹里的样式" })),
    ...(o.csl && !cslFiles.some((f) => f.path === o.csl) ? [{ value: o.csl, label: baseName(o.csl), group: "其他位置" }] : []),
    { value: "__pick", label: "选择 .csl 文件…", group: "其他位置" },
  ];
  const H = o.H[lv];
  const marginPreset = [o.mt, o.mb, o.ml, o.mr].every((x) => !x) ? "" : MARGINS.find(([, , m]) => m.every((x, i) => parseFloat(x) === parseFloat([o.mt, o.mb, o.ml, o.mr][i])))?.[0] ?? "custom";
  const hk = (k: string) => `H.${lv}.${k}`;

  const pages = (
    <>
      {o.fmt === "docx" && <div className="og"><h5>参考文档</h5>
        <div className="orow"><span>样式来源</span><Select value={o.ref} options={refOptions} ariaLabel="参考文档" width={300}
          onChange={(v) => (v === "__pick" ? pickReference() : applyReference(v))} /></div>
        <p className="dnote">选了参考文档，会读出它的字体、字号、页边距填进下面（带颜色的字段）；没填的项沿用参考文档。</p>
      </div>}
      {o.fmt !== "html" && <div className="og"><h5>页面</h5>
        <div className="orow"><span>纸张</span>{xf("paper", <Select value={o.paper} ariaLabel="纸张" onChange={(v) => set({ paper: v as ExportOptions["paper"] })}
          options={[{ value: "", label: `默认（${D.paper}）` }, ...Object.keys(PAPERS).map((k) => ({ value: k, label: k === "16K" ? "16 开" : k, hint: `${PAPERS[k][0]}×${PAPERS[k][1]} mm` })), { value: "custom", label: "自定义尺寸" }]} />)}</div>
        {o.paper === "custom" && <div className="orow"><span>宽 × 高</span><div className="pair">{numf("pw", "宽", { min: 50, max: 1000 }, "mm", "210")}{numf("ph", "高", { min: 50, max: 1000 }, "mm", "297")}</div></div>}
        <div className="orow"><span>页边距<small>厘米</small></span><div className="pair mseg">
          <Seg label="页边距预设" value={marginPreset} options={[["", "默认"], ...MARGINS.map(([k, l]) => [k, l] as [string, string])]}
            onChange={(k) => { const m = MARGINS.find(([x]) => x === k)?.[2] ?? ["", "", "", ""]; set({ mt: m[0], mb: m[1], ml: m[2], mr: m[3] }); }} />
          {marginPreset === "custom" && <span className="dnote">自定义</span>}</div></div>
        <div className="orow"><span /><div className="quad">
          {(["mt", "mb", "ml", "mr"] as const).map((k, i) => <label key={k}><span>{"上下左右"[i]}</span>{numf(k, `${"上下左右"[i]}边距`, { min: 0, max: 10, step: 0.1 })}</label>)}
        </div></div>
        <More id="hf" label="页眉和页脚">
        <div className="orow"><span>页眉</span><div className="pair"><input className="tin" value={o.header} placeholder="不显示" aria-label="页眉" onChange={(e) => set({ header: e.target.value })} />
          <Seg label="页眉对齐" value={o.headerAlign} options={[["left", "左"], ["center", "中"], ["right", "右"]]} onChange={(v) => set({ headerAlign: v })} /></div></div>
        <div className="orow"><span>页脚</span><div className="pair"><input className="tin" value={o.footer} placeholder="不显示" aria-label="页脚" onChange={(e) => set({ footer: e.target.value })} />
          <Seg label="页脚对齐" value={o.footerAlign} options={[["left", "左"], ["center", "中"], ["right", "右"]]} onChange={(v) => set({ footerAlign: v })} /></div></div>
        <p className="dnote tokens">可以插入 {(["{页码}", "{总页数}", "{标题}"]).map((t) => <button key={t} type="button" className="tok" onClick={() => set({ footer: o.footer + t })} title="加到页脚">{t}</button>)}，例如 第 {"{页码}"} 页 / 共 {"{总页数}"} 页</p>
        </More>
      </div>}
      {o.fmt === "html" && <div className="og"><h5>网页</h5>
        <p className="dnote">单个 .html 文件，图片和样式都在里面，直接发给别人就能打开；版式和 HolyMark 的阅读模式一样，深色跟随系统；公式用 MathML。</p>
      </div>}
      <div className="og"><h5>正文</h5>
        <div className="orow"><span>中文字体</span>{xf("cjk", <FontSelect value={o.cjk} fonts={fonts} allowDefault defaultLabel={fontDefault("cjk")} ariaLabel="中文字体" onChange={(v) => set({ cjk: v })} />)}</div>
        <div className="orow"><span>西文字体</span>{xf("latin", <FontSelect value={o.latin} fonts={fonts} allowDefault defaultLabel={fontDefault("latin")} ariaLabel="西文字体" onChange={(v) => set({ latin: v })} />)}</div>
        <div className="orow"><span>字号</span>{xf("size", <Select value={o.size} options={withCustom(sizeOpts(hint("size")), o.size)} ariaLabel="字号" onChange={(v) => set({ size: v })} />)}</div>
        <div className="orow"><span>行距</span><div className="pair"><Seg label="行距方式" value={o.lsMode} options={[["multi", "倍数"], ["fixed", "固定值"]]} onChange={(v) => set({ lsMode: v, ls: "" })} />
          {xf("ls", <NumberField value={o.ls} placeholder={o.lsMode === "fixed" ? "20" : hint("ls")} min={o.lsMode === "fixed" ? 6 : 0.5} max={o.lsMode === "fixed" ? 72 : 4} step={o.lsMode === "fixed" ? 1 : 0.05} unit={o.lsMode === "fixed" ? "pt" : "倍"} ariaLabel="行距" onCommit={(v) => set({ ls: v })} />)}</div></div>
        <div className="orow"><span>首行缩进</span>{numf("indent", "首行缩进", { min: 0, max: 8, step: 0.5 }, "字符")}</div>
        <More id="body">
        <div className="orow"><span>段前 / 段后</span><div className="pair">{numf("before", "段前", { min: 0, max: 72, step: 0.5 }, "pt")}{numf("after", "段后", { min: 0, max: 72, step: 0.5 }, "pt")}</div></div>
        <div className="orow"><span>对齐</span>{xf("align", <Seg label="对齐" value={o.align} options={[["", "默认"], ["left", "左对齐"], ["justify", "两端对齐"], ["center", "居中"]]} onChange={(v) => set({ align: v })} />)}</div>
        </More>
      </div>
      <div className="og"><h5>标题</h5>
        <div className="lvtabs"><Seg full label="标题级别" value={lv} options={LEVELS} onChange={setLv} /></div>
        <div className="orow"><span>字号</span>{xf(hk("size"), <Select value={H.size} options={withCustom(sizeOpts(D.H[lv].size), H.size)} ariaLabel="标题字号" onChange={(v) => setH({ size: v })} />)}</div>
        <div className="orow"><span>加粗</span>{xf(hk("bold"), <Seg label="加粗" value={H.bold} options={[["", "默认"], ["1", "加粗"], ["0", "不加粗"]]} onChange={(v) => setH({ bold: v })} />)}</div>
        <div className="orow"><span>编号</span><input className="tin" value={H.num} placeholder="保留原文编号" aria-label="标题编号" onChange={(e) => setH({ num: e.target.value })} /></div>
        <p className="dnote">例如 第{"{一}"}章、{"{1}.{2}"}。{"{1}{2}{3}"} 是各级的阿拉伯数字，{"{一}{二}{三}"} 是中文数字；填了以后，原文里写的编号会被替换。</p>
        <More id="heading">
        <div className="orow"><span>字体</span>{xf(hk("font"), <FontSelect value={H.font} fonts={fonts} allowDefault defaultLabel="同正文" ariaLabel="标题字体" onChange={(v) => setH({ font: v })} />)}</div>
        <div className="orow"><span>对齐</span>{xf(hk("align"), <Seg label="标题对齐" value={H.align} options={[["", "默认"], ["left", "左对齐"], ["center", "居中"]]} onChange={(v) => setH({ align: v })} />)}</div>
        {o.fmt === "docx" && <div className="orow"><span>颜色</span><Seg label="标题颜色" value={H.color} options={[["", "默认"], ["black", "黑色"]]} onChange={(v) => setH({ color: v })} /></div>}
        <div className="orow"><span>段前 / 段后</span><div className="pair">
          {xf(hk("before"), <NumberField value={H.before} placeholder="" min={0} max={72} step={0.5} unit="pt" ariaLabel="标题段前" onCommit={(v) => setH({ before: v })} />)}
          {xf(hk("after"), <NumberField value={H.after} placeholder="" min={0} max={72} step={0.5} unit="pt" ariaLabel="标题段后" onCommit={(v) => setH({ after: v })} />)}</div></div>
        </More>
      </div>
      <div className="og"><h5>参考文献</h5>
        <div className="orow"><span>引用样式</span><Select value={o.csl} options={cslOptions} ariaLabel="引用样式" width={300} onChange={(v) => (v === "__pick" ? pickCsl() : set({ csl: v }))} /></div>
        <p className="dnote">正文里的 [@key] 按这个格式排成引注和文末的参考文献表。国标 GB/T 7714 等格式可以从 Zotero 样式库下载 .csl 文件放进文件夹。{bibFiles.length ? `文献库：${bibFiles.map((b) => baseName(b)).join("、")}` : "文件夹里没有 .bib 文献库，[@key] 不会被处理。"}</p>
      </div>
      {(o.fmt === "docx" || o.fmt === "html") && <div className="og"><h5>批注</h5>
        <div className="orow"><span>文中批注</span><Seg label="文中批注" value={o.notes} options={[["comment", o.fmt === "html" ? "保留（悬停查看）" : "变成 Word 批注"], ["drop", "不导出"]]} onChange={(v) => set({ notes: v })} /></div>
      </div>}
      <div className="og"><h5>其他</h5>
        <div className="orow"><span>目录</span><label className="pair spread"><span className="dnote">在正文前生成目录</span><button type="button" className={"switch" + (o.toc ? " on" : "")} role="switch" aria-checked={o.toc} aria-label="生成目录" onClick={() => set({ toc: !o.toc })} /></label></div>
        {o.fmt === "pdf" && <div className="orow"><span>公式编号</span><label className="pair spread"><span className="dnote">单独成行的公式右侧显示 (1) (2)…</span><button type="button" className={"switch" + (o.eqNum ? " on" : "")} role="switch" aria-checked={o.eqNum} aria-label="公式编号" onClick={() => set({ eqNum: !o.eqNum })} /></label></div>}
        <More id="pandoc" label="高级">
        <div className="orow top"><span>Pandoc 参数</span><textarea className="xa" value={o.extra} placeholder="额外的参数，例如 --number-sections" aria-label="额外的 Pandoc 参数" onChange={(e) => set({ extra: e.target.value })} /></div>
        </More>
      </div>
    </>
  );

  const mdOpts = (
    <div className="og"><h5>Markdown</h5>
      <div className="orow"><span>属性区</span><Seg label="属性区" value={o.mdFm} options={[["keep", "保留"], ["drop", "去掉"]]} onChange={(v) => set({ mdFm: v })} /></div>
      <div className="orow"><span>批注</span><Seg label="批注" value={o.mdNotes} options={[["keep", "保留标记"], ["drop", "去掉，只留原文"]]} onChange={(v) => set({ mdNotes: v })} /></div>
      <div className="orow"><span>文献引用</span><Seg label="文献引用" value={o.mdCite} options={[["keep", "保留 [@key]"], ["text", "转为（作者，年份）"]]} onChange={(v) => set({ mdCite: v })} /></div>
      <p className="dnote">图片保持原来的相对路径；导出到别的文件夹时，记得一起拷贝图片。</p>
    </div>
  );

  return (
    <div className="scrim center" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={"xdlg" + (narrow ? " narrow" : "")} role="dialog" aria-label="导出">
        <div className="xh">
          <h3>导出「{batch ? batch.name : docTitle}」{batch && <small className="xcount">{batch.files.length} 篇</small>}</h3>
          {batch && <Seg label="批量导出方式" value={mode} options={[["merge", "合并成一个文件"], ["each", "分别导出"]]} onChange={setMode} />}
          <Seg label="格式" value={o.fmt} options={FMTS} onChange={(f) => { setErr(""); setO((x) => ({ ...x, fmt: f })); }} />
          <div className="xpre">
            {naming === null ? <>
              {/* 还没有预设时不显示下拉，只留「存为预设」 */}
              {/* 场景预设（学位论文、课程论文、投稿、打印稿）和自己存的预设放在一个下拉里 */}
              <Select value={activePreset} placeholder="套用预设…" ariaLabel="预设" width={200}
                options={[
                  ...SCENES.map((sc) => ({ value: "scene:" + sc.id, label: sc.name, hint: "", group: "常用场景", title: sc.hint })),
                  ...presets.map((p, i) => ({ value: String(i), label: p.name, group: "我的预设" })),
                  { value: "__export", label: "导出当前预设…", group: "分享" },
                  { value: "__import", label: "导入预设…", group: "分享" },
                ]}
                onChange={(v) => {
                  if (v === "__export") { void presetIO.exportPreset(); return; }
                  if (v === "__import") { void presetIO.importPreset(); return; }
                  const before = cloneOpts(o), ref0 = fromRef, prevPreset = activePreset, prevLast = lastPreset;
                  let appliedName = "";
                  if (v.startsWith("scene:")) {
                    const sc = SCENES.find((x) => x.id === v.slice(6));
                    if (!sc) return;
                    setO(applyScene(sc.id, o.fmt));
                    setFromRef(new Set());
                    setActivePreset(v);
                    setLastPreset(sc.name);
                    appliedName = sc.name;
                  } else {
                    const p = presets[+v];
                    if (!p) return;
                    setO(normalizeOpts({ ...p.opts, fmt: o.fmt }));
                    setFromRef(new Set());
                    setActivePreset(v);
                    setLastPreset(p.name);
                    appliedName = p.name;
                  }
                  say(`已套用「${appliedName}」预设`, "success", {
                    label: "撤销",
                    run: () => { setO(before); setFromRef(ref0); setActivePreset(prevPreset); setLastPreset(prevLast); },
                  });
                }} />
              <button type="button" className="btn" onClick={() => setNaming("")}>存为预设</button>
              {presetIO.node}
            </> : <form className="pair" onSubmit={(e) => {
              e.preventDefault();
              const nm = naming.trim();
              if (!nm) return;
              const next = [...presets.filter((p) => p.name !== nm), { name: nm, opts: cloneOpts(o) }];
              setPresets(next);
              setActivePreset(String(next.length - 1));
              setLastPreset(nm);
              setNaming(null);
            }}>
              <input className="tin" autoFocus placeholder="预设名称" aria-label="预设名称" value={naming} onChange={(e) => setNaming(e.target.value)} />
              <button type="submit" className="btn acc">保存</button><button type="button" className="btn" onClick={() => setNaming(null)}>取消</button>
            </form>}
          </div>
          <button className="ib xclose" onClick={onClose} aria-label="关闭"><Icon name="close" /></button>
        </div>
        {narrow && <div className="xnarrow"><Seg full label="选项或预览" value={side} options={[["opts", "选项"], ["pv", "预览"]]} onChange={setSide} /></div>}
        <div className={"xb" + (narrow ? " narrow " + side : "")}>
          <div className="xopts">{isMd ? mdOpts : pages}</div>
          <div className="xpv">
            <div className="pv-top">
              <span className="dnote">{isMd ? "导出后的文件内容" : pv === "page" ? <>实时预览 <span className="xinfo" title="分页和字体是近似效果，以导出的文件为准"><Icon name="info" size={13} /></span></> : <>配置文件 <span className="xinfo" title="导出时写入文件夹的 .holymark/export/，命令行里也能用"><Icon name="info" size={13} /></span></>}</span>
              {!isMd && <Seg label="预览方式" value={pv} options={[["page", "页面"], ["yaml", "配置文件"]]} onChange={setPv} />}
            </div>
            {isMd ? <pre className="xsrc">{markdownOut(text, o, bibMap)}</pre>
              : pv === "yaml" ? <div className="xcfg"><div className="fn">{defaultsName(o.fmt)}</div><pre className="xsrc">{yaml}</pre>
                {o.fmt === "pdf" && <><div className="fn">pdf-template.typst</div><pre className="xsrc">{template}</pre></>}
                {o.fmt === "docx" && <p className="dnote">版式写在同目录的 word-reference.docx 里{o.ref ? `（由 ${baseName(o.ref)} 改写）` : "（由 Pandoc 默认参考文档改写）"}。</p>}</div>
                : o.fmt === "html" ? <HtmlPage text={text} o={o} docDir={docDir} bib={bibMap} resolveImage={pvImage} />
                : <Pages text={text} o={o} docDir={docDir} bib={bibMap} title={docTitle} resolveImage={pvImage} />}
          </div>
        </div>
        <div className="xf-foot">
          <span className="xstatus">
            {err ? <span className="xerr" role="alert">{err}</span>
              : be.isDemo && !isMd ? <span>浏览器预览里只能看效果，导出 Word、PDF 和 HTML 请在 HolyMark 应用里进行。</span>
              : missing.length ? <span className="xerr">{isMac
                ? <>没有找到 {missing.join("、")}。可以在终端运行 <code>brew install {missing.join(" ").toLowerCase()}</code>，装好后重新打开导出窗口。</>
                : <>未找到内置的导出工具，请重新安装完整安装包，或自行安装 Pandoc 与 Typst。</>}</span>
                : tools && !isMd ? <span className="xinfo" tabIndex={0} title={[tools.pandoc && `Pandoc ${tools.pandoc.version.replace(/^pandoc\s*/i, "")}${tools.pandoc.bundled ? "（内置）" : ""}`, o.fmt === "pdf" && tools.typst && `Typst ${tools.typst.version.replace(/^typst\s*/i, "").split(" ")[0]}${tools.typst.bundled ? "（内置）" : ""}`].filter(Boolean).join("\n")}
                  aria-label="导出工具的版本"><Icon name="info" size={15} /></span> : null}
          </span>
          <button type="button" className="btn" title="回到默认值（A4、黑色标题……），可以撤销" onClick={() => {
            const before = cloneOpts(o), ref0 = fromRef, prevPreset = activePreset, prevLast = lastPreset;
            setO(normalizeOpts({ ...cloneOpts(DEFAULT_OPTS), fmt: o.fmt })); setFromRef(new Set()); setActivePreset("");
            say("已恢复默认的导出设置", "success", { label: "撤销", run: () => { setO(before); setFromRef(ref0); setActivePreset(prevPreset); setLastPreset(prevLast); } });
          }}>恢复默认</button>
          <button type="button" className="btn" onClick={onClose}>取消</button>
          {/* 导出中文字不换，只淡出、换成转圈：按钮宽度不变，旁边的按钮不会被挤动 */}
          <button type="button" className={"btn acc" + (busy ? " loading" : "")} aria-busy={busy || undefined} aria-label={busy ? "正在导出" : undefined}
            disabled={busy || missing.length > 0 || (be.isDemo && !isMd)} onClick={run}><span className="lbl">导出 .{EXT[o.fmt]}</span></button>
        </div>
        {job && <JobView job={job} fmt={o.fmt} be={be} onBack={() => setJob(null)} onClose={onClose} />}
      </div>
    </div>
  );
}

/**
 * Pandoc / Typst 的提示：一条提示常常带好几行说明，按行数数会多出好几倍。
 * 这里按「一条」来数，相同的合并，常见的几种换成中文说明。
 */
export function summarizeWarnings(raw: string): { text: string; n: number }[] {
  const items: string[] = [];
  for (const line of raw.split("\n")) {
    if (!line.trim()) continue;
    // 缩进的、或者 Typst 的「┌─ 文件:行」这类是上一条的说明
    if (items.length && (/^\s/.test(line) || /^[│┌└├─=^]/.test(line.trim()))) continue;
    items.push(line.trim());
  }
  const zh = (t: string) => {
    let m: RegExpMatchArray | null;
    if ((m = t.match(/unknown font family:\s*(.+)$/i))) return `本机中没有字体「${m[1].trim()}」，使用了替代字体`;
    if ((m = t.match(/Could not fetch resource\s+'?([^']+)'?/i))) return `找不到文件：${m[1].trim()}`;
    if ((m = t.match(/Missing character:.*?(\S+)\s*$/i))) return `字体中缺少字符：${m[1]}`;
    if (/Could not convert TeX math/i.test(t)) return "有公式没能正确转换";
    return t.replace(/^\[WARNING\]\s*/, "").replace(/^warning:\s*/i, "");
  };
  const out = new Map<string, number>();
  for (const it of items) { const k = zh(it); out.set(k, (out.get(k) ?? 0) + 1); }
  return [...out].map(([text, n]) => ({ text, n }));
}

/** 渐进展开（G2）：每组里不常用的设置收在「更多」后面，展开状态记在本机 */
function More({ id, label = "更多设置", children }: { id: string; label?: string; children: React.ReactNode }) {
  const key = "hm-export-more-" + id;
  const [open, setOpen] = useState(() => { try { return localStorage.getItem(key) === "1"; } catch { return false; } });
  const toggle = () => { setOpen(!open); try { localStorage.setItem(key, open ? "0" : "1"); } catch { /* 存不了就算了 */ } };
  return <>
    <button type="button" className={"xmore" + (open ? " open" : "")} aria-expanded={open} onClick={toggle}><Icon name="chevRight" size={12} />{label}</button>
    {open && <div className="xmore-b">{children}</div>}
  </>;
}

/* ---------------- 导出进度与完成 ---------------- */
function JobView({ job, fmt, be, onBack, onClose }: { job: Job; fmt: Fmt; be: Backend; onBack: () => void; onClose: () => void }) {
  const steps = STAGES[fmt];
  const cur = job.state === "running" ? Math.max(0, steps.findIndex(([k]) => k === job.stage)) : steps.length;
  const pct = job.state === "running" ? Math.round(((cur + 0.5) / steps.length) * 100) : 100;
  const warns = job.state === "done" ? summarizeWarnings(job.warnings) : [];
  const warnCount = warns.reduce((n, w) => n + w.n, 0);
  return (
    <div className="xjob" role={job.state === "error" ? "alert" : "status"} aria-live="polite">
      <div className={"xjob-card " + job.state}>
        {job.state === "running" && <>
          <div className="xjob-h"><span className="spin" aria-hidden="true" />正在导出 {fmt === "docx" ? "Word" : fmt === "pdf" ? "PDF" : "Markdown"}</div>
          <div className="xbar" aria-hidden="true"><i style={{ width: `${pct}%` }} /></div>
          <ol className="xsteps">
            {steps.map(([k, l], i) => <li key={k} className={i < cur ? "done" : i === cur ? "cur" : ""}><span className="mk">{i < cur ? <Icon name="check" size={12} /> : null}</span>{l}</li>)}
          </ol>
        </>}
        {job.state === "done" && <>
          <div className="xjob-badge ok"><Icon name="check" size={22} /></div>
          <h4>导出完成</h4>
          <div className="xjob-file"><b>{baseName(job.out)}</b><small>{dirOf(job.out)}</small></div>
          {warnCount > 0 && <details className="xwarn"><summary>有 {warnCount} 条提示，文件已经生成</summary>
            <ul>{warns.map((w, i) => <li key={i}>{w.text}{w.n > 1 && <span className="n">× {w.n}</span>}</li>)}</ul>
            <pre>{job.warnings}</pre></details>}
          <div className="xjob-acts">
            {!be.isDemo && <button type="button" className="btn" onClick={() => be.openPath(job.out)}><Icon name="open" size={14} />打开</button>}
            {!be.isDemo && <button type="button" className="btn" onClick={() => be.reveal(job.out)}>{isWindows ? "在资源管理器中显示" : "在访达中显示"}</button>}
            <button type="button" className="btn acc" autoFocus onClick={onClose}>完成</button>
          </div>
        </>}
        {job.state === "error" && <>
          <div className="xjob-badge bad"><Icon name="warn" size={22} /></div>
          <h4>导出没有成功</h4>
          <pre className="xjob-err">{job.error}</pre>
          <div className="xjob-acts"><button type="button" className="btn acc" autoFocus onClick={onBack}>返回修改</button></div>
        </>}
      </div>
    </div>
  );
}

/* ---------------- 分页预览 ---------------- */
/** 导出 HTML 的预览：不分页，按阅读版式连续排（N17） */
function HtmlPage({ text, o, docDir, bib, resolveImage }: { text: string; o: ExportOptions; docDir: string; bib: Map<string, BibEntry>; resolveImage: (s: string) => string }) {
  const { html } = useMemo(() => previewHTML(text, o, { docDir, bib, resolveImage }), [text, o, docDir, bib, resolveImage]);
  const e = effective(o);
  const style = { fontFamily: e.family, fontSize: `${Math.round(e.size * 4 / 3 * 0.8 * 10) / 10}px`, lineHeight: o.lsMode === "multi" && parseFloat(o.ls) ? o.ls : 1.75, textAlign: e.align, "--pv-indent": `${e.indent}em` } as React.CSSProperties;
  return <div className="xhtml"><div className="xhtml-in" style={style} dangerouslySetInnerHTML={{ __html: html }} /></div>;
}

function Pages({ text, o, docDir, bib, title, resolveImage }: { text: string; o: ExportOptions; docDir: string; bib: Map<string, BibEntry>; title: string; resolveImage: (s: string) => string }) {
  const box = useRef<HTMLDivElement>(null);
  const flow = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(420);
  const [availH, setAvailH] = useState(600);
  const [page, setPage] = useState(0);
  const [count, setCount] = useState(1);
  const { html, notes } = useMemo(() => previewHTML(text, o, { docDir, bib, resolveImage }), [text, o, docDir, bib, resolveImage]);
  const e = effective(o);
  const showNotes = o.fmt === "docx" && o.notes === "comment" && notes.length > 0;

  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    const f = () => { setW(el.clientWidth); setAvailH(el.clientHeight); };
    f();
    const ro = new ResizeObserver(f); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const maxW = Math.max(220, W - 32 - (showNotes ? 170 : 0));
  const width = Math.min(maxW, (availH - 70) * e.pw / e.ph, 520);
  const s = width / e.pw; // 像素 / 毫米
  const pt = 0.3528 * s;
  const height = e.ph * s;
  const [mt, mb, ml, mr] = e.margins.map((c) => c * 10 * s);
  const cw = width - ml - mr, ch = height - mt - mb, gap = 40;

  useLayoutEffect(() => {
    const f = flow.current; if (!f) return;
    const measure = () => { const c = Math.max(1, Math.round((f.scrollWidth + gap) / (cw + gap))); setCount(c); setPage((p) => Math.min(p, c - 1)); };
    measure();
    // 图片、公式加载后再量一次
    const imgs = [...f.querySelectorAll("img")];
    imgs.forEach((i) => i.addEventListener("load", measure, { once: true }));
    return () => imgs.forEach((i) => i.removeEventListener("load", measure));
  }, [html, cw, ch, e.size, e.lineHeight]);

  const tok = (t: string) => t.replace(/\{页码\}/g, String(page + 1)).replace(/\{总页数\}/g, String(count)).replace(/\{标题\}/g, title);
  const flowStyle = {
    height: ch, columnWidth: cw, columnGap: gap, columnFill: "auto", transform: `translateX(${-page * (cw + gap)}px)`,
    fontFamily: e.family, fontSize: e.size * pt, lineHeight: /pt$/.test(e.lineHeight) ? `${parseFloat(e.lineHeight) * pt}px` : e.lineHeight, textAlign: e.align,
    "--pv-indent": `${e.indent}em`, "--pv-before": `${e.before * pt}px`, "--pv-after": `${e.after * pt}px`,
    ...Object.fromEntries(e.heads.flatMap((h, i) => [
      [`--h${i + 1}-size`, `${h.size * pt}px`], [`--h${i + 1}-family`, h.family], [`--h${i + 1}-weight`, String(h.weight)], [`--h${i + 1}-align`, h.align],
      [`--h${i + 1}-before`, `${h.before * pt}px`], [`--h${i + 1}-after`, `${h.after * pt}px`], [`--h${i + 1}-color`, h.color],
    ])),
  } as React.CSSProperties;
  return (
    <div className="pv-area" ref={box}>
      <div className="pv-row">
        <div className="sheet" style={{ width, height }}>
          {o.header.trim() && <div className="hdr" style={{ left: ml, right: mr, top: mt * 0.45, fontSize: 9 * pt, textAlign: o.headerAlign }}>{tok(o.header)}</div>}
          <div className="vp" style={{ left: ml, top: mt, width: cw, height: ch }}>
            <div className={"flow" + (o.fmt === "docx" ? " docx" : "")} ref={flow} style={flowStyle} dangerouslySetInnerHTML={{ __html: html }} />
          </div>
          {o.footer.trim() && <div className="ftr" style={{ left: ml, right: mr, bottom: mb * 0.4, fontSize: 9 * pt, textAlign: o.footerAlign }}>{tok(o.footer)}</div>}
        </div>
        {showNotes && <div className="balloons">{notes.map((x, i) => <div key={i} className="balloon"><b>{x.who}</b>{x.text}</div>)}</div>}
      </div>
      <div className="pv-nav">
        <button type="button" className="btn sm" aria-label="上一页" disabled={page === 0} onClick={() => setPage(page - 1)}><Icon name="back" size={12} /></button>
        <span>第 {page + 1} 页，共 {count} 页</span>
        <button type="button" className="btn sm flip" aria-label="下一页" disabled={page >= count - 1} onClick={() => setPage(page + 1)}><Icon name="back" size={12} /></button>
      </div>
    </div>
  );
}
