/**
 * 主题包（纯函数，不碰 DOM）：解析、校验、生成要插进页面的样式。
 *
 * 一套主题 = 浅色、深色两组颜色与材质 token（可以只给一组）+ 两种外观共用的样式（字体、圆角、间距）
 * + 纹理图片 + 主题自己的选项 + 可选的主题色 + 可选的额外 CSS。界面结构和交互不归主题管，主题只换这些变量。
 * - token 只认白名单里的名字，值不能带 url()、花括号、分号；要用图片就写 var(--img-名字)，图片放在 images 里；
 * - images 只收 data: 内嵌的 png / jpeg / webp（随应用附带的主题可以用打包进来的地址）；
 * - options 是主题自己的设置项（单选、开关），选的值写在根元素的 data-o-<id> 上，主题的额外 CSS 按它改变量；
 * - backdrop 声明这套主题的底是一张图或者透出桌面（窗口半透明），应用会补上「背景」选项；
 * - kit 声明这套主题换的不只是颜色，而是整套界面控件（目前只有 "glass"：液态玻璃，见 src/features/glass/）；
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
  /** 两种外观共用的样式：字体、圆角、间距、图标线宽（见 STYLE_KEYS） */
  style?: Tokens;
  /** 纹理图片：名字 → 地址。token 里用 var(--img-名字) 引用 */
  images?: Record<string, string>;
  /** 主题自己的设置项，显示在「设置 → 主题」里 */
  options?: ThemeOption[];
  /** 底是一张图还是透出桌面；有它时应用会补上「背景」选项 */
  backdrop?: Backdrop;
  /** 额外 CSS（两种外观都生效；要分开写用 :root[data-mode="dark"] 开头的选择器） */
  css?: string;
  /**
   * 界面套件：换上这套主题时连控件一起换。"glass" = 液态玻璃（按钮、分段、开关、滑块、菜单、对话框都换成 WebGL 画的玻璃）。
   * 不写就是 HolyMark 自己的控件，主题只换 token。写在根元素的 data-kit 上。
   */
  kit?: Kit;
}

export type Kit = "glass";
export const KITS: readonly Kit[] = ["glass"];

/**
 * 主题选项：单选（choices）、开关（toggle，值是 "on" / "off"）或滑块（range，值是数字的字符串）。
 * 值写在根元素的 data-o-<id> 上；滑块的值另外写成 CSS 变量 --o-<id>（纯数字），主题 CSS 里用 calc() 换算。
 */
export interface ThemeOption {
  id: string;
  label: string;
  hint?: string;
  type: "choice" | "toggle" | "range";
  /** 单选的选项：[值, 显示的名字] */
  choices?: [string, string][];
  /** 滑块的范围、步长和单位（单位只用来显示，比如 "%"） */
  min?: number; max?: number; step?: number; unit?: string;
  default: string;
  /** 选了某个值时固定用哪种外观（比如「深色玻璃」→ dark，「跟随系统」→ system）；没写的值跟着「外观」设置走 */
  mode?: Record<string, Mode | "system">;
}

export interface Backdrop {
  /** 能不能透出桌面（窗口半透明加系统的模糊材质）；只在 macOS、Windows 的桌面版里生效 */
  window?: boolean;
  /** 默认的背景图，images 里的名字 */
  image?: string;
  /** 允许用户换成自己的图片 */
  custom?: boolean;
}

/** 应用替有 backdrop 的主题补上的选项，id 是保留的 */
export const BACKDROP_OPT = "backdrop";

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
  // 材质：窗口底（桌面）、两侧栏、正文区、标题栏和状态栏、功能区、纸页，以及它们的分隔线和阴影
  "desk", "pane", "pane-line", "main-bg", "bar", "ribbon-bg", "page", "page-line", "page-sh", "panel-sh", "rim",
] as const;
const TOKEN_SET = new Set<string>(TOKENS);

/**
 * 两种外观共用的样式（不带 --）：
 * - f-ui / f-head / f-body：界面、标题、正文字体（标题和正文字体只是推荐，用户在设置里选过的优先）；
 * - head-w / head-ls：正文标题的字重和字距；
 * - rs：圆角倍数（1 = 默认，0.3 很方，1.5 很圆）；r-panel / r-page：面板、纸页的圆角；
 * - gap：两侧栏、正文区之间的缝（0 = 连成一整块）；page-pad / page-top：纸页左右多出的边、离顶部的距离；
 * - blur：面板的背景模糊（backdrop-filter 的写法，比如 blur(24px) saturate(1.3)）；icon-stroke：图标线宽。
 */
export const STYLE_KEYS = ["f-ui", "f-head", "f-body", "head-w", "head-ls", "rs", "r-panel", "r-page", "gap", "page-pad", "page-top", "blur", "icon-stroke"] as const;
const STYLE_SET = new Set<string>(STYLE_KEYS);
const BLUR_RE = /^(none|((blur|saturate|brightness|contrast)\(\s*[\d.]+(px|%)?\s*\)\s*)+)$/;
const OPT_ID = /^[a-z][a-z0-9-]{0,23}$/;
const OPT_VAL = /^[a-z0-9][a-z0-9-]{0,23}$/;
const IMG_RE = /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i;
const MAX_IMG = 1.5 * 1024 * 1024;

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

