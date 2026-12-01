/**
 * 课程里的「动手试试」：左边是一个真的编辑器（斜杠菜单、块把手、格式栏、批注、表格都是正文里那一套），
 * 右边「跟着做」列出几步，做到了按编辑器里的实际内容自动打勾。改动只在这里，不碰任何文件；「重来」回到初始内容。
 * 学院盖在正文上面，练习编辑器有焦点时快捷键经由 practiceBus 作用到这里，不会改到底下的文稿。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { EditorView } from "@codemirror/view";
import { Transaction } from "@codemirror/state";
import { Editor, EditorHandle } from "../../editor/Editor";
import type { PreviewOptions } from "../../editor/livePreview";
import { features, FeatureHooks } from "../../editor/features";
import { activeStyles } from "../../editor/commands";
import { FloatingToolbar } from "../../components/Toolbars";
import { TidyPanel } from "../../components/TidyPanel";
import { Icon } from "../../components/Icons";
import { citeText } from "../../lib/bib";
import { TIDY_DEFAULTS } from "../../lib/tidy";
import { Inline } from "./Inline";
import { clearPracticeTarget, runInView, setPracticeTarget } from "./practiceBus";
import { DEMO_BIB, PRACTICES, PracticeCtx } from "./practices";

const BIB = new Map(DEMO_BIB.map((b) => [b.key, b]));

/** 正文里打 @ 时弹出的文献列表（练习用的简化版：两条示例文献） */
function CitePop({ view, at, onClose }: { view: EditorView; at: number; onClose: () => void }) {
  const [sel, setSel] = useState(0);
  const [, force] = useState(0);
  const head = view.state.selection.main.head;
  const q = head > at ? view.state.sliceDoc(at + 1, head).toLowerCase() : "";
  const items = DEMO_BIB.filter((b) => !q || `${b.key} ${b.author} ${b.title} ${b.year}`.toLowerCase().includes(q));
  const pick = useCallback((i: number) => {
    const b = items[i];
    if (!b) return;
    const to = Math.max(view.state.selection.main.head, at + 1);
    const insert = `[@${b.key}]`;
    view.dispatch({ changes: { from: at, to, insert }, selection: { anchor: at + insert.length } });
    view.focus();
    onClose();
  }, [items, view, at, onClose]);
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (!view.hasFocus) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); e.stopPropagation(); setSel((s) => (s + (e.key === "ArrowDown" ? 1 : items.length - 1)) % Math.max(1, items.length)); }
      else if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); e.stopPropagation(); pick(sel); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); }
      else queueMicrotask(() => force((n) => n + 1));
    };
    addEventListener("keydown", f, true);
    return () => removeEventListener("keydown", f, true);
  }, [view, items.length, sel, pick, onClose]);
  // @ 被删掉、光标退到 @ 前面、打了空格：收起
  const gone = view.state.sliceDoc(at, at + 1) !== "@" || head <= at || /\s/.test(q);
  useEffect(() => { if (gone) onClose(); }, [gone, onClose]);
  const c = view.coordsAtPos(at);
  const host = view.dom.closest(".ftb-host")?.getBoundingClientRect();
  if (gone || !c || !host) return null;
  return (
    <div className="ac-pr-cite" style={{ left: Math.round(c.left - host.left), top: Math.round(c.bottom - host.top + 6) }} role="listbox" aria-label="文献"
      onMouseDown={(e) => e.preventDefault()}>
      <div className="gh"><span>文献</span><span>references.bib</span></div>
      {items.length ? items.map((b, i) => (
        <button key={b.key} className={"it" + (i === sel ? " sel" : "")} role="option" aria-selected={i === sel} onMouseEnter={() => setSel(i)} onClick={() => pick(i)}>
          <span className="t">{b.title}</span><small>{b.author}　{b.year}</small>
        </button>
      )) : <div className="none">没有找到</div>}
    </div>
  );
}

