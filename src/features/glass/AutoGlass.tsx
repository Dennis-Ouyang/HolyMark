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
import { useKitState } from "./kit";

type Kind = "button";

/**
 * 玻璃的参数，按浅色、深色两套。照着「玻璃里外取色」调出来的：玻璃里面的颜色要和外面的壁纸几乎一样，
 * 只亮一点点，不能发灰、发脏。
 * - inner（边缘内侧的暗环）、reflection（顶部反光，实际是把上半截压暗、偏黄）组件库默认很重，
 *   放在 32px 的小按钮上会盖满整颗，按钮里面就灰了一层，所以压到很低；
 * - 盖的一层（tint）一律是白色、很薄：浅色 12%，深色 4%。深色下盖灰或黑都会让壁纸的颜色发闷；
 * - saturation 稍提一点（1.25），抵掉白色盖层和磨砂带来的褪色；
 * - 投影很轻：玻璃浮在壁纸上，不是一颗塑料扣子。
 */
const OPTICS = { shadow: 0.35, shadowSoftness: 0.8, inner: 0.15, reflection: 0.15 };
const LAYER: Record<Kind, Record<"light" | "dark", GlassLayerProps>> = {
  // 浮在壁纸上的按钮：清透，悬停鼓起，按住能拖
  button: {
    light: { material: "clear", tint: 0.12, optics: { ...OPTICS, saturation: 1.25 } },
    dark: { material: "clear", tint: 0.04, optics: { ...OPTICS, saturation: 1 } },
  },
};

/**
 * 玻璃只挂浮在壁纸上的按钮：标题栏、左下角、学院页顶上。
 * 面板、对话框、菜单、浮动格式栏里的控件是平的（glass.css）：玻璃弯折的是后面的东西，
 * 压在白板子或正文上只剩一圈投影，压在字上还会把字扭成一团。窗口按钮（.winctl）是系统的样子，不挂。
 */
const RULES: [Kind, string][] = [
  ["button", ".titlebar .ib, .titlebar .searchbtn, .side-foot .ib, .ub-me, .ac-top .ib"],
];

/** 这些元素里面的东西不挂玻璃（会和外层的玻璃叠在一起，或者是正文的一部分） */
const SKIP_INSIDE = ".winctl, .cm-content, .thv, [data-glass-skip], [data-glass-own]";

interface Host { id: number; el: HTMLElement; kind: Kind }

function kindOf(el: Element): Kind | null {
  // 透出桌面时窗口是透明的，玻璃看不到后面的桌面（它靠给页面拍照来折射），只会弯折一片空白：退回磨砂的平面样子
  if (document.documentElement.hasAttribute("data-native")) return null;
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
        // 宿主里面不再挂宿主（格式栏里的按钮共用外层那块玻璃）。querySelectorAll 按文档顺序，外层总是先被标上
        if (el.parentElement?.closest("[data-glass-kind]")) continue;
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
    // 玻璃折射的是它给页面拍的一张照片，只在自己重画时才重拍。菜单、对话框、遮罩关掉以后，按钮自己没有动，
    // 就一直折射着关掉之前的那张（灰的遮罩、白的菜单），看上去脏兮兮的。所以正文以外有元素出现或消失时，
    // 等进退场动画走完，让所有玻璃重拍一次：组件库在根元素的 style 变了时会这么做（它为换主题留的口子）。
    let shotTimer = 0, shot = 0;
    const reshoot = () => {
      clearTimeout(shotTimer);
      shotTimer = window.setTimeout(() => document.documentElement.style.setProperty("--lg-shot", String(++shot)), 320);
    };
    const mo = new MutationObserver((recs) => {
      for (const r of recs) {
        if (r.type === "childList" && !(r.target instanceof Element && r.target.closest(".cm-content, .cm-gutters, .cm-layer, [data-glass-kind]"))
          && [...r.addedNodes, ...r.removedNodes].some((n) => n instanceof Element && !(n instanceof HTMLCanvasElement))) reshoot();
      }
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
    const root = new MutationObserver(later);
    root.observe(document.documentElement, { attributes: true, attributeFilter: ["data-native"] });
    scan();
    return () => {
      mo.disconnect();
      root.disconnect();
      cancelAnimationFrame(raf);
      clearTimeout(shotTimer);
      document.documentElement.style.removeProperty("--lg-shot");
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
  const { mode } = useKitState();
  return createPortal(<GlassLayer {...LAYER[kind][mode === "dark" ? "dark" : "light"]} />, box);
}
