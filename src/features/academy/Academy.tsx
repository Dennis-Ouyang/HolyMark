/**
 * HolyMark 学院：占满窗口的帮助视图。左栏是搜索、阅读进度、课程目录和导览、提示的开关；
 * 右边是学院首页（题图 + 接着读 + 课程卡片）、课程页（题图 + 适用场景 + 操作方法 + 提示 + 课程操作）或附录。
 * 文案都在 content.ts；课程操作交给 App 执行（onAction）。
 */
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "../../components/Icons";
import { WindowControls } from "../../components/WindowControls";
import { CATEGORY_TITLE, commandsIn, isCustomShortcut, keyCaps, shortcutOf, type CommandCategory } from "../../lib/commandRegistry";
import {
  ACADEMY, APPENDICES, AppendixId, CHAPTERS, EXTRA_TIPS, KEYS_CUSTOM_TAG, KEYS_NOTE, LESSONS, LessonRef, STORAGE_ROWS,
  SYNTAX_NOTE, SYNTAX_ROWS, TIPS, lessonOf, nextUp,
} from "./content";
import { Inline, plain } from "./Inline";
import { AcademyHero, LessonArt } from "./LessonArt";
import { StepFig } from "./StepArt";
import { Practice } from "./LessonPractice";
import { academy, useAcademyState } from "./progress";

export type AcademyPage = "home" | number | AppendixId;

export interface AcademyProps {
  page: AcademyPage;
  onPage: (p: AcademyPage) => void;
  onClose: () => void;
  /** 课程操作按钮（act 见 content.ts） */
  onAction: (act: string) => void;
  onTour: () => void;
  onDemo: () => void;
  inDemo: boolean;
  /** 重置提示后弹提示条（带撤销） */
  onResetTips: () => void;
  /** macOS 上给红绿灯让位；Windows 上自己画窗口按钮 */
  mac: boolean;
  framed: boolean;
}

const refLabel = (r: LessonRef) => (typeof r === "number" ? `第 ${r} 课` : `附录 ${r}`);
const refTitle = (r: LessonRef) => (typeof r === "number" ? lessonOf(r)?.title ?? "" : APPENDICES.find((a) => a.id === r)?.title ?? "");

function Check() {
  return <span className="ac-ck" role="img" aria-label="已读"><Icon name="check" size={14} /></span>;
}

/* ---------------- 搜索 ---------------- */

interface Hit { group: "lessons" | "appendix" | "tips"; page: AcademyPage; label: string; title: string; sub: string }

function searchAll(q: string): Hit[] {
  const k = q.trim().toLowerCase();
  if (!k) return [];
  const has = (...xs: (string | undefined)[]) => xs.some((x) => x && plain(x).toLowerCase().includes(k));
  const hits: Hit[] = [];
  for (const l of LESSONS) {
    if (has(l.title, l.sub, l.scene, l.tip, l.action.label, ...l.steps.flatMap((s) => [s.t, s.d]))) hits.push({ group: "lessons", page: l.n, label: `第 ${l.n} 课`, title: l.title, sub: l.sub });
  }
  const app: Record<AppendixId, string[]> = {
    A: [SYNTAX_NOTE, ...SYNTAX_ROWS.flat()],
    B: [KEYS_NOTE, ...(Object.keys(CATEGORY_TITLE) as CommandCategory[]).flatMap((c) => commandsIn(c).map((x) => x.title))],
    C: STORAGE_ROWS.flat(),
  };
  for (const a of APPENDICES) if (has(a.title, ...app[a.id])) hits.push({ group: "appendix", page: a.id, label: `附录 ${a.id}`, title: a.title, sub: "" });
  for (const t of TIPS) if (has(t.title, ...t.points.flatMap((p) => [p.t, p.d]))) hits.push({ group: "tips", page: t.lesson, label: "", title: t.title, sub: `第 ${t.lesson} 课　${lessonOf(t.lesson)?.title}` });
  for (const t of EXTRA_TIPS) if (has(t.text)) hits.push({ group: "tips", page: t.lesson, label: "", title: plain(t.text), sub: `第 ${t.lesson} 课　${lessonOf(t.lesson)?.title}` });
  return hits;
}

/* ---------------- 主组件 ---------------- */

