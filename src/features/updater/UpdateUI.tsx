/**
 * 更新的界面：
 * - 标题栏的「新版本 x.y.z」小按钮（浅底深字，窄窗口收成图标），点开是贴着它长出来的浮窗：
 *   版本、更新内容、「稍后」和唯一的主按钮。后台下载时不出现，下好了才出现，不打断写作。
 * - 设置 → 关于里的「软件更新」一行：当前状态、检查 / 下载 / 重启按钮、自动更新开关。
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "../../components/Icons";
import { Presence } from "../../components/Presence";
import { chipVisible, parseNotes, type UpdateState } from "./updater";
import { updater, useUpdateState } from "./useUpdater";

/** 下载进度：一圈细环，放在图标的位置，尺寸不变 */
function Ring({ p, size = 14 }: { p: number | null; size?: number }) {
  const r = (size - 3) / 2, c = 2 * Math.PI * r;
  return (
    <svg className={"upd-ring" + (p === null ? " spin" : "")} width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeOpacity=".22" strokeWidth="1.75" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round"
        strokeDasharray={`${(p ?? 0.25) * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
    </svg>
  );
}

/** 「**加粗**」只认这一种写法，其余原样显示 */
function Rich({ text }: { text: string }) {
  return <>{text.split(/\*\*(.+?)\*\*/g).map((t, i) => (i % 2 ? <b key={i}>{t}</b> : t.replace(/`([^`]+)`/g, "$1")))}</>;
}

export function Notes({ md }: { md: string }) {
  const groups = parseNotes(md);
  if (!groups.length) return <p className="upd-empty">这一版没有附更新说明。</p>;
  return <div className="upd-notes">{groups.map((g, i) => (
    <section key={i}>{g.title && <h6>{g.title}</h6>}<ul>{g.items.map((t, j) => <li key={j}><Rich text={t} /></li>)}</ul></section>
  ))}</div>;
}

const pct = (p: number | null) => (p === null ? "" : ` ${Math.round(p * 100)}%`);

/** 标题栏的「新版本」按钮：左栏收起（专注模式、窄窗口、手动隐藏）时才出现，左栏在时由左下角的圆形按钮代替 */
export function UpdateChip({ narrow, hidden }: { narrow: boolean; hidden?: boolean }) {
  const s = useUpdateState();
  const u = updater();
  const btn = useRef<HTMLButtonElement>(null);
  const show = chipVisible(s) && !hidden;
  const busy = s.phase === "downloading" || s.phase === "installing";
  return <>
    <Presence ms={110}>{show && (
      <button ref={btn} className={"updchip" + (narrow ? " icon" : "") + (s.open ? " on" : "")} aria-haspopup="dialog" aria-expanded={s.open}
        title={narrow ? `新版本 ${s.version}` : undefined} aria-label={`新版本 ${s.version}`} onClick={() => u.setOpen(!s.open)}>
        {busy ? <Ring p={s.phase === "installing" ? null : s.progress} /> : <Icon name="update" size={14} />}
        {!narrow && <span>新版本 {s.version}</span>}
      </button>
    )}</Presence>
    {createPortal(<Presence ms={110}>{show && s.open && <UpdatePop s={s} anchor={btn} />}</Presence>, document.body)}
  </>;
}

/** 左栏底部的更新按钮（浮窗和标题栏那个一样挂到 body 上，免得被左栏的 overflow 和毛玻璃裁掉）：主题色实心圆、白色图标；下载、安装时图标换成白色细环。浮窗从按钮上方长出来 */
export function UpdateDot({ hidden }: { hidden?: boolean }) {
  const s = useUpdateState();
  const u = updater();
  const btn = useRef<HTMLButtonElement>(null);
  const show = chipVisible(s) && !hidden;
  const busy = s.phase === "downloading" || s.phase === "installing";
  return <>
    <Presence ms={110}>{show && (
      <button ref={btn} className={"upddot" + (s.open ? " on" : "")} aria-haspopup="dialog" aria-expanded={s.open}
        title={`新版本 ${s.version}`} aria-label={`新版本 ${s.version}`} onClick={() => u.setOpen(!s.open)}>
        {busy ? <Ring p={s.phase === "installing" ? null : s.progress} size={14} /> : <Icon name="upArrow" size={14} />}
      </button>
    )}</Presence>
    {createPortal(<Presence ms={110}>{show && s.open && <UpdatePop s={s} anchor={btn} above />}</Presence>, document.body)}
  </>;
}

