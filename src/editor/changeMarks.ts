/**
 * 改动痕迹：正文左侧一条 2px 的细线，标出「基准」（上次存档，或这次打开时）以来新写、改过的段落。
 * - 基准由界面用 setChangeBase 送进来；关掉功能时送 null。
 * - 打字时线条跟着文字走（RangeSet 映射），停手 300ms 后重新比较一次。
 * - 线条画在编辑器自己的图层里，可以悬停看说明；基准是存过的版本时，点一下打开和那个版本的对比。
 */
import { RangeSet, RangeValue, StateEffect, StateField, type EditorState, type Extension } from "@codemirror/state";
import { EditorView, layer, ViewPlugin, type LayerMarker, type ViewUpdate } from "@codemirror/view";
import { changedSince, runs } from "../lib/changes";

export interface ChangeBase {
  text: string;
  /** 悬停说明里的「上次存档（12月9日 14:20）以来」 */
  label: string;
  /** 能点开对比时给 */
  open?: () => void;
}

class Mark extends RangeValue {}
const MARK = new Mark();

export const setChangeBase = StateEffect.define<ChangeBase | null>();
const setMarks = StateEffect.define<RangeSet<Mark>>();

const field = StateField.define<{ base: ChangeBase | null; marks: RangeSet<Mark> }>({
  create: () => ({ base: null, marks: RangeSet.empty }),
  update(v, tr) {
    let { base, marks } = v;
    // 整篇被换掉（外部改写后重新载入、整篇恢复）：旧的线条没有意义了，等重新比较
    if (tr.docChanged) marks = tr.changes.touchesRange(0, tr.startState.doc.length) === "cover" ? RangeSet.empty : marks.map(tr.changes);
    for (const e of tr.effects) {
      if (e.is(setChangeBase)) { base = e.value; if (!base) marks = RangeSet.empty; }
      else if (e.is(setMarks)) marks = e.value;
    }
    return base === v.base && marks === v.marks ? v : { base, marks };
  },
});

/** 改过的行的开头位置（滚动条标记也用） */
export function changedStarts(state: EditorState): number[] {
  const out: number[] = [];
  const f = state.field(field, false);
  f?.marks.between(0, state.doc.length, (from) => { out.push(from); });
  return out;
}

function compute(state: EditorState, base: ChangeBase | null): RangeSet<Mark> {
  if (!base) return RangeSet.empty;
  const lines = changedSince(base.text, state.doc.toString());
  return RangeSet.of(lines.filter((n) => n <= state.doc.lines).map((n) => MARK.range(state.doc.line(n).from)));
}

const recompute = ViewPlugin.fromClass(class {
  timer = 0;
  constructor(readonly view: EditorView) {}
  update(u: ViewUpdate) {
    const reset = u.transactions.some((t) => t.effects.some((e) => e.is(setChangeBase)));
    if (!reset && !u.docChanged) return;
    window.clearTimeout(this.timer);
    // 换了基准马上算；打字时等停手
    this.timer = window.setTimeout(() => {
      const f = this.view.state.field(field);
      this.view.dispatch({ effects: setMarks.of(compute(this.view.state, f.base)) });
    }, reset ? 0 : 300);
  }
  destroy() { window.clearTimeout(this.timer); }
});

class Bar implements LayerMarker {
  constructor(readonly left: number, readonly top: number, readonly height: number, readonly tip: string, readonly open?: () => void) {}
  eq(o: Bar) { return o.left === this.left && o.top === this.top && o.height === this.height && o.tip === this.tip && o.open === this.open; }
  draw() {
    const el = document.createElement("div");
    el.className = "hm-chg tip" + (this.open ? " can" : "");
    el.title = this.tip;
    el.setAttribute("aria-hidden", "true");
    el.style.cssText = `left:${this.left}px;top:${this.top}px;height:${this.height}px`;
    if (this.open) {
      const open = this.open;
      el.addEventListener("mousedown", (e) => { e.preventDefault(); e.stopPropagation(); });
      el.addEventListener("click", (e) => { e.preventDefault(); open(); });
    }
    return el;
  }
  /** 位置、高度变了只改样式，不重建元素（打字时线条跟着长，不会一闪一闪地重新淡入） */
  update(el: HTMLElement, prev: Bar) {
    if (prev.open !== this.open) return false;
    el.style.cssText = `left:${this.left}px;top:${this.top}px;height:${this.height}px`;
    el.title = this.tip;
    return true;
  }
}

const bars = layer({
  above: true,
  class: "hm-chg-layer",
  update: (u) => u.docChanged || u.viewportChanged || u.geometryChanged || u.startState.field(field) !== u.state.field(field),
  markers(view) {
    const f = view.state.field(field);
    if (!f.base || f.marks.size === 0) return [];
    const sr = view.scrollDOM.getBoundingClientRect();
    const baseLeft = sr.left - view.scrollDOM.scrollLeft, baseTop = sr.top - view.scrollDOM.scrollTop;
    const cs = getComputedStyle(view.contentDOM);
    // 竖线在文字左边 12px（块把手在更左边，互不打架）；整数像素，Windows 上不发虚
    const left = Math.round(view.contentDOM.getBoundingClientRect().left + parseFloat(cs.paddingLeft || "0") - baseLeft - 12);
    const { from: vFrom, to: vTo } = view.viewport;
    const lines: number[] = [];
    f.marks.between(vFrom, vTo, (from) => { lines.push(view.state.doc.lineAt(from).number); });
    const tip = `${f.base.label}以来改过${f.base.open ? "，点一下和那个版本对比" : ""}`;
    return runs(lines).map(([a, b]) => {
      const top = view.lineBlockAt(view.state.doc.line(a).from).top + view.documentTop - baseTop;
      const bot = view.lineBlockAt(view.state.doc.line(b).from).bottom + view.documentTop - baseTop;
      // 上下各收 3px：段与段之间留出空隙，看得出是两段
      return new Bar(left, Math.round(top + 3), Math.max(4, Math.round(bot - top - 6)), tip, f.base!.open);
    });
  },
});

export const changeMarks: Extension = [field, recompute, bars];