export function Practice({ n }: { n: number }) {
  const def = PRACTICES[n];
  const [gen, setGen] = useState(0);
  return def ? <PracticeBody key={`${n}-${gen}`} n={n} onReset={() => setGen((g) => g + 1)} /> : null;
}

function PracticeBody({ n, onReset }: { n: number; onReset: () => void }) {
  const def = PRACTICES[n];
  const ed = useRef<EditorHandle>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<EditorView | null>(null);
  const [tick, setTick] = useState(0);
  const [done, setDone] = useState<boolean[]>(() => def.tasks.map(() => false));
  const mem = useRef<Record<string, unknown>[]>(def.tasks.map(() => ({})));
  const [cite, setCite] = useState<number | null>(null);
  const [tidyAt, setTidyAt] = useState<{ left: number; top: number; origin: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const tidyOpen = useRef(false);
  tidyOpen.current = !!tidyAt;

  const preview = useMemo<PreviewOptions>(() => ({
    resolveImage: (s) => s,
    citeLabel: (keys) => citeText(keys, BIB),
    citeInfo: (k) => BIB.get(k),
    syntax: () => "active",
    onAtCite: def.bib ? (pos) => { setCite(pos); return true; } : undefined,
  }), [def.bib]);

  const hooks = useRef<FeatureHooks>({});
  hooks.current.slash = { run: (id) => { const v = ed.current?.view(); if (v) runInView(v, id); } };
  const extra = useMemo(() => features(hooks), []);

  // 编辑器在它自己的 effect 里建好（子组件的 effect 先跑），这里再取；初始光标放在指定文字后面，不抢焦点
  useEffect(() => {
    const v = ed.current?.view();
    if (!v) return;
    setView(v);
    // 开发时给浏览器里的自动化检查用
    if (import.meta.env.DEV && hostRef.current) (hostRef.current as unknown as { hmView: EditorView }).hmView = v;
    if (def.cursor) {
      const i = v.state.doc.toString().indexOf(def.cursor);
      if (i >= 0) v.dispatch({ selection: { anchor: i + def.cursor.length } });
    }
    // 课程页打开时练习区多半在屏幕下方：CodeMirror 不量看不见的编辑器，滚进来以后标题这类高行仍按估算行高算，
    // 块把手、点击位置都会偏到下一段（重新测量、重新装载都不管用，只有内容变动会重量）。
    // 练习区几乎整块进入视野时、鼠标第一次移进编辑区时，各插一个字再删掉：内容不变、不进撤销历史
    const touch = () => {
      const quiet = Transaction.addToHistory.of(false);
      v.dispatch({ changes: { from: 0, insert: " " }, annotations: quiet });
      v.dispatch({ changes: { from: 0, to: 1 }, annotations: quiet });
    };
    const io = new IntersectionObserver(([e]) => { if (e.intersectionRatio >= 0.9) { io.disconnect(); touch(); } }, { threshold: [0.9] });
    const host = hostRef.current;
    const enter = () => { host?.removeEventListener("pointerenter", enter); touch(); };
    if (host) { io.observe(host); host.addEventListener("pointerenter", enter); }
    return () => { io.disconnect(); host?.removeEventListener("pointerenter", enter); clearPracticeTarget(v); };
  }, [def.cursor]);

  const onSelection = useCallback((v: EditorView) => {
    if (v.hasFocus) setPracticeTarget({ view: v, extra: (id) => (id === "tidy" && def.tidy ? (openTidy(), true) : false) });
    setTick((t) => t + 1);
  }, [def.tidy]); // eslint-disable-line react-hooks/exhaustive-deps

  // 每次编辑器有动静就对一遍任务；做到了就一直算做到了
  useEffect(() => {
    if (!view) return;
    const ctx: Omit<PracticeCtx, "mem"> = { state: view.state, text: view.state.doc.toString(), host: hostRef.current, tidyOpen: tidyOpen.current };
    setDone((d) => {
      const next = d.map((x, i) => x || !!def.tasks[i].done({ ...ctx, mem: mem.current[i] }));
      return next.every((x, i) => x === d[i]) ? d : next;
    });
  }, [view, tick, def.tasks]);

  // 悬停提示这类延迟出现的东西不会触发编辑器更新：没做完时每半秒再对一遍
  const allDone = done.every(Boolean);
  useEffect(() => {
    if (allDone) return;
    const t = window.setInterval(() => setTick((x) => x + 1), 500);
    return () => window.clearInterval(t);
  }, [allDone]);

  const tidyBtn = useRef<HTMLButtonElement>(null);
  function openTidy() {
    const b = tidyBtn.current?.getBoundingClientRect();
    if (!b) return;
    setTidyAt({ left: Math.round(b.left), top: Math.round(b.bottom + 6), origin: "0 0" });
    setTick((t) => t + 1);
  }

  const cur = done.indexOf(false);
  const all = cur < 0;
  const active = view ? activeStyles(view.state, view.state.selection.main.from, view.state.selection.main.to) : new Set<never>();
  void tick;

  return (
    <section className="ac-practice" aria-label="动手试试">
      <header className="ac-pr-h">
        <b>动手试试</b>
        {/* 两句叠在同一格里换着淡入：做完了不加新行、不撑高练习区 */}
        <span className="ac-pr-msg">
          <span className={all ? "" : "on"} aria-hidden={all}>在这里随便改，不会影响你的文稿</span>
          <span className={"ok" + (all ? " on" : "")} role="status" aria-hidden={!all}>{all && <><Icon name="check" size={14} />都做到了，点「重来」可以再练一遍</>}</span>
        </span>
        <button className="btn sm ac-pr-reset" onClick={onReset}><Icon name="reset" size={14} />重来</button>
      </header>
      <div className="ac-pr-b">
        <div className="ac-pr-edwrap">
          {(def.tidy || def.paste) && <div className="ac-pr-bar">
            {def.tidy && <button ref={tidyBtn} className="btn sm" onMouseDown={(e) => e.preventDefault()} onClick={() => (tidyAt ? setTidyAt(null) : openTidy())}><Icon name="typography" size={14} />排版整理</button>}
            {def.paste && <button className="btn sm" onClick={() => { void navigator.clipboard?.writeText(def.paste!.text).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1600); }); }}>
              <Icon name={copied ? "check" : "copy"} size={14} />{def.paste.label}</button>}
          </div>}
          <div className="ac-pr-ed ftb-host hm-handle-area" ref={hostRef} onMouseOver={() => setTick((t) => t + 1)}>
            <Editor ref={ed} initial={def.doc} preview={preview} previewKey="practice" onChange={() => {}} onSelection={onSelection} onImages={() => {}} extra={extra} />
            {def.toolbar && view && <FloatingToolbar view={view} tick={tick} author="我" active={active} />}
            {cite !== null && view && <CitePop view={view} at={cite} onClose={() => setCite(null)} />}
          </div>
        </div>
        <ol className="ac-pr-tasks" aria-label="跟着做">
          <li className="hd">跟着做</li>
          {def.tasks.map((t, i) => (
            <li key={i} className={done[i] ? "done" : i === cur ? "cur" : ""}>
              <span className="mk">{done[i] ? <Icon name="check" size={12} /> : <span className="num">{i + 1}</span>}</span>
              <span className="tx"><Inline text={t.t} /></span>
            </li>
          ))}
        </ol>
      </div>
      {tidyAt && view && <TidyPanel view={view} rules={TIDY_DEFAULTS} text={view.state.doc.toString()} at={tidyAt}
        onApply={(r) => { view.dispatch({ changes: r.changes }); setTidyAt(null); view.focus(); }} onSettings={() => {}} onClose={() => setTidyAt(null)} />}
    </section>
  );
}