export function Academy(p: AcademyProps) {
  const st = useAcademyState();
  const read = useMemo(() => new Set(st.read), [st.read]);
  const [q, setQ] = useState("");
  const main = useRef<HTMLDivElement>(null);
  const hits = useMemo(() => searchAll(q), [q]);
  const go = (pg: AcademyPage) => { setQ(""); p.onPage(pg); };

  // 进场：先以透明挂上去，等真正出了两帧再切到显示，用过渡淡入。
  // 学院首页内容多，第一帧要画很久；直接用 CSS 动画的话，动画从样式生效就开始计时，等画面出来已经播完了，看上去是硬切
  const [shown, setShown] = useState(false);
  useEffect(() => {
    let b = 0;
    const a = requestAnimationFrame(() => { b = requestAnimationFrame(() => setShown(true)); });
    return () => { cancelAnimationFrame(a); cancelAnimationFrame(b); };
  }, []);

  // 换页回到顶部
  useEffect(() => { main.current?.scrollTo({ top: 0 }); }, [p.page, q]);
  // 在课程页停留超过 2 秒记为已读
  useEffect(() => {
    if (typeof p.page !== "number") return;
    const n = p.page;
    const t = window.setTimeout(() => academy.markRead(n), 2000);
    return () => window.clearTimeout(t);
  }, [p.page]);
  // Esc：先清空搜索，再返回写作
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || document.querySelector(".scrim, .menu")) return;
      e.preventDefault();
      // 焦点在「动手试试」的编辑器里：Esc 只是离开编辑器
      const ae = document.activeElement as HTMLElement | null;
      if (ae?.closest(".ac-practice")) { ae.blur(); return; }
      if (q) setQ(""); else p.onClose();
    };
    addEventListener("keydown", f);
    return () => removeEventListener("keydown", f);
  });

  return (
    <div className={"academy" + (p.mac ? " mac" : "") + (shown ? " in" : "")} role="dialog" aria-modal="true" aria-label={ACADEMY.title}>
      <header className="ac-top" data-tauri-drag-region>
        <button className="ib" onClick={p.onClose}><Icon name="left" size={14} />{ACADEMY.back}</button>
        <span className="sep" aria-hidden="true">/</span>
        <button className="ac-crumb" onClick={() => go("home")}>{ACADEMY.title}</button>
        <div className="spacer" data-tauri-drag-region />
        {p.framed && <WindowControls />}
      </header>

      <nav className="ac-nav" aria-label="课程目录">
        <label className="ac-search">
          <Icon name="search" size={14} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={ACADEMY.search} aria-label={ACADEMY.search} />
          {q && <button className="ac-x" aria-label={ACADEMY.clear} onClick={() => setQ("")}><Icon name="close" size={12} /></button>}
        </label>
        <div className="ac-prog">
          <span>已读 <b className="num">{st.read.length} / {LESSONS.length}</b></span>
          <i><i style={{ width: `${(st.read.length / LESSONS.length) * 100}%` }} /></i>
        </div>
        <div className="ac-list">
          <button className={"ac-ls" + (p.page === "home" && !q ? " sel" : "")} onClick={() => go("home")}><span className="tt">{ACADEMY.home}</span></button>
          {CHAPTERS.map((c) => {
            const ls = LESSONS.filter((l) => l.ch === c.n);
            return (
              <Fragment key={c.n}>
                <div className="ac-ch">{c.name}<span className="num">{ls.filter((l) => read.has(l.n)).length} / {ls.length}</span></div>
                {ls.map((l) => (
                  <button key={l.n} className={"ac-ls" + (p.page === l.n && !q ? " sel" : "")} onClick={() => go(l.n)}>
                    <span className="n num">第 {l.n} 课</span><span className="tt">{l.title}</span>{read.has(l.n) && <Check />}
                  </button>
                ))}
              </Fragment>
            );
          })}
          <div className="ac-ch">{ACADEMY.appendix}</div>
          {APPENDICES.map((a) => (
            <button key={a.id} className={"ac-ls" + (p.page === a.id && !q ? " sel" : "")} onClick={() => go(a.id)}><span className="n">{a.id}</span><span className="tt">{a.title}</span></button>
          ))}
        </div>
        <div className="ac-foot">
          <button className="ac-row" onClick={p.onTour}>{ACADEMY.tour}</button>
          <button className="ac-row" onClick={p.onDemo} disabled={p.inDemo}>{p.inDemo ? ACADEMY.demoOn : ACADEMY.demo}</button>
          <div className="ac-row ac-sw" title={ACADEMY.tipsSwitchNote}>
            <span>{ACADEMY.tipsSwitch}<small>{ACADEMY.tipsSwitchNote}</small></span>
            <button className={"switch" + (st.tipsOn ? " on" : "")} role="switch" aria-checked={st.tipsOn} aria-label={ACADEMY.tipsSwitch} onClick={() => academy.setTipsOn(!st.tipsOn)} />
          </div>
          <button className="ac-row" onClick={p.onResetTips}>{ACADEMY.resetTips}</button>
        </div>
      </nav>

      <div className="ac-main" ref={main}>
        {q ? <Results q={q} hits={hits} go={go} clear={() => setQ("")} />
          : p.page === "home" ? <Home read={read} go={go} />
            : typeof p.page === "number" ? <LessonPage n={p.page} read={read} go={go} onAction={(act) => { academy.markRead(p.page as number); p.onAction(act); }} />
              : <AppendixPage id={p.page} onAction={p.onAction} />}
      </div>
    </div>
  );
}

