/**
 * 首次使用提示：同一时间只显示一张，贴着触发它的按钮或浮层（不画箭头，transform-origin 放在触发点一侧），不抢正文焦点。
 * 功能里只需调用 requestTip(id, anchor)；该不该出现（开关、看过没有、对应课程读过没有、导览进行中）在这里统一判断。
 */
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "../../components/Icons";
import { Presence } from "../../components/Presence";
import { EXTRA_TIPS, TIPS, TIP_BUTTONS, type TipId } from "./content";
import { Inline } from "./Inline";
import { academy } from "./progress";

export type Side = "below" | "above" | "right" | "left";
/** 提示贴在哪个元素旁边：给元素、选择器，或每次重新取的函数（元素不在了提示就收起，下次再出现） */
export type Anchor = Element | string | (() => Element | DOMRect | null);

interface Shown { id: TipId; anchor: Anchor; prefer: Side[]; avoid: Anchor[]; key: number }

let shown: Shown | null = null;
let blocked = 0;
let seq = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((f) => f());

/** 四步导览、学院打开时挡住提示（可以叠加，各自解除） */
export function blockTips(): () => void {
  blocked++;
  if (shown) { shown = null; emit(); }
  let done = false;
  return () => { if (!done) { done = true; blocked--; } };
}

/**
 * 请求显示一条提示；不该出现时什么也不做。返回是否显示了。
 * anchor 是提示讲的那个东西（面板、浮层、按钮）：提示放在它旁边，不压住它；avoid 是另外也不能压住的区域（光标所在行总是算上）
 */
export function requestTip(id: TipId, anchor: Anchor, prefer: Side[] = ["below", "right", "left", "above"], avoid: Anchor[] = []): boolean {
  if (blocked > 0 || shown || !academy.tipWanted(id)) return false;
  shown = { id, anchor, prefer, avoid, key: ++seq };
  emit();
  return true;
}

function close(seen: boolean) {
  if (!shown) return;
  if (seen) academy.markSeen(shown.id);
  shown = null;
  emit();
}

const sub = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
const get = () => shown;

function resolve(a: Anchor): Element | DOMRect | null {
  if (typeof a === "string") return document.querySelector(a);
  if (typeof a === "function") return a();
  return a;
}
const rectOf = (x: Element | DOMRect) => (x instanceof Element ? x.getBoundingClientRect() : x);
const alive = (x: Element | DOMRect | null) => !!x && (!(x instanceof Element) || (x.isConnected && x.getClientRects().length > 0));
/** 讲解对象至少有一部分在窗口里（滚出去了提示就先收起） */
const visible = (r: DOMRect | Rect) => r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;

export type Rect = { left: number; top: number; right: number; bottom: number };
const hits = (a: Rect, b: Rect) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;

/**
 * 找位置：提示贴在讲解对象 a 的旁边，不压住 a，也不压住 avoid 里的区域（光标所在行等）。
 * 按 prefer 的顺序、再按其余方向试，每个方向试三种对齐；都放不下就放在空间最大的那一侧（仍在 a 外面）。
 */
export function place(a: Rect, w: number, h: number, vw: number, vh: number, prefer: Side[], avoid: Rect[] = []): { x: number; y: number; origin: string; side: Side; fits: boolean } {
  const m = 8, gap = 8;
  const clampX = (x: number) => Math.max(m, Math.min(vw - w - m, x));
  const clampY = (y: number) => Math.max(m, Math.min(vh - h - m, y));
  const order = [...prefer, ...(["right", "left", "below", "above"] as Side[]).filter((x) => !prefer.includes(x))];
  const at = (side: Side, k: number) => {
    if (side === "below" || side === "above") {
      const x = [a.left, a.right - w, (a.left + a.right - w) / 2][k];
      const y = side === "below" ? a.bottom + gap : a.top - gap - h;
      return { x, y, origin: `${k === 1 ? "right" : k === 2 ? "center" : "left"} ${side === "below" ? "top" : "bottom"}` };
    }
    const y = [a.top, a.bottom - h, (a.top + a.bottom - h) / 2][k];
    const x = side === "right" ? a.right + gap : a.left - gap - w;
    return { x, y, origin: `${side === "right" ? "left" : "right"} ${k === 1 ? "bottom" : k === 2 ? "center" : "top"}` };
  };
  for (const side of order) for (let k = 0; k < 3; k++) {
    const c = at(side, k);
    const r = { left: c.x, top: c.y, right: c.x + w, bottom: c.y + h };
    if (r.left < m || r.top < m || r.right > vw - m || r.bottom > vh - m) continue;
    if (hits(r, a) || avoid.some((v) => hits(r, v))) continue;
    return { ...c, side, fits: true };
  }
  // 哪儿都放不下：fits 为 false（调用方先换成一行的精简版，还放不下就不显示）；位置给空间最大的一侧，贴着窗口边缘
  const room: [Side, number][] = [["right", vw - a.right], ["left", a.left], ["below", vh - a.bottom], ["above", a.top]];
  const side = room.sort((x, y) => y[1] - x[1])[0][0];
  const c = at(side, 0);
  return { x: clampX(c.x), y: clampY(c.y), origin: c.origin, side, fits: false };
}

/** 光标所在的那一行（正文栏的宽度），提示不压住它 */
export function caretLine(): Rect | null {
  const cur = document.querySelector(".app .cm-cursorLayer .cm-cursor"), content = document.querySelector(".app .cm-content");
  if (!cur || !content) return null;
  const c = cur.getBoundingClientRect(), t = content.getBoundingClientRect();
  if (!c.height) return null;
  return { left: t.left, right: t.right, top: c.top - 4, bottom: c.bottom + 4 };
}

