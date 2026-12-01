/**
 * 主题市场：目录和主题文件放在仓库的 public/themes/ 里，从 GitHub 取最新的；
 * 连不上（没网、被拦）时用随应用附带的那一份目录，所以离线也能看、也能装。
 * 想把自己的主题放进市场：按 docs/themes.md 写好，给仓库提 PR。
 */
import { parseIndex, parseThemeFile, type MarketIndex, type ThemePack } from "../../lib/themes";

export const MARKET_BASE = "https://raw.githubusercontent.com/Dennis-Ouyang/HolyMark/main/public/themes/";
/** 随应用附带的一份（vite 把 public/ 原样放进构建产物） */
const LOCAL_BASE = new URL("themes/", new URL(import.meta.env.BASE_URL || "/", location.href)).href;
export const THEME_DOCS = "https://github.com/Dennis-Ouyang/HolyMark/blob/main/docs/themes.md";

export interface MarketResult { index: MarketIndex; base: string; offline: boolean }

async function getText(url: string, ms = 8000): Promise<string> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, cache: "no-cache" });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.text();
  } finally { clearTimeout(t); }
}

/** 先取线上的目录，取不到退回附带的 */
export async function loadMarket(): Promise<MarketResult> {
  try {
    const idx = parseIndex(await getText(MARKET_BASE + "index.json"));
    if (idx && idx.themes.length) return { index: idx, base: MARKET_BASE, offline: false };
  } catch { /* 退回附带的目录 */ }
  const idx = parseIndex(await getText(LOCAL_BASE + "index.json", 4000));
  if (!idx) throw new Error("主题目录读不出来");
  return { index: idx, base: LOCAL_BASE, offline: true };
}

/** 下载一套主题；线上的取不到时也退回附带的那份 */
export async function fetchTheme(base: string, file: string): Promise<ThemePack> {
  let text: string;
  try { text = await getText(base + file); } catch (e) {
    if (base === LOCAL_BASE) throw e;
    text = await getText(LOCAL_BASE + file, 4000);
  }
  const p = parseThemeFile(text, file);
  if (typeof p === "string") throw new Error(p);
  return p;
}
