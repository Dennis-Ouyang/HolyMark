/**
 * 案头：占满窗口的写作看板。写的时候不必看数字，收笔之后来这里坐一会儿。
 *
 * - 今日稿纸：今天写的字数折成 300 格稿纸，稿纸上是今天写得最多的那篇的末尾；
 * - 落笔时辰：近 30 天按十二时辰画成一圈，看自己多在什么时候写；
 * - 落墨：一周一列的周历，每天一滴墨，写得越多墨点越大，删改多于新写的日子画成空心圈；
 * - 书架：文件夹里的每篇文稿是一本书，书脊宽窄按字数，今天动过的夹着一根书签丝带；
 * - 这一周、还没收尾（开着的批注和任务列表里没勾的项）。
 *
 * 不提醒、不打卡、不排名，也不用颜色给数字加分减分：墨只有一种颜色，主题色只标「今天」「此刻」「正在写的这篇」。
 * 规矩和例外见 docs/design-vocabulary.md「案头」一节。
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Icon } from "../../components/Icons";
import { WindowControls } from "../../components/WindowControls";
import { useStagger } from "../../components/SidePanel";
import type { Backend, TreeNode } from "../../lib/backend";
import { countWords, headings, plainText } from "../../lib/markdown";
import { dayKey, lastDays, loadLog } from "../../lib/writingLog";
import { flatten } from "../../app/appUtils";
import { baseName, dirOf, relative } from "../../lib/paths";
import {
  COLS, ROWS, SHEET, SHICHEN, cnDate, hash01, inkRadius, inkWeeks, looseEnds, paperRows, paperText, shichenOf, shichenRange, shichenTotals,
  spineGlyphs, spineTitle, spineWidth, todaySheet, type InkDay, type LooseEnd,
} from "./deskData";
import { demoLog } from "./deskDemo";

export interface DeskProps {
  be: Backend;
  root: string;
  tree: TreeNode[];
  livePath: string;
  liveText: string;
  withPunct: boolean;
  mac: boolean;
  framed: boolean;
  onClose: () => void;
  onOpen: (path: string) => void;
  onOpenAt: (path: string, pos: number, len: number) => void;
}

const isMd = (p: string) => /\.(md|markdown)$/i.test(p);
const fmt = (n: number) => n.toLocaleString();
const signed = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n).toLocaleString();
const stem = (p: string) => baseName(p).replace(/\.(md|markdown)$/i, "");

export function Desk(p: DeskProps) {
  const today = useMemo(() => new Date(), []);
  const tk = dayKey(today);
  const log = useMemo(() => (p.be.isDemo ? demoLog(loadLog(), today) : loadLog()), [p.be.isDemo, today]);

  // 文件夹里所有 Markdown 文稿的正文（正在写的那篇用编辑器里的）
  const files = useMemo(() => flatten(p.tree).filter((f) => isMd(f.name)), [p.tree]);
  // 不是文稿的文件（PDF、表格、文献库……）平放在书架右端
  const others = useMemo(() => flatten(p.tree).filter((f) => !isMd(f.name) && !f.name.startsWith(".")).map((f) => f.path), [p.tree]);
  const [texts, setTexts] = useState<Map<string, string> | null>(null);
  useEffect(() => {
    let dead = false;
    (async () => {
      const m = new Map<string, string>();
      for (const f of files) m.set(f.path, f.path === p.livePath ? p.liveText : await p.be.readText(f.path).catch(() => ""));
      if (p.livePath && isMd(p.livePath) && !m.has(p.livePath)) m.set(p.livePath, p.liveText);
      if (!dead) setTexts(m);
    })();
    return () => { dead = true; };
  }, [files]); // eslint-disable-line react-hooks/exhaustive-deps

  const words = useMemo(() => {
    const m = new Map<string, number>();
    texts?.forEach((t, k) => m.set(k, countWords(plainText(t), p.withPunct)));
    return m;
  }, [texts, p.withPunct]);
  const total = [...words.values()].reduce((a, b) => a + b, 0);

  const todayFiles = useMemo(() => Object.entries(log.days[tk] || {})
    .map(([f, e]) => [f, p.withPunct ? e[3] - e[2] : e[1] - e[0]] as [string, number])
    .filter(([, n]) => n !== 0)
    .sort((a, b) => b[1] - a[1]), [log, tk, p.withPunct]);
  const week = useMemo(() => lastDays(log, today, 7, p.withPunct), [log, today, p.withPunct]);
  const todayNet = week[6].net;
  const weekNet = week.reduce((a, d) => a + d.net, 0);

  // 进场：和学院一样，挂上两帧后再淡入，免得第一帧画太久把过渡吃掉
  const [shown, setShown] = useState(false);
  useEffect(() => {
    let b = 0;
    const a = requestAnimationFrame(() => { b = requestAnimationFrame(() => setShown(true)); });
    return () => { cancelAnimationFrame(a); cancelAnimationFrame(b); };
  }, []);
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || document.querySelector(".scrim, .menu")) return;
      e.preventDefault();
      p.onClose();
    };
    addEventListener("keydown", f);
    return () => removeEventListener("keydown", f);
  });

  const folder = p.root ? baseName(p.root) : "";
  const stg = useStagger("desk");

  return (
    <div className={"desk" + (p.mac ? " mac" : "") + (shown ? " in" : "")} role="dialog" aria-modal="true" aria-label="案头">
      <header className="dk-top" data-tauri-drag-region>
        <button className="ib" onClick={p.onClose}><Icon name="left" size={14} />回到正文</button>
        <span className="sep" aria-hidden="true">/</span>
        <span className="dk-crumb">案头</span>
        <div className="spacer" data-tauri-drag-region />
        <span className="dk-date num" data-tauri-drag-region>{cnDate(today)}</span>
        {p.framed && <WindowControls />}
      </header>

      <div className="dk-main">
        <div className="dk-page">
          <section className={"dk-stats" + stg("stats").cls} style={stg("stats").style}>
            <Stat k="今天" v={signed(todayNet)} unit="字" />
            <Stat k="这一周" v={signed(weekNet)} unit="字" />
            <Stat k={folder ? `「${folder}」里的文稿` : "文稿"} v={texts ? fmt(total) : "…"} unit="字" sub={texts ? `${words.size} 篇` : ""} />
          </section>

          <div className="dk-grid">
            <Paper className={stg("paper").cls} style={stg("paper").style} net={todayNet} source={todayFiles.find(([, n]) => n > 0)?.[0] ?? p.livePath} texts={texts} />
            <div className="dk-col">
              <Dial className={stg("dial").cls} style={stg("dial").style} totals={useMemo(() => shichenTotals(log, today), [log, today])} now={today} />
              <Week className={stg("week").cls} style={stg("week").style} days={week} files={todayFiles} root={p.root} onOpen={p.onOpen} />
            </div>
            <Ink className={"wide" + stg("ink").cls} style={stg("ink").style} weeksOf={(n) => inkWeeks(log, today, n, p.withPunct)} root={p.root} />
            <Shelf className={"wide" + stg("shelf").cls} style={stg("shelf").style} root={p.root} texts={texts} words={words} touched={new Set(todayFiles.map(([f]) => f))}
              others={others}
              today={new Map(todayFiles)} current={p.livePath} onOpen={p.onOpen} />
            <Loose className={"wide" + stg("loose").cls} style={stg("loose").style} texts={texts} root={p.root} onOpenAt={p.onOpenAt} />
          </div>

          <p className="dk-coda">写的时候不必看这些数字。收笔之后，再来案头坐一会儿。</p>
        </div>
      </div>
    </div>
  );
}

function Stat({ k, v, unit, sub }: { k: string; v: string; unit: string; sub?: string }) {
  return (
    <div className="dk-stat">
      <div className="k">{k}</div>
      <div className="v"><b className="num">{v}</b><span>{unit}</span>{sub && <small className="num">{sub}</small>}</div>
    </div>
  );
}

interface Card { className?: string; style?: CSSProperties }

/* ---------------- 今日稿纸 ---------------- */

