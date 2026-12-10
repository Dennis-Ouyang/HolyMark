/**
 * 块把手：鼠标停在某一块（目前是列表项）上时，左侧出现一个小把手。
 * - 点一下弹出小菜单（和应用的菜单同一套外观：.menu / .menu-item）；
 * - 按住拖动：上下换位置，左右改层级（由提供者决定能放在哪、放下后怎么改）。
 *
 * 做成通用的：每种块写一个 HandleProvider（给出把手对齐的位置、菜单、拖放规则），用 blockHandle([…]) 登记。
 * 所有提供者共用同一个把手（同一个插件，按登记顺序问，第一个认领的算），所以列表和其他块（N8）不会同时冒出两个把手。
 * 把手只在悬停时出现。
 */
import { Facet, type Extension } from "@codemirror/state";
import { EditorView, ViewPlugin, type ViewUpdate } from "@codemirror/view";
import { iconSvg } from "../lib/icons";
import { openDomMenu, type DomMenuItem } from "./domMenu";
import { isReading } from "./readingMode";

export type HandleMenuItem = DomMenuItem;

export interface DropSlot {
  /** 放在这个文档位置之前（行首；放到最后时是块的末尾） */
  before: number;
  /** 这个插入点在屏幕上的纵坐标（视口坐标） */
  y: number;
  /** 原地左右调整层级（不上下移动） */
  inPlace?: boolean;
}

export interface HandleDrag {
  /** 能放下的位置 */
  slots(): DropSlot[];
  /** 原地左右拖动改层级时的固定落点（列表项用：左右拖时不上下滑动） */
  horizontal?: () => DropSlot | null;
  /** 拖到某个插入点、水平挪了 dx 像素时：指示线从哪里开始（视口横坐标），以及对应的层级 */
  place(slot: DropSlot, dx: number): { x: number; depth: number };
  drop(slot: DropSlot, depth: number): void;
}

export interface HandleTarget {
  /** 用来比较是不是同一个目标（比如列表项的行首位置） */
  key: number;
  /** 把手放在这个文档位置的左边，和这一行的第一行文字垂直居中 */
  anchor: number;
  menu(): HandleMenuItem[];
  drag?: HandleDrag;
  /** 菜单的名字（无障碍） */
  label: string;
  /** 把手离 anchor（或 outer 时离正文栏左边）多远（像素，默认 6）；留出折叠小三角的位置 */
  gap?: number;
  /** 对齐到正文栏最左侧的统一列（顶层块用，避免和标题折叠号、引用左边框打架） */
  outer?: boolean;
  /** 把手与整个块垂直居中（用于文件横条这类单行高度略高、顶对齐显得偏上的块） */
  center?: boolean;
}

export interface HandleProvider {
  /** 文档位置 pos 处有没有可以挂把手的块 */
  at(view: EditorView, pos: number): HandleTarget | null;
}

const HANDLE_W = 18;

/** 拖动时离滚动区上下边缘多近开始自动滚动，以及最快每帧滚多少 */
const EDGE = 48, MAX_SPEED = 16;

/** 正文所在的滚动区：往上找第一个能纵向滚动的祖先，找不到就是整页 */
export function scrollParentOf(el: HTMLElement): HTMLElement {
  for (let n: HTMLElement | null = el; n; n = n.parentElement) {
    const oy = getComputedStyle(n).overflowY;
    if ((oy === "auto" || oy === "scroll" || oy === "overlay") && n.scrollHeight > n.clientHeight) return n;
  }
  return (document.scrollingElement as HTMLElement) ?? document.documentElement;
}

/** 滚动区在窗口里露出来的那一段（上下边） */
function visibleRect(sc: HTMLElement): { top: number; bottom: number } {
  if (sc === document.scrollingElement || sc === document.documentElement) return { top: 0, bottom: innerHeight };
  const r = sc.getBoundingClientRect();
  return { top: Math.max(r.top, 0), bottom: Math.min(r.bottom, innerHeight) };
}

