/**
 * 主题包（纯函数，不碰 DOM）：解析、校验、生成要插进页面的样式。
 *
 * 一套主题 = 浅色、深色两组颜色 token（可以只给一组）+ 可选的主题色 + 可选的额外 CSS。
 * - token 只认白名单里的名字（界面和正文用到的那些颜色），值不能带 url()、花括号、分号；
 * - 额外 CSS 去掉 @import 和指向外部的 url()，只留 data: 内嵌的字体和图片；
 * - 也能直接导入一个 .css 文件（Typora 那种写法）：顶上注释里写 @name / @author / @mode，
 *   `:root { --bg: … }` 里的变量提成 token，其余规则原样当额外 CSS。
 *
 * 写法说明见 docs/themes.md。
 */
import { ACCENTS, type AccentName } from "./settings";

export type Mode = "light" | "dark";
export type Tokens = Record<string, string>;
export type AccentPair = [string, string];

export interface ThemePack {
  /** 只用小写字母、数字和连字符，同一个 id 再装一次就是更新 */
  id: string;
  name: string;
  author?: string;
  version?: string;
  description?: string;
  /** 浅色一组、深色一组；只给一组就是「仅浅色 / 仅深色」的主题 */
  light?: Tokens;
  dark?: Tokens;
  /** 主题色：预设名，或自带的 [主色, 文字色] 浅深各一对 */
  accent?: AccentName | { light: AccentPair; dark: AccentPair };
  /** 额外 CSS（两种外观都生效；要分开写用 :root[data-mode="dark"] 开头的选择器） */
  css?: string;
}

/** 主题能改的颜色（不带 --）。和 app.css、features.css 顶上的 token 一一对应 */
export const TOKENS = [
  "bg", "surface", "raised", "hover", "line", "line-2", "fg", "fg-2", "fg-3",
  "ins", "ins-bg", "del", "del-bg", "warn", "warn-bg",
  "mark-bg", "hit-bg", "hit-cur", "hit-line",
  "tk", "code-bg", "code-bg-alpha", "icode-bg", "sel-bg",
  "hl-kw", "hl-str", "hl-num", "hl-com", "hl-fn",
  "pop", "float", "note-bg", "note-bg-hover", "seg-track", "seg-thumb", "scrim",
  "paper-cream", "paper-gray",
  // 正文专用：正文文字、标题颜色、引用竖线、链接
  "body-fg", "h-fg", "quote-line", "link",
] as const;
const TOKEN_SET = new Set<string>(TOKENS);

/** 默认主题（app.css）里预览卡片要用到的几项，用来给只改了一部分颜色的主题补齐预览 */
export const BASE: Record<Mode, Tokens> = {
  light: { bg: "#FFFFFF", surface: "#FAFAFC", line: "#E6E7EC", fg: "#16171B", "fg-2": "#5A5D68", "fg-3": "#8B8E99" },
  dark: { bg: "#0F1014", surface: "#14151A", line: "#22242C", fg: "#E7E8EC", "fg-2": "#A2A5B0", "fg-3": "#6A6E7A" },
};

export const DEFAULT_THEME = "default";
const MAX_CSS = 256 * 1024;
const ID_RE = /^[a-z0-9][a-z0-9-]{0,47}$/;

/** 这套主题有哪几种外观。一组 token 都没给（只有 CSS 或什么都没有）算两种都有 */
export function modesOf(p: ThemePack): Mode[] {
  const m: Mode[] = [];
  if (p.light) m.push("light");
  if (p.dark) m.push("dark");
  return m.length ? m : ["light", "dark"];
}

/** 现在是 mode 外观时，这套主题能不能用（不能用就退回默认配色） */
export const supports = (p: ThemePack, mode: Mode) => modesOf(p).includes(mode);