/* ---------------- 学院首页 ---------------- */

function Home({ read, go }: { read: Set<number>; go: (p: AcademyPage) => void }) {
  const up = nextUp(read);
  return (
    <div className="ac-home">
      <AcademyHero title={ACADEMY.title} sub={ACADEMY.heroSub} />
      <div className="ac-home-in">
        <p className="ac-intro">{ACADEMY.intro}</p>
        <section className="ac-next">
          <div className="t">
            <div className="k">{ACADEMY.next}</div>
            <div className="h"><span className="num">{up.num}</span>{up.title}</div>
            <div className="s">{up.sub}</div>
          </div>
          <button className="btn acc" onClick={() => go(up.lesson)}>{up.button}</button>
        </section>
        {CHAPTERS.map((c) => {
          const ls = LESSONS.filter((l) => l.ch === c.n);
          return (
            <section key={c.n} className="ac-sec">
              <div className="ac-sh"><h2>{c.name}</h2><span className="num">{ls.filter((l) => read.has(l.n)).length} / {ls.length}</span></div>
              <div className="ac-cards">
                {ls.map((l) => (
                  <button key={l.n} className="ac-card" onClick={() => go(l.n)}>
                    <LessonArt n={l.n} />
                    <span className="ct">
                      <span className="m num">第 {l.n} 课{read.has(l.n) && <Check />}</span>
                      <span className="t">{l.title}</span>
                      <span className="s">{l.sub}</span>
                    </span>
                  </button>
                ))}
              </div>
            </section>
          );
        })}
        <section className="ac-sec">
          <div className="ac-sh"><h2>{ACADEMY.appendix}</h2></div>
          <div className="ac-rels">
            {APPENDICES.map((a) => <button key={a.id} className="ac-rel" onClick={() => go(a.id)}><span className="n">附录 {a.id}</span>{a.title}</button>)}
          </div>
        </section>
      </div>
    </div>
  );
}

/* ---------------- 课程页 ---------------- */

function LessonPage({ n, read, go, onAction }: { n: number; read: Set<number>; go: (p: AcademyPage) => void; onAction: (act: string) => void }) {
  const l = lessonOf(n);
  if (!l) return null;
  const ch = CHAPTERS[l.ch - 1];
  const prev = lessonOf(n - 1), next = lessonOf(n + 1);
  return (
    <article className="ac-lesson">
      <LessonArt n={n} className="hero" />
      <div className="ac-page">
        <header className="ac-head">
          <div className="ac-eyebrow"><span className="tag">第 {n} 课</span>{ch.title}</div>
          <h1>{l.title}</h1>
          <p>{l.sub}</p>
        </header>
        <section className="ac-scene"><div className="k">{ACADEMY.scene}</div><p><Inline text={l.scene} /></p></section>
        <section className="ac-steps">
          <h2>{ACADEMY.steps}</h2>
          <ol>{l.steps.map((s, i) => <li key={i}><span className="k num">{i + 1}</span><div><b><Inline text={s.t} /></b><p><Inline text={s.d} /></p>{s.fig && <StepFig id={s.fig} />}</div></li>)}</ol>
        </section>
        <Practice n={n} />
        {l.tip && <aside className="ac-tipbox"><div className="k">{ACADEMY.tip}</div><Inline text={l.tip} /></aside>}
        <div><button className="btn acc" onClick={() => onAction(l.action.act)}>{l.action.label}</button></div>
        <section className="ac-relsec">
          <h2>{ACADEMY.related}</h2>
          <div className="ac-rels">
            {l.related.map((r) => <button key={String(r)} className="ac-rel" onClick={() => go(r)}><span className="n">{refLabel(r)}</span>{refTitle(r)}{typeof r === "number" && read.has(r) && <Check />}</button>)}
          </div>
        </section>
        <nav className="ac-pn" aria-label="上一课和下一课">
          {prev ? <button onClick={() => go(prev.n)}><small>{ACADEMY.prev}</small>{prev.title}</button> : <span />}
          {next && <button className="r" onClick={() => { academy.markRead(n); go(next.n); }}><small>{ACADEMY.nextLesson}</small>{next.title}</button>}
        </nav>
      </div>
    </article>
  );
}

