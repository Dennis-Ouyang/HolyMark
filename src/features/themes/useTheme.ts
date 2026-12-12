/**
 * 把设置里选的主题和外观落到页面上：
 * - 根元素 data-theme（实际起作用的外观，跟随系统时不写）、data-mode（实际是浅色还是深色）、data-skin（主题 id）；
 * - data-o-<选项 id>：主题选项的当前值，主题的额外 CSS 按它改变量；
 * - data-kit（主题声明的界面套件，比如 glass：液态玻璃；套件里的组件和样式都按它切换）；
 * - data-backdrop（window / image / custom）、data-native（真的透出桌面）、data-material（主题换了材质）；
 * - 一张主题样式表（document.adoptedStyleSheets，不支持的老系统退回 <style id="hm-theme">）：主题的 token、样式、图片和额外 CSS；
 *   主题不支持当前外观时清空，用默认配色。不用 <style> 标签是因为桌面版的 CSP 带 nonce，运行时插入的 <style> 会被拦下；
 * - 主题色写成根元素的行内变量（applyAccent），选「主题自带」时用主题给的那一对。
 * 外观平时听「外观」设置；主题选项可以把它固定住（比如雾面的「深色玻璃」）。
 * 用户换主题、换外观时整页淡入淡出一次（View Transitions，180ms）；不支持或要求减弱动态效果时直接换。
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { applyAccent, type Settings } from "../../lib/settings";
import { accentOf, BACKDROP_OPT, DEFAULT_THEME, forcedMode, modesOf, optionsOf, optionValues, supports, themeCss, type Mode, type ThemePack } from "../../lib/themes";
import { customBackdrop, NATIVE_GLASS, setWindowGlass, useCustomBackdrop } from "./backdrop";
import { BUILTIN } from "./builtin";
import { useThemes } from "./store";
import { setKit } from "../glass/kit";

const DARK_MQ = "(prefers-color-scheme: dark)";

export function useSystemDark(): boolean {
  const [dark, setDark] = useState(() => matchMedia(DARK_MQ).matches);
  useEffect(() => {
    const mq = matchMedia(DARK_MQ);
    const f = () => setDark(mq.matches);
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);
  return dark;
}

/** 「外观」设置对应的外观 */
export const modeOf = (theme: Settings["theme"], sysDark: boolean): Mode => (theme === "dark" || (theme === "system" && sysDark) ? "dark" : "light");

/** 当前主题（找不到就是默认主题，比如装的主题被卸载了） */
export function useCurrentTheme(id: string): ThemePack {
  const all = useThemes();
  return all.find((t) => t.id === id) ?? BUILTIN[0];
}

/**
 * 一套主题此刻的样子：实际外观、选项的值、外观是否被固定以及为什么固定——
 * "single"：主题只有浅色或只有深色；"option"：选项固定了外观（深色玻璃、跟随系统……）。固定时「外观」设置不起作用，设置里那一行变灰。
 */
export interface Look { pack: ThemePack; mode: Mode; opts: Record<string, string>; forced: boolean; lock: "single" | "option" | null }
export function lookOf(pack: ThemePack, s: Pick<Settings, "theme" | "themeOpts">, sysDark: boolean): Look {
  const opts = optionValues(pack, s.themeOpts?.[pack.id], NATIVE_GLASS);
  const ms = modesOf(pack);
  if (ms.length === 1) return { pack, mode: ms[0], opts, forced: true, lock: "single" };
  const f = forcedMode(pack, opts, NATIVE_GLASS, sysDark);
  return { pack, mode: f ?? modeOf(s.theme, sysDark), opts, forced: !!f, lock: f ? "option" : null };
}

const MODE_NAME: Record<Mode, string> = { light: "浅色", dark: "深色" };
/** 外观被固定时给人看的原因（设置里「外观」一行的说明、个人菜单里外观切换的悬停提示）；没固定返回 undefined */
export function lockText(look: Look): string | undefined {
  const { pack, mode, opts, lock } = look;
  if (lock === "single") return `「${pack.name}」只有${MODE_NAME[mode]}外观`;
  if (lock !== "option") return undefined;
  for (const o of optionsOf(pack, NATIVE_GLASS)) {
    const m = o.mode?.[opts[o.id]];
    if (!m) continue;
    const name = o.choices?.find((c) => c[0] === opts[o.id])?.[1] ?? "";
    return m === "system" ? `「${pack.name}」的${o.label}选了「${name}」，外观跟着系统走` : `「${pack.name}」的${o.label}选了「${name}」，外观固定为${MODE_NAME[mode]}`;
  }
  return undefined;
}

/** 背景那一层的写法（var(--backdrop)）：透出桌面时透明，否则是主题的壁纸或用户的图片 */
function backdropCss(pack: ThemePack, kind: string): string {
  const img = pack.backdrop?.image;
  const cover = " center / cover no-repeat";
  if (kind === "window") return "transparent";
  const mine = kind === "custom" ? customBackdrop() : null;
  if (mine) return `url("${mine}")` + cover;
  return img ? `var(--img-${img})` + cover : "transparent";
}

/**
 * 写入主题样式。优先用可构造的样式表：它不是 <style> 标签，不受 CSP 的 style-src 管，
 * 桌面版给页面加了 nonce 以后也照样生效；排在所有样式表之后，盖得过 app.css。
 */
