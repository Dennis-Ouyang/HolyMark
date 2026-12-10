/**
 * 滚动条标记：在正文滚动条旁边标出章节（一、二级标题）、批注和改动过的段落在全文里的位置。
 * 只是看的，不挡滚动条（pointer-events: none）；长稿里一眼看出批注、改动集中在哪几段。
 */
import { useEffect, useState } from "react";
import type { EditorView } from "@codemirror/view";
import type { Heading, Note } from "../lib/markdown";
import { changedStarts } from "../editor/changeMarks";

type Kind = "h" | "n" | "c";
interface Mark { kind: Kind; t: number }

export function ScrollMarks({ view, scroller, headings, notes, tick }: {
  view: () => EditorView | null;
  scroller: React.RefObject<HTMLDivElement | null>;
  headings: Heading[];
  notes: Note[];
  /** 变了就重新量一次（正文、版本基准） */
  tick: unknown;
}) {
  const [box, setBox] = useState<{ top: number; height: number; marks: Mark[] } | null>(null);

  useEffect(() => {
    const sc = scroller.current;
    if (!sc) return;
    let t = 0;
    const measure = () => {
      const v = view();
      if (!v || sc.scrollHeight <= sc.clientHeight + 4) { setBox(null); return; }
      const H = sc.scrollHeight, top0 = sc.getBoundingClientRect().top - sc.scrollTop, len = v.state.doc.length;
      const at = (pos: number) => (v.lineBlockAt(Math.min(pos, len)).top + v.documentTop - top0) / H;
      const marks: Mark[] = [];
      for (const h of headings) if (h.level <= 2 && h.pos <= len) marks.push({ kind: "h", t: at(h.pos) });
      for (const s of changedStarts(v.state)) marks.push({ kind: "c", t: at(s) });
      for (const n of notes) if (n.at <= len) marks.push({ kind: "n", t: at(n.at) });
      // 挤在同一个像素里的只画一个
      const seen = new Set<string>();
      const out = marks.filter((m) => { const k = m.kind + Math.round(m.t * sc.clientHeight); if (seen.has(k)) return false; seen.add(k); return true; });
      setBox({ top: sc.offsetTop, height: sc.clientHeight, marks: out });
    };
    // 改动痕迹停手 300ms 后才重算，这里再晚一点量
    const later = () => { window.clearTimeout(t); t = window.setTimeout(measure, 400); };
    later();
    const ro = new ResizeObserver(later);
    ro.observe(sc);
    if (sc.firstElementChild) ro.observe(sc.firstElementChild);
    return () => { window.clearTimeout(t); ro.disconnect(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [headings, notes, tick]);

  if (!box || !box.marks.length) return null;
  return (
    <div className="smarks" style={{ top: box.top, height: box.height }} aria-hidden="true">
      {box.marks.map((m, i) => <i key={i} className={"sm-" + m.kind} style={{ top: `${(m.t * 100).toFixed(3)}%` }} />)}
    </div>
  );
}