/** 指针离上下边缘越近滚得越快；拖出滚动区（甚至窗口）以外按最快速度滚。返回每帧的位移（负数往上） */
export function edgeSpeed(y: number, r: { top: number; bottom: number }): number {
  if (y < r.top + EDGE) return -Math.min(MAX_SPEED, Math.ceil(((r.top + EDGE - y) / EDGE) * MAX_SPEED));
  if (y > r.bottom - EDGE) return Math.min(MAX_SPEED, Math.ceil(((y - (r.bottom - EDGE)) / EDGE) * MAX_SPEED));
  return 0;
}

class HandleView {
  el: HTMLButtonElement;
  line: HTMLDivElement;
  cur: HandleTarget | null = null;
  menu: { close: () => void } | null = null;
  dragging = false;
  raf = 0;
  constructor(readonly view: EditorView) {
    this.el = document.createElement("button");
    this.el.type = "button";
    this.el.className = "hm-handle";
    this.el.innerHTML = iconSvg("grip", 14);
    this.el.tabIndex = -1;
    this.line = document.createElement("div");
    this.line.className = "hm-dropline";
    document.body.append(this.el, this.line);
    this.el.addEventListener("mousedown", this.down);
    document.addEventListener("mousemove", this.move, { passive: true });
    window.addEventListener("scroll", this.hide, true);
    // 用键盘打开阅读模式、学院、对话框时鼠标没动，把手会留在原处盖在新界面上；一按键就先收起，鼠标再动时重新判断
    document.addEventListener("keydown", this.hideKey, true);
  }

  destroy() {
    this.el.remove(); this.line.remove(); this.closeMenu();
    document.removeEventListener("mousemove", this.move);
    window.removeEventListener("scroll", this.hide, true);
    document.removeEventListener("keydown", this.hideKey, true);
  }

  update(u: ViewUpdate) { if (u.docChanged || u.geometryChanged || isReading(u.state)) this.hide(); }

  hideKey = (e: KeyboardEvent) => { if (e.target !== this.el) this.hide(); };

  hide = () => { if (this.dragging || this.menu) return; this.el.classList.remove("on"); this.cur = null; };

  /** 鼠标在正文（以及左边留给把手的那一条）上移动：找到下面的块，把手挪过去 */
  move = (e: MouseEvent) => {
    if (this.dragging || this.menu || e.buttons) return;
    cancelAnimationFrame(this.raf);
    const x = e.clientX, y = e.clientY;
    this.raf = requestAnimationFrame(() => {
      const r = this.view.contentDOM.getBoundingClientRect();
      if (e.target === this.el || this.el.contains(e.target as Node)) return;
      if (y < r.top || y > r.bottom || x > r.right || x < r.left - 72) { this.hide(); return; }
      // 正文上面盖着别的东西（对比页、浮层、对话框）时不出现：鼠标下最上面的元素得在正文所在的滚动区里
      if (isReading(this.view.state)) { this.hide(); return; } // 阅读模式（包括并排参考）里不出现
      const top = document.elementFromPoint(x, y);
      // 正文的滚动区（.scroller）连着左边放把手的留白；别处嵌的编辑器（学院练习）用 .hm-handle-area 标出同样的范围，
      // 否则指针一离开文字往把手那边走，就被当成出了正文，把手消失
      const area = this.view.scrollDOM.closest(".scroller, .hm-handle-area") ?? this.view.scrollDOM;
      if (!top || !area.contains(top)) { this.hide(); return; }
      const pos = this.view.posAtCoords({ x: Math.max(x, r.left + 1), y }, false);
      let t: HandleTarget | null = null;
      for (const p of this.view.state.facet(handleProviders)) if ((t = p.at(this.view, pos))) break;
      if (!t) { this.hide(); return; }
      this.cur = t;
      const c = this.view.coordsAtPos(t.anchor, 1);
      if (!c) { this.hide(); return; }
      const lh = c.bottom - c.top;
      const baseLeft = t.outer ? r.left : c.left;
      this.el.style.left = Math.round(baseLeft - HANDLE_W - (t.gap ?? 6)) + "px";
      this.el.style.top = Math.round(t.center || lh <= 48 ? c.top + (lh - 22) / 2 : c.top + 8) + "px";
      this.el.setAttribute("aria-label", t.label);
      this.el.classList.add("on");
    });
  };

