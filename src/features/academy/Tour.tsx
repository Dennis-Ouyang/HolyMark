/**
 * 四步导览：遮罩挖空要讲的区域（工作区、正文、右栏、搜索与命令），说明卡片放在旁边。
 * 只有「下一步 / 开始写作」一个主按钮；Esc 等于跳过。进行中挡住首次使用提示。
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { TOUR, TOUR_BUTTONS, type TourTarget } from "./content";
import { Inline, plain } from "./Inline";
import { blockTips, place } from "./tips";

type R = { left: number; top: number; right: number; bottom: number };

/** 导览目标在页面上的区域；看不见（被收起、窄窗口）时返回 null */
export function tourRect(t: TourTarget): R | null {
  const pick = (sel: string) => {
    const el = document.querySelector<HTMLElement>(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return r.width > 40 && r.height > 40 && r.right > 0 && r.left < innerWidth ? r : null;
  };
  if (t === "side") return pick(".app .side");
  if (t === "editor") return pick(".app .main");
  if (t === "panel") return pick(".app .panel");
  const header = document.querySelector(".app .titlebar");
  const sb = header?.querySelector(".searchbtn");
  if (!header || !sb) return null;
  const a = sb.getBoundingClientRect();
  const btns = [...header.querySelectorAll(".ib")].filter((b) => !b.closest(".winctl") && b.getBoundingClientRect().left > a.left);
  const last = btns.length ? btns[btns.length - 1].getBoundingClientRect() : a;
  const pad = 4;
  return { left: a.left - pad, top: a.top - pad, right: last.right + pad, bottom: a.bottom + pad };
}

export function Tour({ prepare, onDone }: { prepare: (t: TourTarget) => void; onDone: (skipped: boolean) => void }) {
  const [i, setI] = useState(0);
  const step = TOUR[i];
  const [hole, setHole] = useState<R | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number; origin: string } | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const primary = useRef<HTMLButtonElement>(null);

  useEffect(() => blockTips(), []);
  useEffect(() => { prepare(step.target); }, [step.target]); // eslint-disable-line react-hooks/exhaustive-deps

  // 跟着窗口和侧栏变化重新量
  useLayoutEffect(() => {
    let raf = 0;
    const tick = () => {
      const r = tourRect(step.target);
      setHole((o) => (same(o, r) ? o : r));
      const el = card.current;
      if (el) {
        const vw = innerWidth, vh = innerHeight;
        const p = r ? place(r, el.offsetWidth, el.offsetHeight, vw, vh, step.target === "panel" ? ["left", "below"] : step.target === "search" ? ["below", "left"] : ["right", "left", "below"])
          : { x: (vw - el.offsetWidth) / 2, y: (vh - el.offsetHeight) / 2, origin: "50% 50%" };
        const x = Math.round(p.x), y = Math.round(p.y);
        setPos((o) => (o && o.x === x && o.y === y && o.origin === p.origin ? o : { x, y, origin: p.origin }));
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [step.target]);

  // 换一步：新卡片先藏着，量好位置再从挖空区域那一侧长出来
  useLayoutEffect(() => { setPos(null); }, [i]);
  useEffect(() => { primary.current?.focus({ preventScroll: true }); }, [i]);
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onDone(true); } };
    addEventListener("keydown", f, true);
    return () => removeEventListener("keydown", f, true);
  }, [onDone]);

  const last = i === TOUR.length - 1;
  return (
    <div className="hm-tour">
      {hole ? <div className="hole" style={{ left: Math.round(hole.left), top: Math.round(hole.top), width: Math.round(hole.right - hole.left), height: Math.round(hole.bottom - hole.top) }} aria-hidden="true" />
        : <div className="veil" aria-hidden="true" />}
      <div ref={card} key={i} className="hm-float hm-coach" role="dialog" aria-modal="true" aria-label={plain(step.aria)}
        style={{ left: pos?.x ?? -9999, top: pos?.y ?? -9999, transformOrigin: pos?.origin, visibility: pos ? undefined : "hidden" }}>
        <div className="hd"><h3>{step.title}</h3><span className="co-cnt">{i + 1} / {TOUR.length}</span></div>
        <p className="bd"><Inline text={step.body} /></p>
        <p className="nt"><Inline text={step.note} /></p>
        <div className="co-ft">
          {i === 0 && <button className="skip" onClick={() => onDone(true)}>{TOUR_BUTTONS.skip}</button>}
          <span style={{ flex: 1 }} />
          {i > 0 && <button className="btn" onClick={() => setI(i - 1)}>{TOUR_BUTTONS.prev}</button>}
          <button ref={primary} className="btn acc" onClick={() => (last ? onDone(false) : setI(i + 1))}>{last ? TOUR_BUTTONS.done : TOUR_BUTTONS.next}</button>
        </div>
      </div>
    </div>
  );
}

function same(a: R | null, b: R | null) {
  if (!a || !b) return a === b;
  return Math.round(a.left) === Math.round(b.left) && Math.round(a.top) === Math.round(b.top) && Math.round(a.right) === Math.round(b.right) && Math.round(a.bottom) === Math.round(b.bottom);
}