/** token 值：颜色、阴影、color-mix 之类；带 url()、花括号、分号、尖括号的一律不要 */
export function cleanValue(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();
  if (!s || s.length > 300 || /[{};<>\\]|url\s*\(|expression\s*\(|@import/i.test(s)) return null;
  return s;
}

function cleanTokens(t: unknown): Tokens | undefined {
  if (!t || typeof t !== "object" || Array.isArray(t)) return undefined;
  const out: Tokens = {};
  for (const [k0, v] of Object.entries(t as Record<string, unknown>)) {
    const k = k0.replace(/^--/, "");
    const val = cleanValue(v);
    if (TOKEN_SET.has(k) && val) out[k] = val;
  }
  return Object.keys(out).length ? out : undefined;
}

const HEX = /^#[0-9a-f]{6}$/i;
function cleanAccent(a: unknown): ThemePack["accent"] {
  if (typeof a === "string") return a in ACCENTS ? (a as AccentName) : undefined;
  if (!a || typeof a !== "object") return undefined;
  const pair = (x: unknown): AccentPair | null => (Array.isArray(x) && x.length === 2 && x.every((c) => typeof c === "string" && HEX.test(c)) ? [x[0], x[1]] : null);
  const l = pair((a as { light?: unknown }).light), d = pair((a as { dark?: unknown }).dark);
  if (!l && !d) return undefined;
  return { light: l ?? d!, dark: d ?? l! };
}

/**
 * 额外 CSS 去掉会往外连的东西：@import、指向网络或本机文件的 url()（data: 内嵌的保留）、
 * 老 IE 的 expression / behavior、-moz-binding，以及能提前结束 <style> 的 `</`。
 */
export function sanitizeCss(css: string): string {
  return css
    .slice(0, MAX_CSS)
    .replace(/<\//g, "<\\/")
    .replace(/@import[^;]*;?/gi, "")
    .replace(/url\(\s*(['"]?)(.*?)\1\s*\)/gi, (m, _q, u: string) => (/^data:/i.test(u.trim()) ? m : "none"))
    .replace(/expression\s*\(/gi, "(")
    .replace(/(behavior|-moz-binding)\s*:[^;}]*/gi, "");
}

/** 从名字生成一个合法的 id（导入的 CSS 没写 id 时用） */
export function slug(name: string): string {
  const ascii = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32);
  if (ascii && !/[^\x00-\x7f]/.test(name)) return ascii;
  // 带中文：按字符算一个短的散列，保证同名再导入时还是同一个 id
  let h = 0;
  for (const c of name) h = (h * 31 + c.codePointAt(0)!) >>> 0;
  return "theme-" + h.toString(36);
}

/** 校验并整理一个主题包（JSON 对象）。出错时返回一句给人看的原因 */
export function normalizeTheme(raw: unknown): ThemePack | string {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return "这不是一个主题文件";
  const r = raw as Record<string, unknown>;
  const name = typeof r.name === "string" ? r.name.trim().slice(0, 40) : "";
  if (!name) return "主题文件里缺少名称（name）";
  const id = typeof r.id === "string" && ID_RE.test(r.id) ? r.id : slug(name);
  if (id === DEFAULT_THEME) return "主题 id 不能叫 default";
  const str = (k: string, max: number) => (typeof r[k] === "string" ? (r[k] as string).trim().slice(0, max) || undefined : undefined);
  const p: ThemePack = {
    id, name,
    author: str("author", 40), version: str("version", 20), description: str("description", 120),
    light: cleanTokens(r.light), dark: cleanTokens(r.dark), accent: cleanAccent(r.accent),
    css: typeof r.css === "string" && r.css.trim() ? sanitizeCss(r.css) : undefined,
  };
  // 去掉 undefined，存进 localStorage 时干净一点
  for (const k of Object.keys(p) as (keyof ThemePack)[]) if (p[k] === undefined) delete p[k];
  return p;
}

/** 解析 JSON 文本 */
export function parseThemeJson(text: string): ThemePack | string {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return "主题文件不是有效的 JSON"; }
  return normalizeTheme(raw);
}

/**
 * 解析 .css 主题（Typora 式写法）：
 * ```css
 * /* @name 我的主题  @author 某某  @mode dark  *\/
 * :root { --bg: #111; --fg: #eee; --accent: #6cf; }
 * .hm-h1 { letter-spacing: .1em; }
 * ```
 * - @mode 不写时，看有没有 `color-scheme: dark`，有就是深色，没有就是浅色；
 * - 顶层 `:root { }` 里认识的变量提成 token，`--accent` / `--accent-fg` 提成主题色；
 * - 其余规则原样留作额外 CSS。
 */
export function parseThemeCss(text: string, fileName = ""): ThemePack | string {
  if (text.length > MAX_CSS) return "主题文件太大了（超过 256 KB）";
  const meta = (k: string) => text.match(new RegExp(`@${k}\\s+([^@*\\n]+)`))?.[1]?.trim();
  const name = meta("name") || fileName.replace(/\.css$/i, "").trim();
  if (!name) return "主题文件里缺少名称：在开头的注释里写上 @name 主题名";
  const modeMeta = meta("mode");
  const mode: Mode | "both" = modeMeta === "dark" || modeMeta === "light" || modeMeta === "both" ? modeMeta : /color-scheme\s*:\s*dark/i.test(text) ? "dark" : "light";
  const tokens: Tokens = {};
  let accent: string | undefined, accentFg: string | undefined;
  // 只提顶层的 `:root { … }`（选择器恰好是 :root），带别的选择器的留在 CSS 里
  // 前面只能是开头、上一条规则的 } 或注释结尾，免得把 `.a, :root { }` 这种拆坏
  const rest = text.replace(/(^|[}/])\s*:root\s*\{([^{}]*)\}/g, (_m, pre: string, body: string) => {
    for (const d of body.split(";")) {
      const m = d.match(/^\s*--([a-z0-9-]+)\s*:\s*([\s\S]+?)\s*$/i);
      if (!m) continue;
      const v = cleanValue(m[2]);
      if (!v) continue;
      if (m[1] === "accent") accent = v; else if (m[1] === "accent-fg") accentFg = v; else if (TOKEN_SET.has(m[1])) tokens[m[1]] = v;
    }
    return pre;
  }).replace(/\/\*[\s\S]*?\*\//g, (c) => (/@name|@author|@mode|@id|@version|@description/.test(c) ? "" : c)).trim();
  const raw: Record<string, unknown> = { id: meta("id"), name, author: meta("author"), version: meta("version"), description: meta("description"), css: rest };
  const has = Object.keys(tokens).length > 0;
  if (mode === "both") { raw.light = tokens; raw.dark = tokens; } else if (has) raw[mode] = tokens; else raw[mode] = { bg: BASE[mode].bg };
  if (accent && HEX.test(accent)) {
    const pair: AccentPair = [accent, accentFg && HEX.test(accentFg) ? accentFg : accent];
    raw.accent = { light: pair, dark: pair };
  }
  return normalizeTheme(raw);
}

/** 按文件名选解析方式 */
export function parseThemeFile(text: string, fileName: string): ThemePack | string {
  return /\.css$/i.test(fileName) ? parseThemeCss(text, fileName.split(/[\\/]/).pop()) : parseThemeJson(text);
}

/** 主题在 mode 外观下的主题色；没有自带的返回 null */
export function accentOf(p: ThemePack | undefined, mode: Mode): AccentPair | null {
  const a = p?.accent;
  if (!a) return null;
  if (typeof a === "string") return [...ACCENTS[a][mode]] as AccentPair;
  return a[mode];
}

/**
 * 要插进页面的样式。token 用 `:root:root:root` 提高优先级，盖过 app.css 里按外观分的那几组；
 * 主题不支持当前外观时返回空字符串（用默认配色）。
 */
export function themeCss(p: ThemePack | undefined, mode: Mode): string {
  if (!p || !supports(p, mode)) return "";
  const t = p[mode] ?? {};
  const decl = Object.entries(t).map(([k, v]) => `--${k}:${v};`).join("");
  return (decl ? `:root:root:root{${decl}}\n` : "") + (p.css ? p.css + "\n" : "");
}

/** 预览卡片用的颜色：主题自己的，缺的用默认主题补 */
export interface Swatch { bg: string; surface: string; line: string; fg: string; fg2: string; fg3: string; h: string; accent: string }
export function swatchOf(p: ThemePack | undefined, mode: Mode, fallbackAccent: string): Swatch {
  const t = { ...BASE[mode], ...((p && supports(p, mode) && p[mode]) || {}) };
  return {
    bg: t.bg, surface: t.surface, line: t.line, fg: t.fg, fg2: t["fg-2"], fg3: t["fg-3"], h: t["h-fg"] || t.fg,
    accent: accentOf(p, mode)?.[0] ?? fallbackAccent,
  };
}

/** 比较版本号 1.2.10 > 1.2.9；写得不规范的按 0 算 */
export function newerVersion(a = "0", b = "0"): boolean {
  const pa = a.split(".").map((x) => parseInt(x) || 0), pb = b.split(".").map((x) => parseInt(x) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d > 0;
  }
  return false;
}

/* ---------------- 主题市场的目录 ---------------- */
export interface MarketEntry {
  id: string; name: string; author?: string; version?: string; description?: string;
  /** 主题文件，相对目录的路径 */
  file: string;
  modes: Mode[];
  /** 不用下载整套就能画预览卡片 */
  swatch: Partial<Record<Mode, Swatch>>;
}
export interface MarketIndex { updated?: string; themes: MarketEntry[] }

export function parseIndex(text: string): MarketIndex | null {
  try {
    const raw = JSON.parse(text);
    if (!raw || !Array.isArray(raw.themes)) return null;
    const themes = (raw.themes as MarketEntry[]).filter((t) => t && typeof t.id === "string" && ID_RE.test(t.id) && typeof t.name === "string" && typeof t.file === "string" && /^[a-z0-9-]+\.(json|css)$/.test(t.file));
    return { updated: typeof raw.updated === "string" ? raw.updated : undefined, themes };
  } catch { return null; }
}

/** 由主题包生成目录里的一条（scripts/theme-index.mjs 和测试共用） */
export function entryOf(p: ThemePack, file: string): MarketEntry {
  const modes = modesOf(p);
  const swatch: MarketEntry["swatch"] = {};
  for (const m of modes) swatch[m] = swatchOf(p, m, ACCENTS.indigo[m][0]);
  return { id: p.id, name: p.name, author: p.author, version: p.version, description: p.description, file, modes, swatch };
}
