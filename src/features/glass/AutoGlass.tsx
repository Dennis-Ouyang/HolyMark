/**
 * 液态玻璃套件的「自动挂玻璃」：主题的 kit 是 glass 时，按选择器找出界面里的控件和浮层，
 * 往每一个里面挂一层 GlassLayer（Liquid Glass UI 的玻璃层，WebGL 画），元素自己就成了玻璃的宿主。
 *
 * 为什么不逐个改组件：按钮、菜单、浮窗散在几十个文件里，编辑器里的格式栏、斜杠菜单、补全还是原生 DOM 拼的，
 * 逐个改既改不全，也会让两套外观的代码缠在一起。玻璃层只认「它的父元素是宿主」（canvas.parentElement），
 * 挂在第几个子元素都一样（z-index -1，压在宿主的内容下面），所以从外面挂进去就行。
 *
 * - 一个元素只挂一层：按 RULES 的顺序取第一条匹配的；
 * - 宿主带 data-glass-host（组件库的样式按它定位、在玻璃画好以后去掉宿主自己的底色和描边）；
 * - 不直接 portal 进宿主：React 19 不许往「React 自己写了文字」的元素里开 portal（<button>保存</button>），
 *   文字一变也会把画布抹掉。所以 portal 进一个游离的容器，布局阶段把画布挪进宿主、卸载前挪回来，
 *   React 管的那棵 DOM 一直是它认得的样子；玻璃层在之后的 useEffect 里才读父元素，读到的正是宿主；
 * - 宿主的文字被改写（textContent）时画布会被一起抹掉，发现了就放回去；
 * - 元素离开页面、或者不再匹配（比如 .btn.acc 变成 .btn），玻璃跟着卸掉或换一种。
 */
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { GlassLayer, type GlassLayerProps } from "../../vendor/liquid-glass/glass-layer";
import { SURFACE_CARD } from "../../vendor/liquid-glass/glass-popup";

type Kind = "button" | "primary" | "danger" | "group" | "chip" | "surface" | "pill";

/** 每一类宿主的玻璃。按钮用组件库按钮的默认值（清透、悬停鼓起、按住能拖）；浮层用库里卡片和弹出面板的那组常数 */
const LAYER: Record<Kind, GlassLayerProps> = {
  // 清透玻璃：弯折后面的东西
  button: { material: "clear" },
  // 主按钮、危险按钮：染色玻璃，颜色取宿主自己的 background（glass.css 里给的主题色、语义红）
  primary: { material: "tinted" },
  danger: { material: "tinted" },
  // 一组相关的操作共用一块玻璃（GlassButtonGroup 的做法）：白色染色玻璃，里面的按钮自己不带玻璃
  group: { material: "tinted", pull: false },
  // 小而密的控件（段落样式、选中的行）：染色、不鼓起，免得一排挨着的东西此起彼伏
  chip: { material: "tinted", swell: false, pull: false },
  // 选中的一行（文件树、目录）：静止的清透玻璃
  pill: { material: "clear", swell: false, pull: false },
  // 浮层：菜单、下拉、浮窗、对话框、提示条、⌘K
  surface: { material: "clear", swell: false, pull: false, ...SURFACE_CARD },
};

/**
 * 先具体后宽泛。窗口按钮（.winctl）和正文里的块（表格、公式、图片）不挂：前者是系统的样子，后者是正文。
 * 编辑器的提示框（.cm-tooltip）只挂我们自己的几种，CodeMirror 内部的就让它保持平面。
 */
const RULES: [Kind, string][] = [
  // —— 浮层 ——
  ["surface", [
    ".menu", ".select-pop", ".pop", ".hm-float", ".toast", ".hm-tip", ".usermenu", ".updpop",
    ".prefs", ".palette", ".sheetdlg", ".xdlg", ".search", ".cm-tooltip.hm-slash", ".cm-tooltip-autocomplete",
    ".hm-linktip", ".hm-fntip", ".hm-citetip", ".hm-mathtip", ".hm-fpeek", ".balloon", ".hm-coach", ".countpop",
    ".frep", ".ins", ".hm-notebub",
  ].join(",")],
  // —— 成组的操作 ——
  // 浮动格式栏、表格和图片的工具条也是一组：整条一块玻璃
  ["group", ".rgrp:not(.stack):not(.styles) > .row, .hm-fbar, .ftb, .hm-ttools, .hm-itools, .fv-tools, .lb-nav"],
  // —— 选中的那一项 ——
  ["pill", ".tree .tn.active, .oi.cur, .prefs nav button.on"],
  ["chip", ".chip.on"],
  // —— 按钮 ——
  ["danger", ".btn.danger, .ib.danger"],
  ["primary", ".btn.acc, .ib.primary, .upddot, .updchip"],
  ["button", [
    ".btn", ".ib", ".rb", ".searchbtn",
    ".select-btn:not(.ghost)", ".ribbon .ib.collapse", ".rscroll", ".thbtn", ".close-x", ".lb-x", ".sp-x",
    ".v-btn", ".fb-btn", ".hm-code-copy", ".numfield", ".navarrows button", ".ub-me",
  ].join(",")],
];