function cleanStyle(t: unknown): Tokens | undefined {
  if (!t || typeof t !== "object" || Array.isArray(t)) return undefined;
  const out: Tokens = {};
  for (const [k0, v] of Object.entries(t as Record<string, unknown>)) {
    const k = k0.replace(/^--/, "");
    const val = cleanValue(typeof v === "number" ? String(v) : v);
    if (!STYLE_SET.has(k) || !val) continue;
    if (k === "blur" && !BLUR_RE.test(val)) continue;
    out[k] = val;
  }
  return Object.keys(out).length ? out : undefined;
}

/** 纹理图片：只收 data: 内嵌的 png / jpeg / webp，每张不超过 1.5 MB */
function cleanImages(t: unknown, trusted = false): Record<string, string> | undefined {
  if (!t || typeof t !== "object" || Array.isArray(t)) return undefined;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(t as Record<string, unknown>)) {
    if (!OPT_ID.test(k) || typeof v !== "string") continue;
    if (IMG_RE.test(v) && v.length <= MAX_IMG * 1.37) out[k] = v;
    else if (trusted && /^(\/|\.\/|blob:|https?:\/\/(localhost|tauri\.localhost|asset\.localhost))[^"'()\s]*$/.test(v)) out[k] = v;
  }
  return Object.keys(out).length ? out : undefined;
}

function cleanOptions(t: unknown): ThemeOption[] | undefined {
  if (!Array.isArray(t)) return undefined;
  const out: ThemeOption[] = [];
  const seen = new Set<string>([BACKDROP_OPT]);
  for (const o of t.slice(0, 8)) {
    if (!o || typeof o !== "object") continue;
    const r = o as Record<string, unknown>;
    const id = typeof r.id === "string" ? r.id : "", label = typeof r.label === "string" ? r.label.trim().slice(0, 16) : "";
    if (!OPT_ID.test(id) || seen.has(id) || !label) continue;
    const hint = typeof r.hint === "string" && r.hint.trim() ? r.hint.trim().slice(0, 60) : undefined;
    if (r.type === "toggle") {
      out.push({ id, label, ...(hint ? { hint } : {}), type: "toggle", default: r.default === "on" || r.default === true ? "on" : "off" });
    } else if (r.type === "range") {
      const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(-10000, Math.min(10000, v)) : d);
      const min = num(r.min, 0), max = num(r.max, 100), step = num(r.step, 1);
      if (!(max > min) || !(step > 0)) continue;
      const unit = typeof r.unit === "string" && r.unit.trim() ? r.unit.trim().slice(0, 4) : undefined;
      const def = snapRange(num(typeof r.default === "string" ? parseFloat(r.default) : r.default, min), min, max, step);
      out.push({ id, label, ...(hint ? { hint } : {}), type: "range", min, max, step, ...(unit ? { unit } : {}), default: String(def) });
    } else {
      const choices = Array.isArray(r.choices) ? (r.choices as unknown[]).filter((c): c is [string, string] => Array.isArray(c) && c.length === 2 && typeof c[0] === "string" && OPT_VAL.test(c[0]) && typeof c[1] === "string" && !!c[1].trim()).slice(0, 5).map(([v, l]) => [v, l.trim().slice(0, 8)] as [string, string]) : [];
      if (choices.length < 2) continue;
      const def = typeof r.default === "string" && choices.some((c) => c[0] === r.default) ? r.default : choices[0][0];
      const mode: Record<string, Mode | "system"> = {};
      if (r.mode && typeof r.mode === "object") for (const [v, m] of Object.entries(r.mode as Record<string, unknown>)) if ((m === "light" || m === "dark" || m === "system") && choices.some((c) => c[0] === v)) mode[v] = m;
      out.push({ id, label, ...(hint ? { hint } : {}), type: "choice", choices, default: def, ...(Object.keys(mode).length ? { mode } : {}) });
    }
    seen.add(id);
  }
  return out.length ? out : undefined;
}

/** 滑块的值：夹在范围里、对齐到步长，去掉浮点误差 */
export function snapRange(v: number, min: number, max: number, step: number): number {
  const n = Math.round((Math.max(min, Math.min(max, v)) - min) / step) * step + min;
  return Math.round(Math.min(max, n) * 1e6) / 1e6;
}