  /** 按下：没拖动就是点击（弹菜单），拖动超过 6px 进入拖放 */
  down = (e: MouseEvent) => {
    if (e.button !== 0 || !this.cur) return;
    e.preventDefault();
    const t = this.cur, x0 = e.clientX, y0 = e.clientY;
    const top0 = parseFloat(this.el.style.top) || y0 - 11;
    let slots: DropSlot[] | null = null, homeSlot: DropSlot | null = null, slot: DropSlot | null = null, depth = 0;
    let axis: "x" | "y" | null = null;
    // 拖到滚动区上下边缘时自动滚动，才能把块放到屏幕外面的位置
    const sc = scrollParentOf(this.view.scrollDOM);
    let last: MouseEvent | null = null, auto = 0;
    const place = (ev: MouseEvent) => {
      if (!t.drag) return;
      const dx = ev.clientX - x0;
      if (axis === "x" && homeSlot) {
        slot = homeSlot;
      } else {
        slot = slots!.reduce((b, s) => (Math.abs(s.y - ev.clientY) < Math.abs(b.y - ev.clientY) ? s : b), slots![0]);
      }
      const p = t.drag.place(slot, dx);
      depth = p.depth;
      const r = this.view.contentDOM.getBoundingClientRect();
      this.line.style.left = Math.round(p.x) + "px";
      this.line.style.width = Math.max(40, Math.round(r.right - p.x)) + "px";
      this.line.style.top = Math.round(slot.y - 1) + "px";
      this.line.classList.add("on");
      if (axis === "x") {
        // 左右拖改层级时垂直固定在当前行，不上下滑动
        this.el.style.top = Math.round(top0) + "px";
        this.el.style.left = Math.round(p.x - HANDLE_W - (t.gap ?? 6)) + "px";
      } else {
        this.el.style.top = Math.round(Math.min(Math.max(ev.clientY, 0), innerHeight) - 11) + "px";
      }
    };
    const scrollTick = () => {
      auto = 0;
      if (!this.dragging || !last || axis !== "y" || !t.drag) return;
      const v = edgeSpeed(last.clientY, visibleRect(sc));
      if (v) {
        const before = sc.scrollTop;
        sc.scrollTop = before + v;
        // 滚过以后落点在屏幕上的位置都变了：重新取一遍（滚出来的块也有了落点）
        if (sc.scrollTop !== before) { slots = t.drag.slots(); place(last); }
      }
      auto = requestAnimationFrame(scrollTick);
    };
    const mv = (ev: MouseEvent) => {
      if (!t.drag) return;
      const dx = ev.clientX - x0, dy = ev.clientY - y0;
      if (!this.dragging && Math.hypot(dx, dy) < 6) return;
      if (!this.dragging) {
        this.dragging = true;
        slots = t.drag.slots();
        homeSlot = t.drag.horizontal?.() ?? null;
        axis = homeSlot && Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
        document.body.classList.add("hm-dragging");
        this.el.classList.add("drag");
      }
      last = ev;
      place(ev);
      if (!auto) auto = requestAnimationFrame(scrollTick);
    };
    const up = () => {
      removeEventListener("mousemove", mv);
      removeEventListener("mouseup", up);
      cancelAnimationFrame(auto); auto = 0;
      if (this.dragging) {
        this.dragging = false;
        document.body.classList.remove("hm-dragging");
        this.el.classList.remove("drag", "on");
        this.line.classList.remove("on");
        if (slot) t.drag!.drop(slot, depth);
        this.view.focus();
      } else this.openMenu(t);
    };
    addEventListener("mousemove", mv);
    addEventListener("mouseup", up);
  };

  openMenu(t: HandleTarget) {
    this.closeMenu();
    this.el.classList.add("open");
    const close = openDomMenu(this.el, t.menu(), {
      label: t.label,
      onClose: () => { this.menu = null; this.el.classList.remove("open", "on"); this.view.focus(); },
    });
    this.menu = { close };
  }
  closeMenu() { this.menu?.close(); }
}

/** 登记过的把手提供者（按登记顺序） */
export const handleProviders = Facet.define<HandleProvider>();
const handlePlugin = ViewPlugin.define((view) => new HandleView(view));

export function blockHandle(providers: HandleProvider[]): Extension {
  return [providers.map((p) => handleProviders.of(p)), handlePlugin];
}