/** 这些元素里面的东西不挂玻璃（会和外层的玻璃叠在一起，或者是正文的一部分） */
const SKIP_INSIDE = ".winctl, .cm-content, .thv, [data-glass-skip], [data-glass-own]";

interface Host { id: number; el: HTMLElement; kind: Kind }

function kindOf(el: Element): Kind | null {
  if (el.closest(SKIP_INSIDE)) return null;
  for (const [k, sel] of RULES) if (el.matches(sel)) return k;
  return null;
}

const ALL = RULES.map(([, s]) => s).join(",");

export function AutoGlass() {
  const [hosts, setHosts] = useState<Host[]>([]);

  useEffect(() => {
    const known = new Map<HTMLElement, Host>();
    let seq = 0;
    let raf = 0;
    const scan = () => {
      raf = 0;
      let changed = false;
      const seen = new Set<HTMLElement>();
      for (const el of document.querySelectorAll<HTMLElement>(ALL)) {
        const k = kindOf(el);
        if (!k) continue;
        // 宿主里面不再挂宿主（一组按钮共用外层那块玻璃），浮层除外：浮层里的按钮、选中的一项照样是玻璃。
        // querySelectorAll 按文档顺序，外层总是先被标上
        const outer = el.parentElement?.closest("[data-glass-kind]")?.getAttribute("data-glass-kind");
        if (outer && outer !== "surface") continue;
        seen.add(el);
        // 图标按钮里写了字（「返回写作」这种裸文字），CSS 认不出来，标一下好让它按胶囊排而不是收成圆
        const text = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim());
        if (text !== el.hasAttribute("data-glass-text")) el.toggleAttribute("data-glass-text", text);
        const h = known.get(el);
        if (h && h.kind === k) continue;
        known.set(el, { id: ++seq, el, kind: k });
        el.setAttribute("data-glass-host", "");
        el.setAttribute("data-glass-kind", k);
        changed = true;
      }
      for (const [el] of known) {
        if (seen.has(el) && el.isConnected) continue;
        known.delete(el);
        el.removeAttribute("data-glass-host");
        el.removeAttribute("data-glass-kind");
        el.removeAttribute("data-glass-text");
        changed = true;
      }
      if (changed) setHosts([...known.values()]);
    };
    const later = () => { if (!raf) raf = requestAnimationFrame(scan); };
    const mo = new MutationObserver((recs) => {
      for (const r of recs) {
        // 正文里打字、排版的变动和玻璃无关（正文里不挂玻璃），不为它重扫整页：长文打字时这是每一下按键都会来的
        if (r.target instanceof Element ? r.target.closest(".cm-content, .cm-gutters") : r.target.parentElement?.closest(".cm-content")) continue;
        // 自己挂上去的画布、写上去的属性不算变化
        if (r.type === "attributes" && r.attributeName !== "class") continue;
        if (r.type === "childList" && [...r.addedNodes, ...r.removedNodes].every((n) => n instanceof HTMLCanvasElement)) {
          // 画布被宿主自己的代码抹掉了（textContent 改写）：放回去
          for (const n of r.removedNodes) if (n instanceof HTMLCanvasElement && r.target instanceof HTMLElement && known.has(r.target) && !n.isConnected) r.target.appendChild(n);
          continue;
        }
        later();
        return;
      }
    });
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    scan();
    return () => {
      mo.disconnect();
      cancelAnimationFrame(raf);
      for (const [el] of known) { el.removeAttribute("data-glass-host"); el.removeAttribute("data-glass-kind"); }
    };
  }, []);

  return <>{hosts.map((h) => <Mounted key={h.id} host={h.el} kind={h.kind} />)}</>;
}

function Mounted({ host, kind }: { host: HTMLElement; kind: Kind }) {
  const box = useMemo(() => document.createElement("div"), []);
  useLayoutEffect(() => {
    const canvas = box.querySelector("canvas");
    if (!canvas) return;
    host.appendChild(canvas);
    return () => { box.appendChild(canvas); };
  }, [box, host]);
  return createPortal(<GlassLayer {...LAYER[kind]} />, box);
}