/** 挂在 App 最外层：显示当前那一条提示，「查看教程」交给 onLesson 打开对应课程 */
export function TipLayer({ onLesson }: { onLesson: (n: number) => void }) {
  const s = useSyncExternalStore(sub, get, get);
  return <Presence ms={110}>{s && <TipCard key={s.key} s={s} onLesson={onLesson} />}</Presence>;
}

function TipCard({ s, onLesson }: { s: Shown; onLesson: (n: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number; origin: string; side: string } | null>(null);
  /** 完整的卡片在讲解对象外面放不下（比如 1440 宽窗口里的 ⌘K、导出窗口）：换成一行的精简版，不压住它讲的面板 */
  const [compact, setCompact] = useState(false);
  const compactRef = useRef(false);
  compactRef.current = compact;
  const feature = TIPS.find((t) => t.id === s.id);
  const extra = EXTRA_TIPS.find((t) => t.id === s.id);
  const lesson = feature?.lesson ?? extra?.lesson ?? 1;

  // 跟着触发点走（窗口缩放、面板滚动）；触发点不在了就收起，不算看过
  useLayoutEffect(() => {
    let raf = 0;
    const tick = () => {
      const a = resolve(s.anchor), el = ref.current;
      if (!alive(a) || !visible(rectOf(a!))) { if (get() === s) close(false); return; }
      // 上面又盖了一层对话框（设置、导出……），讲的东西被挡在后面：先收起，不算看过
      const top = [...document.querySelectorAll(".scrim")].filter((x) => !x.closest(".leaving")).pop();
      if (top && a instanceof Element && !top.contains(a)) { if (get() === s) close(false); return; }
      if (el) {
        const r = rectOf(a!);
        const cl = caretLine();
        const avoid: Rect[] = [...(cl ? [cl] : []), ...s.avoid.map(resolve).filter((x): x is Element | DOMRect => alive(x)).map(rectOf)];
        const p = place(r, el.offsetWidth, el.offsetHeight, innerWidth, innerHeight, s.prefer, avoid);
        if (!p.fits) {
          // 精简版也放不下：这次不显示，不算看过（窗口大一点时再出现）
          if (compactRef.current || extra) { if (get() === s) close(false); return; }
          setCompact(true); setPos(null);
          raf = requestAnimationFrame(tick);
          return;
        }
        const x = Math.round(p.x), y = Math.round(p.y);
        setPos((o) => (o && o.x === x && o.y === y && o.origin === p.origin ? o : { x, y, origin: p.origin, side: p.side }));
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [s]);

  // 按下时不让焦点离开正文（提示不抢焦点）
  const keep = (e: React.MouseEvent) => { if (!(e.target as HTMLElement).closest("button")) e.preventDefault(); };
  const style = { left: pos?.x ?? -9999, top: pos?.y ?? -9999, transformOrigin: pos?.origin, visibility: pos ? undefined : "hidden" } as React.CSSProperties;
  const toLesson = () => { close(true); onLesson(lesson); };

  if (feature && compact) return (
    <div ref={ref} className="hm-float hm-ftip one" data-side={pos?.side} style={style} role="status" onMouseDown={keep}>
      <span className="one-t"><b>{feature.title}</b>：{feature.points.map((p) => p.t).join("、")}</span>
      <button className="lnk" onMouseDown={(e) => e.preventDefault()} onClick={toLesson}>{TIP_BUTTONS.lesson}</button>
      <button className="ib x" aria-label={TIP_BUTTONS.close} onMouseDown={(e) => e.preventDefault()} onClick={() => close(true)}><Icon name="close" size={12} /></button>
    </div>
  );
  if (extra) return (
    <div ref={ref} className="hm-float hm-ftip one" data-side={pos?.side} style={style} role="status" onMouseDown={keep}>
      <span className="one-t"><Inline text={extra.text} /></span>
      <button className="lnk" onMouseDown={(e) => e.preventDefault()} onClick={toLesson}>{TIP_BUTTONS.lesson}</button>
      <button className="ib x" aria-label={TIP_BUTTONS.close} onMouseDown={(e) => e.preventDefault()} onClick={() => close(true)}><Icon name="close" size={12} /></button>
    </div>
  );
  if (!feature) return null;
  return (
    <div ref={ref} className="hm-float hm-ftip" data-side={pos?.side} style={style} role="dialog" aria-label={feature.title + "使用提示"} onMouseDown={keep}>
      <div className="hd">
        <h3>{feature.title}</h3>
        <button className="ib x" aria-label={TIP_BUTTONS.close} onMouseDown={(e) => e.preventDefault()} onClick={() => close(true)}><Icon name="close" size={14} /></button>
      </div>
      {feature.points.map((p) => <div key={p.t} className="pt"><b>{p.t}</b><p><Inline text={p.d} /></p></div>)}
      <div className="tp-ft">
        <button className="lnk" onMouseDown={(e) => e.preventDefault()} onClick={toLesson}>{TIP_BUTTONS.lesson}</button>
        <span style={{ flex: 1 }} />
        <button className="btn" onMouseDown={(e) => e.preventDefault()} onClick={() => close(true)}>{TIP_BUTTONS.ok}</button>
      </div>
    </div>
  );
}

/** 关闭提示开关、重置后，正在显示的那条随之收起 */
export function useTipsReset() {
  useEffect(() => academy.subscribe(() => { if (shown && !academy.get().tipsOn) close(false); }), []);
}