function cleanBackdrop(t: unknown, images: Record<string, string> | undefined): Backdrop | undefined {
  if (!t || typeof t !== "object" || Array.isArray(t)) return undefined;
  const r = t as Record<string, unknown>;
  const b: Backdrop = {};
  if (r.window === true) b.window = true;
  if (typeof r.image === "string" && images?.[r.image]) b.image = r.image;
  if (r.custom === true) b.custom = true;
  return b.window || b.image || b.custom ? b : undefined;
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
export function normalizeTheme(raw: unknown, trusted = false): ThemePack | string {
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
    style: cleanStyle(r.style), images: cleanImages(r.images, trusted), options: cleanOptions(r.options),
    css: typeof r.css === "string" && r.css.trim() ? sanitizeCss(r.css) : undefined,
  };
  p.backdrop = cleanBackdrop(r.backdrop, p.images);
  if (KITS.includes(r.kit as Kit)) p.kit = r.kit as Kit;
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
  // 样式和图片用 html:root（比 :root 高一点），主题的额外 CSS 里用 :root[data-o-…] 就能按选项改掉它们
  const style = Object.entries(p.style ?? {}).map(([k, v]) => `--${k}:${v};`).join("")
    + Object.entries(p.images ?? {}).map(([k, v]) => `--img-${k}:url("${v}");`).join("");
  return (style ? `html:root{${style}}\n` : "") + (decl ? `:root:root:root{${decl}}\n` : "") + (p.css ? p.css + "\n" : "");
}

/** 主题的全部选项：有 backdrop 时在前面补上「背景」；native 表示这台电脑能透出桌面 */
export function optionsOf(p: ThemePack | undefined, native: boolean): ThemeOption[] {
  if (!p) return [];
  const out: ThemeOption[] = [];
  const b = p.backdrop;
  if (b) {
    const ch: [string, string][] = [];
    if (b.window && native && !p.kit) ch.push(["window", "透出桌面"]);
    if (b.image) ch.push(["image", "主题壁纸"]);
    if (b.custom) ch.push(["custom", "我的图片"]);
    // 换控件的主题（液态玻璃）默认垫壁纸、透出桌面排最后：玻璃靠给页面拍照来折射，拍不到窗口后面的桌面，
    // 透出桌面时按钮只能退回磨砂的样子
    if (b.window && native && p.kit) ch.push(["window", "透出桌面"]);
    const hint = ch[0][0] === "window" ? "透出桌面时，窗口后面的内容隔着毛玻璃隐约可见"
      : p.kit && ch.some((c) => c[0] === "window") ? "玻璃要折射后面的图才好看；透出桌面时按钮退回磨砂的样子" : "垫在玻璃后面的图，先模糊再透上来";
    if (ch.length > 1) out.push({ id: BACKDROP_OPT, label: "背景", hint, type: "choice", choices: ch, default: ch[0][0] });
  }
  return out.concat(p.options ?? []);
}

/**
 * 选项固定的外观（比如选了「深色玻璃」；「跟随系统」按 sysDark 定）；没有就返回 null，跟着「外观」设置走。
 * 主题不支持那种外观时也返回 null。
 */
export function forcedMode(p: ThemePack | undefined, values: Record<string, string>, native: boolean, sysDark = false): Mode | null {
  if (!p) return null;
  for (const o of optionsOf(p, native)) {
    const v = o.mode?.[values[o.id]];
    const m: Mode | undefined = v === "system" ? (sysDark ? "dark" : "light") : v;
    if (m && supports(p, m)) return m;
  }
  return null;
}

/** 选项的当前值：存着的值不在选项里（比如主题更新后删了）就用默认值 */
export function optionValues(p: ThemePack | undefined, saved: Record<string, string> | undefined, native: boolean): Record<string, string> {
  const out: Record<string, string> = {};
  for (const o of optionsOf(p, native)) {
    const v = saved?.[o.id];
    if (o.type === "range") {
      const n = v === undefined ? NaN : parseFloat(v);
      out[o.id] = Number.isFinite(n) ? String(snapRange(n, o.min!, o.max!, o.step!)) : o.default;
      continue;
    }
    const ok = o.type === "toggle" ? v === "on" || v === "off" : !!o.choices?.some((c) => c[0] === v);
    out[o.id] = ok ? v! : o.default;
  }
  return out;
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

/**
 * 预览卡片上的材质：桌面、侧栏、正文区三层的 background 写法。主题图片换成真实地址，var(--backdrop) 换成主题壁纸，
 * var(--desk) 当作透明（那一层直接露出卡片底下的桌面）。没有材质的主题返回 null，卡片只用颜色。
 */
export interface Layers { desk?: string; pane?: string; main?: string; sheet?: boolean }
export function previewLayers(p: ThemePack | undefined, mode: Mode): Layers | null {
  if (!p || !supports(p, mode)) return null;
  const t = p[mode] ?? {};
  if (!t.desk && !t.pane && !t.page && !t["main-bg"]) return null;
  const img = (k: string) => p.images?.[k];
  const bd = p.backdrop?.image && img(p.backdrop.image);
  const fix = (v?: string) => v && v
    .replace(/var\(--img-([a-z0-9-]+)\)/g, (_, k) => (img(k) ? `url("${img(k)}")` : "none"))
    .replace(/var\(--backdrop\)/g, bd ? `url("${bd}") center / cover` : "transparent")
    .replace(/var\(--desk\)/g, "transparent")
    // 卡片比窗口小得多，纹理的平铺尺寸减半，看上去比例才对
    .replace(/\/ (\d+)px/g, (_, n) => `/ ${Math.round(+n / 2)}px`);
  const page = t.page && t.page !== "none" ? t.page : undefined;
  return { desk: fix(t.desk), pane: fix(t.pane), main: fix(page ?? t["main-bg"]), sheet: !!page };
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