let sheet: CSSStyleSheet | null = null;
let lastCss = "";
function writeThemeCss(css: string) {
  if (css === lastCss) return;
  lastCss = css;
  const doc = document as Document & { adoptedStyleSheets?: CSSStyleSheet[] };
  try {
    if (!sheet && doc.adoptedStyleSheets && "replaceSync" in CSSStyleSheet.prototype) {
      sheet = new CSSStyleSheet();
      doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
    }
  } catch { sheet = null; }
  if (sheet) { sheet.replaceSync(css); return; }
  let el = document.getElementById("hm-theme") as HTMLStyleElement | null;
  if (!el) { el = document.createElement("style"); el.id = "hm-theme"; document.head.appendChild(el); }
  el.textContent = css;
}

/** 立刻把主题画到页面上（启动时在 React 渲染之前先调一次，免得先闪一下默认配色） */
export function paintTheme(look: Look, theme: Settings["theme"], accent: Settings["accent"]) {
  const { pack, mode, opts, forced } = look;
  const r = document.documentElement;
  const dt = forced ? mode : theme;
  if (dt === "system") delete r.dataset.theme; else r.dataset.theme = dt;
  r.dataset.mode = mode;
  const on = supports(pack, mode);
  if (pack.id === DEFAULT_THEME || !on) delete r.dataset.skin; else r.dataset.skin = pack.id;
  const kit = on ? pack.kit : undefined;
  if (kit) r.dataset.kit = kit; else delete r.dataset.kit;

  // 主题选项：先清掉上一套主题留下的，再写这一套的
  for (const a of Array.from(r.attributes)) if (a.name.startsWith("data-o-") && !(a.name.slice(7) in opts)) r.removeAttribute(a.name);
  for (const [k, v] of Object.entries(opts)) if (r.getAttribute("data-o-" + k) !== v) r.setAttribute("data-o-" + k, v);
  // 滑块的值另外写成纯数字的 CSS 变量 --o-<id>，主题 CSS 里用 calc() 换算（行内样式走 CSSOM，不受 CSP 影响）
  const ranges = new Set(optionsOf(pack, NATIVE_GLASS).filter((o) => o.type === "range").map((o) => o.id));
  for (const prop of Array.from(r.style)) if (prop.startsWith("--o-") && !ranges.has(prop.slice(4))) r.style.removeProperty(prop);
  for (const id of ranges) r.style.setProperty("--o-" + id, opts[id]);

  const b = on ? pack.backdrop : undefined;
  const kind = b ? opts[BACKDROP_OPT] ?? (b.image ? "image" : "custom") : "";
  if (kind) r.dataset.backdrop = kind; else delete r.dataset.backdrop;
  const native = kind === "window" && NATIVE_GLASS;
  if (native) r.dataset.native = "1"; else delete r.dataset.native;
  const t = on ? pack[mode] : undefined;
  if (on && (pack.style || pack.images || t?.desk || t?.page || t?.pane)) r.dataset.material = "1"; else delete r.dataset.material;

  const css = themeCss(pack, mode) + (b ? `html:root{--backdrop:${backdropCss(pack, kind)};}\n` : "");
  writeThemeCss(css);
  applyAccent(accent, mode === "dark", on ? accentOf(pack, mode) : null);
  setKit(kit ?? null, mode, r.style.getPropertyValue("--accent").trim() || "#5A62DE", kind === "custom");
  setWindowGlass(native, mode);
}

/** 换上一套主题要改的设置：只有一种外观的主题把外观切过去；主题自带主题色时一起换上 */
export function choosePatch(p: ThemePack, s: Settings, mode: Mode): Partial<Settings> {
  const patch: Partial<Settings> = { themeId: p.id };
  const ms = modesOf(p);
  if (ms.length === 1 && ms[0] !== mode) patch.theme = ms[0];
  if (typeof p.accent === "string") patch.accent = p.accent;
  else if (p.accent) patch.accent = "theme";
  else if (s.accent === "theme") patch.accent = "indigo";
  return patch;
}

type VT = { startViewTransition?: (cb: () => void) => unknown };

export function useApplyTheme(s: Pick<Settings, "theme" | "themeId" | "accent" | "themeOpts">): Look & { sysDark: boolean } {
  const pack = useCurrentTheme(s.themeId);
  const sysDark = useSystemDark();
  const mine = useCustomBackdrop();
  const look = lookOf(pack, s, sysDark);
  const key = [pack.id, look.mode, s.theme, s.accent, JSON.stringify(look.opts), mine?.length ?? 0, JSON.stringify(pack)].join("\n");
  const last = useRef("");
  /** 上一次的「主题 + 外观 + 选项」：只有它变了才做淡入淡出，第一次打开不做 */
  const seen = useRef("");

  useLayoutEffect(() => {
    if (key === last.current) return;
    last.current = key;
    // 拖滑块时值一直在变，不能每一下都整页淡入淡出：滑块的值不算在「用户换了样子」里
    const ranges = new Set(optionsOf(pack, NATIVE_GLASS).filter((o) => o.type === "range").map((o) => o.id));
    const now = pack.id + look.mode + JSON.stringify(Object.entries(look.opts).filter(([k]) => !ranges.has(k)));
    const userChange = !!seen.current && seen.current !== now;
    seen.current = now;
    const apply = () => paintTheme(look, s.theme, s.accent);
    const doc = document as Document & VT;
    if (userChange && doc.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) doc.startViewTransition(apply);
    else apply();
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  return { ...look, sysDark };
}
