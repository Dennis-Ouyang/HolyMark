/**
 * 把设置里选的主题和外观落到页面上：
 * - 根元素 data-theme（用户选的外观，跟随系统时不写）、data-mode（实际是浅色还是深色，给主题的额外 CSS 用）、data-skin（主题 id）；
 * - 一个 <style id="hm-theme">：主题的颜色 token 和额外 CSS；主题不支持当前外观时清空，用默认配色；
 * - 主题色写成根元素的行内变量（applyAccent），选「主题自带」时用主题给的那一对。
 * 用户换主题、换外观时整页淡入淡出一次（View Transitions，180ms）；不支持或要求减弱动态效果时直接换。
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { applyAccent, type Settings } from "../../lib/settings";
import { accentOf, DEFAULT_THEME, modesOf, supports, themeCss, type Mode, type ThemePack } from "../../lib/themes";
import { BUILTIN } from "./builtin";
import { useThemes } from "./store";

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

/** 现在实际是哪种外观 */
export const modeOf = (theme: Settings["theme"], sysDark: boolean): Mode => (theme === "dark" || (theme === "system" && sysDark) ? "dark" : "light");

/** 当前主题（找不到就是默认主题，比如装的主题被卸载了） */
export function useCurrentTheme(id: string): ThemePack {
  const all = useThemes();
  return all.find((t) => t.id === id) ?? BUILTIN[0];
}

/** 立刻把主题画到页面上（启动时在 React 渲染之前先调一次，免得先闪一下默认配色） */
export function paintTheme(pack: ThemePack, mode: Mode, theme: Settings["theme"], accent: Settings["accent"]) {
  const r = document.documentElement;
  if (theme === "system") delete r.dataset.theme; else r.dataset.theme = theme;
  r.dataset.mode = mode;
  const on = supports(pack, mode);
  if (pack.id === DEFAULT_THEME || !on) delete r.dataset.skin; else r.dataset.skin = pack.id;
  let el = document.getElementById("hm-theme") as HTMLStyleElement | null;
  if (!el) { el = document.createElement("style"); el.id = "hm-theme"; document.head.appendChild(el); }
  const css = themeCss(pack, mode);
  if (el.textContent !== css) el.textContent = css;
  applyAccent(accent, mode === "dark", on ? accentOf(pack, mode) : null);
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

export function useApplyTheme(s: Pick<Settings, "theme" | "themeId" | "accent">) {
  const pack = useCurrentTheme(s.themeId);
  const sysDark = useSystemDark();
  const mode = modeOf(s.theme, sysDark);
  const key = [pack.id, mode, s.theme, s.accent, JSON.stringify(pack)].join("\n");
  const last = useRef("");
  /** 上一次的「主题 + 外观」：只有它变了才做淡入淡出，第一次打开不做 */
  const look = useRef("");

  useLayoutEffect(() => {
    if (key === last.current) return;
    last.current = key;
    const userChange = !!look.current && look.current !== pack.id + mode;
    look.current = pack.id + mode;
    const apply = () => paintTheme(pack, mode, s.theme, s.accent);
    const doc = document as Document & VT;
    if (userChange && doc.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) doc.startViewTransition(apply);
    else apply();
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  return { pack, mode, sysDark };
}