const W = 340;
function UpdatePop({ s, anchor, above }: { s: UpdateState; anchor: React.RefObject<HTMLButtonElement | null>; above?: boolean }) {
  const u = updater();
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number }>({ left: 0, top: 0 });
  useLayoutEffect(() => {
    const place = () => {
      const r = anchor.current?.getBoundingClientRect();
      if (!r) return;
      // 左栏底部：贴着按钮上沿往上长，左边对齐按钮、放不下就往左挪；标题栏：贴着按钮下沿、右边对齐
      if (above) setPos({ left: Math.max(8, Math.min(Math.round(r.left - 8), innerWidth - W - 8)), bottom: Math.round(innerHeight - r.top + 6) });
      else setPos({ left: Math.max(8, Math.round(r.right - W)), top: Math.round(r.bottom + 6) });
    };
    place();
    addEventListener("resize", place);
    return () => removeEventListener("resize", place);
  }, [anchor, above]);
  useEffect(() => {
    const down = (e: MouseEvent) => {
      const t = e.target as Node;
      if (box.current?.contains(t) || anchor.current?.contains(t)) return;
      u.setOpen(false);
    };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); u.setOpen(false); } };
    addEventListener("mousedown", down, true);
    addEventListener("keydown", key, true);
    return () => { removeEventListener("mousedown", down, true); removeEventListener("keydown", key, true); };
  }, [u, anchor]);

  const ready = s.phase === "ready" || s.phase === "installing";
  const loading = s.phase === "installing" || (s.phase === "downloading" && s.manual);
  return (
    <div ref={box} className={"hm-float updpop" + (above ? " up" : "")} role="dialog" aria-label="软件更新" style={{ ...pos, width: W, transformOrigin: above ? "bottom left" : "top right" }}>
      <div className="upd-h">
        <b>HolyMark {s.version}</b><span className="tag">新版本</span>
        <small>你现在用的是 {__APP_VERSION__}，重新启动前会先保存正在写的内容。</small>
      </div>
      <Notes md={s.notes ?? ""} />
      {s.error && <p className="upd-err" role="alert">{s.error}</p>}
      <div className="upd-f">
        <button className="btn" onClick={() => u.setOpen(false)}>稍后</button>
        <button className={"btn acc" + (loading ? " loading" : "")} disabled={loading} onClick={() => { void u.install(); }}>
          <span className="lbl">{ready ? "重新启动并更新" : "下载并更新"}</span>
        </button>
      </div>
    </div>
  );
}

/** 设置 → 关于：软件更新一行 */
export function UpdateRow() {
  const s = useUpdateState();
  const u = updater();
  if (!u.supported) return <div className="prow"><div className="pl">软件更新<small>浏览器预览里不检查更新，桌面版会自动检查</small></div></div>;
  const has = s.phase === "available" || s.phase === "downloading" || s.phase === "ready" || s.phase === "installing";
  const ready = s.phase === "ready" || s.phase === "installing";
  const loading = s.phase === "checking" || s.phase === "installing" || (s.phase === "downloading" && s.manual);
  const line = s.error ? s.error
    : s.phase === "checking" ? "正在检查…"
    : s.phase === "latest" ? `已是最新版本（上次检查 ${clock(s.checkedAt)}）`
    : s.phase === "downloading" ? `正在下载 ${s.version}${pct(s.progress)}`
    : s.phase === "installing" ? `正在安装 ${s.version}…`
    : has ? `HolyMark ${s.version} ${ready ? "已经下载好" : "可以更新"}`
    : s.checkedAt ? `上次检查 ${clock(s.checkedAt)}` : "还没有检查过";
  return (
    <div className="prow upd-row">
      <div className="pl">软件更新<small className={"num" + (s.error ? " err" : "")} aria-live="polite">{line}</small></div>
      <div className="pc">{has
        ? <button className={"btn acc" + (loading ? " loading" : "")} disabled={loading} onClick={() => { void u.install(); }}><span className="lbl">{ready ? "重新启动并更新" : "下载并更新"}</span></button>
        : <button className={"btn" + (loading ? " loading" : "")} disabled={loading} onClick={() => { void u.check(true, true, false); }}><span className="lbl">检查更新</span></button>}</div>
    </div>
  );
}

function clock(t?: number) {
  if (!t) return "";
  const d = new Date(t), n = new Date();
  const hm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return d.toDateString() === n.toDateString() ? `今天 ${hm}` : `${d.getMonth() + 1} 月 ${d.getDate()} 日 ${hm}`;
}