function Paper({ className = "", style, net, source, texts }: Card & { net: number; source: string; texts: Map<string, string> | null }) {
  const md = texts?.get(source) ?? "";
  const rows = useMemo(() => paperRows(paperText(md)), [md]);
  const sheet = todaySheet(rows, net);
  const blank = Array.from({ length: ROWS }, (_, r) => sheet.rows[r] ?? []);
  const caption = net > 0
    ? sheet.full > 0 ? `写满 ${sheet.full} 张，这一张写到第 ${fmt(sheet.filled)} 格` : `这一张写到第 ${fmt(sheet.filled)} 格`
    : net < 0 ? `今天删改多于新写，少了 ${fmt(-net)} 字` : "今天还没有落笔";
  return (
    <section className={"dk-card dk-paper " + className} style={style} aria-label="今日稿纸">
      <div className="dk-h"><h2>今日稿纸</h2><span className="num">{net > 0 ? `第 ${sheet.full + 1} 张` : ""}</span></div>
      <div className="dk-sheetwrap">
        {Array.from({ length: Math.min(3, sheet.full) }, (_, i) => <div key={i} className="dk-under" style={{ "--k": Math.min(3, sheet.full) - i } as CSSProperties} aria-hidden="true" />)}
        <div className="dk-sheet" aria-hidden="true">
          {blank.map((row, r) => (
            <div key={r} className="dk-row" style={{ "--r": r } as CSSProperties}>
              {Array.from({ length: COLS }, (_, c) => {
                const cell = row[c];
                return <span key={c} className={"c" + (cell?.ch && cell.ch.length > 1 ? " half" : "")}>{cell?.ch && <b>{cell.ch}</b>}{cell?.tail && <i>{cell.tail}</i>}</span>;
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="dk-paperfoot">
        <span>{caption}{net > 0 && md && <span className="src">　稿纸上是《{stem(source)}》的末尾</span>}</span>
        <span className="num spec">{COLS} × {ROWS} = {SHEET}</span>
      </div>
    </section>
  );
}

/* ---------------- 落笔时辰 ---------------- */

const R0 = 50, RL = 58;
function wedge(i: number, r1: number) {
  const a0 = ((i * 30 - 90 - 13) * Math.PI) / 180, a1 = ((i * 30 - 90 + 13) * Math.PI) / 180;
  const p = (r: number, a: number) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  return `M ${p(R0, a0)} L ${p(r1, a0)} A ${r1} ${r1} 0 0 1 ${p(r1, a1)} L ${p(R0, a1)} A ${R0} ${R0} 0 0 0 ${p(R0, a0)} Z`;
}

function Dial({ className = "", style, totals, now }: Card & { totals: number[]; now: Date }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(...totals);
  const sum = totals.reduce((a, b) => a + b, 0);
  const top = max > 0 ? totals.indexOf(max) : -1;
  const cur = shichenOf(now.getHours());
  const shownI = hover ?? top;
  // 「此刻」：按钟点和分钟算角度，子时的正中（0 点）在正上方
  const nowA = (((now.getHours() + now.getMinutes() / 60) * 15 - 90) * Math.PI) / 180;
  return (
    <section className={"dk-card dk-dial " + className} style={style} aria-label="落笔时辰">
      <div className="dk-h"><h2>落笔时辰</h2><span>近 30 天</span></div>
      <div className="dk-dialbox">
        <svg viewBox="-130 -130 260 260" role="img" aria-label={top >= 0 ? `近 30 天多在${SHICHEN[top]}时写作` : "还没有时辰记录"} onMouseLeave={() => setHover(null)}>
          {totals.map((v, i) => {
            const r1 = R0 + (max > 0 ? Math.max(3, (v / max) * RL) : 0);
            const a = ((i * 30 - 90) * Math.PI) / 180;
            return (
              <g key={i} className={"sc" + (hover === i ? " on" : "")} style={{ "--i": i } as CSSProperties} onMouseEnter={() => setHover(i)}>
                <path className="trk" d={wedge(i, R0 + RL)} />
                {v > 0 && <path className="val" d={wedge(i, r1)} style={{ opacity: .14 + .5 * (v / max) }} />}
                <text className={"lb" + (i === cur ? " cur" : "")} x={Math.round(Math.cos(a) * 121)} y={Math.round(Math.sin(a) * 121)} dominantBaseline="central" textAnchor="middle">{SHICHEN[i]}</text>
              </g>
            );
          })}
          <circle className="now" cx={(Math.cos(nowA) * (R0 + RL + 4)).toFixed(1)} cy={(Math.sin(nowA) * (R0 + RL + 4)).toFixed(1)} r="2.6"><title>此刻</title></circle>
        </svg>
        <div className="dk-dialc">
          {shownI >= 0 ? <>
            <b>{SHICHEN[shownI]}时</b>
            <span className="num">{shichenRange(shownI)}</span>
            <small>{hover === null ? "写得最多" : sum ? `占 ${Math.round((totals[shownI] / sum) * 100)}%` : ""}</small>
          </> : <>
            <b className="none">还没有记录</b>
            <small>从现在起，每次落笔的时辰都会记下来</small>
          </>}
        </div>
      </div>
    </section>
  );
}

/* ---------------- 这一周 ---------------- */

function Week({ className = "", style, days, files, root, onOpen }: Card & { days: { day: string; date: Date; net: number }[]; files: [string, number][]; root: string; onOpen: (p: string) => void }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...days.map((d) => d.net));
  const fmax = Math.max(1, ...files.map(([, n]) => Math.abs(n)));
  const wk = "日一二三四五六";
  const sel = hover === null ? null : days[hover];
  return (
    <section className={"dk-card dk-week " + className} style={style} aria-label="这一周">
      <div className="dk-h"><h2>{sel ? `${sel.date.getMonth() + 1} 月 ${sel.date.getDate()} 日` : "最近 7 天"}</h2><span className="num">{sel ? signed(sel.net) : ""}</span></div>
      <div className="dk-bars" onMouseLeave={() => setHover(null)}>
        {days.map((d, i) => (
          <div key={d.day} className={"col" + (hover === i ? " on" : "") + (i === 6 ? " today" : "")} onMouseEnter={() => setHover(i)} aria-label={`${d.day} ${signed(d.net)}`} style={{ "--i": i } as CSSProperties}>
            <i style={{ height: `${Math.max(d.net > 0 ? 6 : 2, Math.round((Math.max(0, d.net) / max) * 100))}%` }} />
            <span>{i === 6 ? "今" : wk[d.date.getDay()]}</span>
          </div>
        ))}
      </div>
      <div className="dk-sub">今天动过的文稿</div>
      {files.length ? <ul className="dk-today">
        {files.slice(0, 4).map(([f, n]) => (
          <li key={f}><button onClick={() => onOpen(f)} title={root ? relative(root, f) : f}>
            <span className="nm">{stem(f)}</span>
            <i style={{ width: `${Math.round((Math.abs(n) / fmax) * 100)}%` }} className={n < 0 ? "neg" : ""} />
            <b className="num">{signed(n)}</b>
          </button></li>
        ))}
      </ul> : <p className="dk-empty">还没有</p>}
    </section>
  );
}

/* ---------------- 落墨 ---------------- */

const PITCH = 20, LBL = 26, TOPL = 20;
function Ink({ className = "", style, weeksOf, root }: Card & { weeksOf: (n: number) => InkDay[][]; root: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [n, setN] = useState(26);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setN(Math.max(12, Math.min(53, Math.floor((el.clientWidth - LBL - 4) / PITCH))));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const weeks = useMemo(() => weeksOf(n), [weeksOf, n]);
  const all = weeks.flat().filter((d) => !d.future);
  const max = Math.max(1, ...all.map((d) => d.net));
  const wrote = all.filter((d) => d.net > 0);
  const sum = all.reduce((a, d) => a + d.net, 0);
  const [hover, setHover] = useState<InkDay | null>(null);
  const [hpos, setHpos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  // 月份标在这个月 1 号所在的那一列
  const months = weeks.map((col, i) => { const first = col.find((d) => d.date.getDate() === 1); return first ? { i, m: first.date.getMonth() + 1 } : null; }).filter(Boolean) as { i: number; m: number }[];
  const W = LBL + n * PITCH, H = TOPL + 7 * PITCH;
  const tk = dayKey(new Date());
  return (
    <section className={"dk-card dk-ink " + className} style={style} aria-label="落墨">
      <div className="dk-h"><h2>落墨</h2><span className="num">近 {n} 周 · 动笔 {wrote.length} 天 · 共 {signed(sum)} 字</span></div>
      <div className="dk-inkbox" ref={box} onMouseLeave={() => setHover(null)}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`近 ${n} 周每天写的字数，墨点越大写得越多`}>
          <defs>
            {/* 洇墨：一点分形噪声把墨点边缘推得不那么圆 */}
            <filter id="dk-bleed" x="-30%" y="-30%" width="160%" height="160%">
              <feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="7" result="n" />
              <feDisplacementMap in="SourceGraphic" in2="n" scale="1.7" xChannelSelector="R" yChannelSelector="G" />
            </filter>
          </defs>
          {months.map(({ i, m }) => <text key={i} className="ml" x={LBL + i * PITCH + 2} y={12}>{m} 月</text>)}
          {["一", "三", "五", "日"].map((t, k) => <text key={t} className="wl" x={4} y={TOPL + [0, 2, 4, 6][k] * PITCH + PITCH / 2} dominantBaseline="central">{t}</text>)}
          <g filter="url(#dk-bleed)">
            {weeks.map((col, w) => col.map((d, k) => {
              if (d.future || d.net <= 0) return null;
              const cx = LBL + w * PITCH + PITCH / 2, cy = TOPL + k * PITCH + PITCH / 2, r = inkRadius(d.net, max);
              const t = Math.sqrt(d.net / max);
              return <g key={d.key} className="drop" style={{ "--w": w } as CSSProperties}>
                <circle cx={cx} cy={cy} r={(r + 2.2).toFixed(2)} className="halo" style={{ opacity: .05 + .07 * t }} />
                <circle cx={cx} cy={cy} r={r.toFixed(2)} className="ink" style={{ opacity: .3 + .5 * t }} />
              </g>;
            }))}
          </g>
          {weeks.map((col, w) => col.map((d, k) => {
            if (d.future) return null;
            const cx = LBL + w * PITCH + PITCH / 2, cy = TOPL + k * PITCH + PITCH / 2;
            return <g key={d.key}>
              {d.net === 0 && <circle cx={cx} cy={cy} r={1.4} className="dot" />}
              {d.net < 0 && <circle cx={cx} cy={cy} r={Math.max(3, inkRadius(-d.net, max) * .8).toFixed(2)} className="hollow" />}
              {d.key === tk && <circle cx={cx} cy={cy} r={9.2} className="todayring" />}
              {hover?.key === d.key && <circle cx={cx} cy={cy} r={9.2} className="hovring" />}
              <rect x={cx - PITCH / 2} y={cy - PITCH / 2} width={PITCH} height={PITCH} className="hit"
                onMouseEnter={() => { setHover(d); setHpos({ x: Math.round(cx), y: Math.round(cy - 12) }); }} />
            </g>;
          }))}
        </svg>
        {hover && (
          <div className="dk-inktip" style={{ left: hpos.x, top: hpos.y }} role="tooltip" key={hover.key}>
            <div className="t"><span>{hover.date.getMonth() + 1} 月 {hover.date.getDate()} 日 · 星期{"日一二三四五六"[hover.date.getDay()]}</span><b className="num">{hover.net ? signed(hover.net) : "没动笔"}</b></div>
            {hover.files.slice(0, 3).map(([f, v]) => <div key={f} className="f"><span title={root ? relative(root, f) : f}>{stem(f)}</span><span className="num">{signed(v)}</span></div>)}
            {hover.files.length > 3 && <div className="f more">还有 {hover.files.length - 3} 篇</div>}
          </div>
        )}
      </div>
      <div className="dk-legend">
        <span>少</span>
        <svg width="84" height="16" viewBox="0 0 84 16" aria-hidden="true"><g filter="url(#dk-bleed)">{[.05, .2, .45, .75, 1].map((f, i) => <circle key={i} cx={8 + i * 17} cy={8} r={inkRadius(f, 1)} className="ink" style={{ opacity: .3 + .5 * Math.sqrt(f) }} />)}</g></svg>
        <span>多</span>
        <span className="gap" />
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="4.5" className="hollow" /></svg>
        <span>删改多于新写</span>
      </div>
    </section>
  );
}

/* ---------------- 书架 ---------------- */

function Shelf({ className = "", style, root, texts, words, touched, today, current, others, onOpen }: Card & {
  root: string; texts: Map<string, string> | null; words: Map<string, number>; touched: Set<string>; today: Map<string, number>; current: string; others: string[]; onOpen: (p: string) => void;
}) {
  // 按所在文件夹分组；同一组里按文件名排（编号就是章节顺序）
  const groups = useMemo(() => {
    const g = new Map<string, string[]>();
    for (const f of [...words.keys()].sort((a, b) => a.localeCompare(b, "zh-Hans-CN", { numeric: true }))) {
      const d = root && dirOf(f) !== root ? relative(root, dirOf(f)) : "";
      if (!g.has(d)) g.set(d, []);
      g.get(d)!.push(f);
    }
    return [...g.entries()].sort((a, b) => (a[0] === "" ? 1 : b[0] === "" ? -1 : a[0].localeCompare(b[0], "zh-Hans-CN", { numeric: true })));
  }, [words, root]);
  const wrap = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<{ path: string; x: number; top: number } | null>(null);
  const total = [...words.values()].reduce((a, b) => a + b, 0);
  const show = (f: string, el: HTMLElement) => {
    const w = wrap.current!.getBoundingClientRect(), r = el.getBoundingClientRect();
    setHover({ path: f, x: Math.round(Math.min(Math.max(r.left + r.width / 2 - w.left, 128), w.width - 128)), top: Math.round(r.top - w.top) });
  };
  const outline = hover && texts ? headings(texts.get(hover.path) ?? "").filter((h) => h.level <= 2).slice(0, 6) : [];
  return (
    <section className={"dk-card dk-shelfcard " + className} style={style} aria-label="书架">
      <div className="dk-h"><h2>书架</h2><span className="num">{words.size} 篇 · 共 {fmt(total)} 字</span></div>
      <div className="dk-shelfwrap" ref={wrap} onMouseLeave={() => setHover(null)}>
        {!texts ? <div className="dk-shelf loading" /> : !words.size ? <p className="dk-empty">这个文件夹里还没有 Markdown 文稿</p> : (
          <div className="dk-shelf">
            {groups.map(([g, fs]) => (
              <div key={g} className="dk-group">
                <div className="dk-books">
                  {fs.map((f) => {
                    const n = words.get(f) ?? 0, h = hash01(f), { num, title } = spineTitle(baseName(f));
                    const H = Math.round(172 + h * 44);
                    // 上下各留 24px 的书脊装饰线，编号占一格，每个字约 16px
                    const glyphs = spineGlyphs(title, Math.floor((H - 48 - (num ? 22 : 0)) / 16));
                    return (
                      <button key={f} className={"dk-book" + (f === current ? " cur" : "") + (hover?.path === f ? " on" : "")}
                        style={{ "--w": `${spineWidth(n)}px`, "--h": `${H}px`, "--t": `${Math.round(5 + h * 9)}%` } as CSSProperties}
                        onMouseEnter={(e) => show(f, e.currentTarget)} onFocus={(e) => show(f, e.currentTarget)} onBlur={() => setHover(null)}
                        onClick={() => onOpen(f)} aria-label={`${stem(f)}，${fmt(n)} 字`}>
                        {touched.has(f) && <i className="ribbon" aria-hidden="true" />}
                        <span className="sp">{num && <span className="tcy">{num}</span>}{glyphs.map((g, i) => <span key={i} className={g.length > 1 || /[\x21-\x7e]/.test(g) ? "lat" : "g"}>{g}</span>)}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="dk-glabel">{g || "（根目录）"}</div>
              </div>
            ))}
            <div className="dk-plank" />
            {others.length > 0 && (
              <div className="dk-group dk-pilegroup">
                <div className="dk-pile">
                  {others.slice(-7).reverse().map((f) => {
                    const h = hash01(f);
                    return (
                      <button key={f} className={"dk-flat" + (hover?.path === f ? " on" : "")} style={{ "--fw": `${Math.round(118 + h * 40)}px`, "--dx": `${Math.round((h - .5) * 14)}px`, "--t": `${Math.round(4 + h * 8)}%` } as CSSProperties}
                        onMouseEnter={(e) => show(f, e.currentTarget)} onFocus={(e) => show(f, e.currentTarget)} onBlur={() => setHover(null)} onClick={() => onOpen(f)} aria-label={baseName(f)}>
                        <span>{baseName(f)}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="dk-glabel">{others.length > 7 ? `其他文件 · 另有 ${others.length - 7} 个` : "其他文件"}</div>
              </div>
            )}
          </div>
        )}
        {hover && (
          <div className="dk-bookcard" style={{ left: hover.x, top: hover.top }} key={hover.path} role="tooltip">
            <div className="t">{words.has(hover.path) ? stem(hover.path) : baseName(hover.path)}</div>
            <div className="m num">{words.has(hover.path) ? `${fmt(words.get(hover.path) ?? 0)} 字${today.get(hover.path) ? `　今天 ${signed(today.get(hover.path)!)}` : ""}` : root ? relative(root, dirOf(hover.path)) || "根目录" : ""}</div>
            {outline.length > 0 && <ul>{outline.map((h, i) => <li key={i} className={"l" + h.level}>{h.text}</li>)}</ul>}
            <div className="hint">{words.has(hover.path) ? "点一下打开" : "点一下预览"}</div>
          </div>
        )}
      </div>
    </section>
  );
}

/* ---------------- 还没收尾 ---------------- */

function Loose({ className = "", style, texts, root, onOpenAt }: Card & { texts: Map<string, string> | null; root: string; onOpenAt: (p: string, pos: number, len: number) => void }) {
  const items = useMemo(() => {
    const out: LooseEnd[] = [];
    texts?.forEach((t, f) => out.push(...looseEnds(f, t)));
    return out.sort((a, b) => a.path.localeCompare(b.path, "zh-Hans-CN", { numeric: true }) || a.pos - b.pos);
  }, [texts]);
  const stg = useStagger("loose" + (texts ? "1" : "0"));
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, 8);
  const notes = items.filter((x) => x.kind === "note").length;
  return (
    <section className={"dk-card dk-loose " + className} style={style} aria-label="还没收尾">
      <div className="dk-h"><h2>还没收尾</h2><span className="num">{items.length ? `${notes} 条批注 · ${items.length - notes} 项任务` : ""}</span></div>
      {!texts ? null : !items.length ? <p className="dk-empty">没有开着的批注，也没有没勾的任务。</p> : <>
        <ul className="dk-looselist">
          {shown.map((x) => {
            const s = stg(x.path + ":" + x.pos);
            return (
              <li key={x.path + ":" + x.pos} className={s.cls.trim()} style={s.style}>
                <button onClick={() => onOpenAt(x.path, x.pos, x.len)} title={x.quote ? `原文：${x.quote}` : undefined}>
                  <span className="ic"><Icon name={x.kind === "note" ? "note" : "square"} size={14} /></span>
                  <span className="tx">{x.who && <span className="who">{x.who}：</span>}{x.text || x.quote}</span>
                  <span className="fn" title={root ? relative(root, x.path) : x.path}>{stem(x.path)}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {items.length > 8 && <button className="lnk dk-more" onClick={() => setAll(!all)}>{all ? "收起" : `还有 ${items.length - 8} 条`}</button>}
      </>}
    </section>
  );
}

