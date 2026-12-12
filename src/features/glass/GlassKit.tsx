/**
 * 液态玻璃套件的入口：主题的 kit 是 glass 时挂上，换别的主题就整个卸掉，界面回到 HolyMark 自己的控件。
 * - AutoGlass：给按钮、浮层挂玻璃层；
 * - 组件库的几段必需样式（GLASS_CSS 等）原本用 React 19 的 <style precedence> 插进 <head>，
 *   桌面版的 CSP 带 nonce，运行时插入的 <style> 会被拦下，所以把它们的文字抄进一张 adoptedStyleSheets（不受 CSP 管）。
 */
import { useEffect } from "react";
import { GLASS_CSS } from "../../vendor/liquid-glass/glass-layer";
import { AutoGlass } from "./AutoGlass";
import { useGlassEffects } from "./kit";

let mirror: CSSStyleSheet | null = null;
function mirrorStyles() {
  const doc = document as Document & { adoptedStyleSheets?: CSSStyleSheet[] };
  if (!doc.adoptedStyleSheets || !("replaceSync" in CSSStyleSheet.prototype)) return () => {};
  if (!mirror) { mirror = new CSSStyleSheet(); doc.adoptedStyleSheets = [mirror, ...doc.adoptedStyleSheets]; }
  const sync = () => {
    const parts = [GLASS_CSS];
    for (const st of document.querySelectorAll<HTMLStyleElement>('style[data-href^="liquid-glass"]')) if (st.dataset.href !== "liquid-glass") parts.push(st.textContent ?? "");
    try { mirror!.replaceSync(parts.join("\n")); } catch { /* 老系统不认的写法：组件库退回它的平面样式 */ }
  };
  sync();
  const mo = new MutationObserver(sync);
  mo.observe(document.head, { childList: true });
  return () => mo.disconnect();
}

export function GlassKit() {
  const on = useGlassEffects();
  useEffect(() => (on ? mirrorStyles() : undefined), [on]);
  return on ? <AutoGlass /> : null;
}