/* ---------------- 附录 ---------------- */

function AppendixPage({ id, onAction }: { id: AppendixId; onAction: (act: string) => void }) {
  const a = APPENDICES.find((x) => x.id === id)!;
  return (
    <article className="ac-page ac-appx">
      <header className="ac-head">
        <div className="ac-eyebrow"><span className="tag">附录 {a.id}</span></div>
        <h1>{a.title}</h1>
        {id === "A" && <p><Inline text={SYNTAX_NOTE} /></p>}
        {id === "B" && <p>{KEYS_NOTE}</p>}
      </header>
      {id === "A" && (
        <table className="ac-table">
          <thead><tr><th>写法</th><th>效果</th></tr></thead>
          <tbody>{SYNTAX_ROWS.map(([w, e]) => <tr key={w}><td><code className="ac-code">{w}</code></td><td>{e}</td></tr>)}</tbody>
        </table>
      )}
      {id === "B" && <>
        <div><button className="btn" onClick={() => onAction("settings_keys")}>{ACADEMY.customKeys}</button></div>
        <KeyList />
      </>}
      {id === "C" && (
        <dl className="ac-dl">{STORAGE_ROWS.map(([t, d]) => <Fragment key={t}><dt>{t}</dt><dd><Inline text={d} /></dd></Fragment>)}</dl>
      )}
    </article>
  );
}

/** 附录 B：按命令注册表的类别列出快捷键，改过的标「已自定义」 */
function KeyList() {
  const cats = (Object.keys(CATEGORY_TITLE) as CommandCategory[]).filter((c) => c !== "help");
  return (
    <div className="ac-keys">
      {cats.map((cat) => {
        const rows = commandsIn(cat).filter((c) => !c.hidden && shortcutOf(c.id) && c.id !== "close_preview");
        if (!rows.length) return null;
        return (
          <section key={cat}>
            <h2>{CATEGORY_TITLE[cat]}</h2>
            <table className="ac-table keys"><tbody>
              {rows.map((c) => <tr key={c.id}><td>{c.title.replace(/…$/, "")}</td><td>{isCustomShortcut(c.id) && <span className="tag">{KEYS_CUSTOM_TAG}</span>}<span className="caps">{keyCaps(shortcutOf(c.id)!).map((k, i) => <kbd key={i}>{k}</kbd>)}</span></td></tr>)}
            </tbody></table>
          </section>
        );
      })}
    </div>
  );
}

/* ---------------- 搜索结果 ---------------- */

function Results({ q, hits, go, clear }: { q: string; hits: Hit[]; go: (p: AcademyPage) => void; clear: () => void }) {
  if (!hits.length) return (
    <div className="ac-page ac-empty">
      <Icon name="search" size={20} />
      <p>{ACADEMY.empty.replace("{q}", q.trim())}</p>
      <button className="btn" onClick={clear}>{ACADEMY.clear}</button>
    </div>
  );
  return (
    <div className="ac-page ac-results">
      {(["lessons", "appendix", "tips"] as const).map((g) => {
        const hs = hits.filter((h) => h.group === g);
        if (!hs.length) return null;
        return (
          <section key={g}>
            <h2>{ACADEMY.groups[g]}</h2>
            {hs.map((h, i) => (
              <button key={i} className="ac-hit" onClick={() => go(h.page)}>
                {h.label && <span className="n">{h.label}</span>}
                <span className="tx"><span className="t">{h.title}</span>{h.sub && <span className="s">{h.sub}</span>}</span>
              </button>
            ))}
          </section>
        );
      })}
    </div>
  );
}
