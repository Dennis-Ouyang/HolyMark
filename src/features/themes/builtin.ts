/**
 * 随应用附带、不能卸载的主题。主题市场里的其余主题在 public/themes/，装了以后存在本机（store.ts）。
 * 颜色的取法：底色和文字在同一个色相里拉开明度，次要文字逐级降灰；主题色浅色、深色各一对（主色、文字色）。
 *
 * 纸纹上常叠一层半透明的纸色：纹理图本身做得浓一些，主题里按需要压淡，不用为每种浓淡各生成一张图。
 * 带材质的几套（素笺、夜读、宣纸、雾面、终端）和第三方主题用的是同一种写法：颜色与材质 token、样式、纹理图片、选项、额外 CSS，
 * 界面代码里没有为哪一套写特例。纹理图片在 textures/，由 scripts/theme-textures.py 生成，可以无缝平铺。
 */
import type { ThemePack } from "../../lib/themes";
import linen from "./textures/linen.webp";
import paper from "./textures/paper.webp";
import paperDark from "./textures/paper-dark.webp";
import walnut from "./textures/walnut.webp";
import xuan from "./textures/xuan.webp";
import xuanDark from "./textures/xuan-dark.webp";
import dusk from "./textures/dusk.webp";
import dawn from "./textures/glass-dawn.webp";
import night from "./textures/glass-night.webp";

const SANS = `-apple-system,BlinkMacSystemFont,"Segoe UI Variable Text","Segoe UI","Inter","PingFang SC","Hiragino Sans GB","Microsoft YaHei UI","Microsoft YaHei",sans-serif`;
const SERIF = `"Source Han Serif SC","Noto Serif CJK SC","Noto Serif SC","Songti SC","STSong","SimSun",serif`;
const MONO = `"JetBrains Mono","SF Mono",Menlo,"Cascadia Mono",Consolas,"PingFang SC","Microsoft YaHei UI",monospace`;

/** 纸页 / 平铺：两套纸张主题共用的选项 */
const SHEET = { id: "sheet", label: "版面", hint: "纸页：正文垫在一张纸上；平铺：正文区整块是纸", type: "choice" as const, choices: [["paper", "纸页"], ["flat", "平铺"]] as [string, string][], default: "paper" };

export const BUILTIN: ThemePack[] = [
  { id: "default", name: "HolyMark", author: "HolyMark", description: "冷灰与靛蓝，安静、不抢正文" },
  {
    id: "suqian", name: "素笺", author: "HolyMark", version: "1.0.0", description: "亚麻桌面上一张有纸纹的稿纸，宋体正文",
    accent: { light: ["#3F5F86", "#34506F"], dark: ["#7E9CC4", "#B5C8E2"] },
    images: { linen, paper },
    style: { "f-head": SERIF, "f-body": SERIF, "head-w": "700", "head-ls": ".02em", "r-page": "3px", "page-pad": "48px", "page-top": "28px" },
    light: {
      desk: "var(--img-linen) 0 0 / 256px #ECE9E2", "main-bg": "var(--desk)", pane: "#F3F1EC", "pane-line": "#DDD8CD", "ribbon-bg": "rgb(246 244 239 / .9)",
      page: "linear-gradient(rgb(255 254 251 / .3), rgb(255 254 251 / .3)), var(--img-paper) 0 0 / 256px #FFFEFB", "page-sh": "0 0 0 1px rgb(60 50 30 / .06), 0 1px 2px rgb(60 50 30 / .06), 0 12px 32px rgb(60 50 30 / .10)",
      bg: "#F6F4EF", surface: "#F3F1EC", raised: "#FFFFFF", hover: "#EAE6DD", line: "#E2DED4", "line-2": "#D3CDBF",
      fg: "#2B2925", "fg-2": "#625D53", "fg-3": "#8E887C", "h-fg": "#22201C", link: "#3F5F86", "quote-line": "#D3CDBF", "code-bg": "#F4F1EA", tk: "#B0A99A",
      "note-bg": "rgb(63 95 134 / .11)", "seg-track": "#ECE8DF", "seg-thumb": "#FFFFFF",
    },
    options: [SHEET, { id: "desk", label: "桌面", type: "choice", choices: [["linen", "亚麻"], ["plain", "素色"]], default: "linen" }],
    css: `:root[data-o-sheet="flat"]{--page-pad:0px;--page-top:0px}
:root:root:root[data-o-sheet="flat"]{--page:none;--page-sh:none;--main-bg:linear-gradient(rgb(255 254 251 / .3), rgb(255 254 251 / .3)), var(--img-paper) 0 0 / 256px #FFFEFB}
:root:root:root[data-o-desk="plain"]{--desk:#ECE9E2}`,
  },
  {
    id: "yedu", name: "夜读", author: "HolyMark", version: "1.0.0", description: "胡桃木桌面上一张暖灰的纸，字是米色，夜里不刺眼",
    accent: { light: ["#A87A3C", "#8A6230"], dark: ["#C49A5A", "#D9B77E"] },
    images: { walnut, "paper-dark": paperDark },
    style: { "f-head": SERIF, "f-body": SERIF, "head-w": "700", "head-ls": ".02em", "r-page": "3px", "page-pad": "48px", "page-top": "28px" },
    dark: {
      desk: "var(--img-walnut) 0 0 / 512px #1B1713", "main-bg": "var(--desk)", pane: "#1F1A16", "pane-line": "#2E2620", "ribbon-bg": "rgb(31 26 22 / .94)",
      page: "linear-gradient(rgb(40 34 28 / .55), rgb(40 34 28 / .55)), var(--img-paper-dark) 0 0 / 256px #28221C", "page-sh": "0 0 0 1px rgb(0 0 0 / .35), 0 16px 44px rgb(0 0 0 / .5)",
      bg: "#221D18", surface: "#1F1A16", raised: "#302922", hover: "#352D25", line: "#3A3129", "line-2": "#4A3F33",
      fg: "#E3D9C8", "fg-2": "#B0A48F", "fg-3": "#8A7E69", "h-fg": "#EFE6D6", link: "#D2B07A", "quote-line": "#5A4B38", "code-bg": "#2E2721", tk: "#7A6D5A",
      "note-bg": "rgb(196 154 90 / .18)", "seg-track": "#1C1814", "seg-thumb": "#3A3229",
    },
    options: [SHEET, { id: "desk", label: "桌面", type: "choice", choices: [["walnut", "胡桃木"], ["plain", "素色"]], default: "walnut" }],
    css: `:root[data-o-sheet="flat"]{--page-pad:0px;--page-top:0px}
:root:root:root[data-o-sheet="flat"]{--page:none;--page-sh:none;--main-bg:linear-gradient(rgb(40 34 28 / .55), rgb(40 34 28 / .55)), var(--img-paper-dark) 0 0 / 256px #28221C}
:root:root:root[data-o-desk="plain"]{--desk:#1B1713}`,
  },
  {
    id: "xuanzhi", name: "宣纸", author: "HolyMark", version: "2.0.0", description: "整个窗口铺在宣纸上，界面字也用宋体，朱色只点在选中处",
    accent: { light: ["#A3493D", "#8E3B30"], dark: ["#D07A6A", "#E9B0A4"] },
    images: { xuan, "xuan-dark": xuanDark },
    style: { "f-ui": SERIF, "f-head": SERIF, "f-body": SERIF, "head-w": "600", "head-ls": ".1em", rs: ".45", "icon-stroke": "1.5" },
    light: {
      desk: "linear-gradient(rgb(242 237 226 / .42), rgb(242 237 226 / .42)), var(--img-xuan) 0 0 / 512px #EEE8DA", pane: "var(--desk)", "main-bg": "var(--desk)", "pane-line": "rgb(90 70 40 / .16)",
      bg: "#F2EDE2", surface: "#ECE6D8", raised: "#F8F4EA", hover: "rgb(90 70 40 / .07)", line: "rgb(90 70 40 / .15)", "line-2": "rgb(90 70 40 / .25)",
      fg: "#28231C", "fg-2": "#5E554A", "fg-3": "#857B6D", "h-fg": "#1E1A15", link: "#2F5D62", "quote-line": "rgb(163 73 61 / .35)", "code-bg": "rgb(90 70 40 / .06)", tk: "#A89D8A",
      "note-bg": "rgb(163 73 61 / .10)", "seg-track": "rgb(90 70 40 / .08)", "seg-thumb": "#F8F4EA",
    },
    dark: {
      desk: "linear-gradient(rgb(40 35 29 / .38), rgb(40 35 29 / .38)), var(--img-xuan-dark) 0 0 / 512px #28231D", pane: "var(--desk)", "main-bg": "var(--desk)", "pane-line": "rgb(240 225 200 / .10)",
      bg: "#26211B", surface: "#2A251F", raised: "#322C25", hover: "rgb(240 225 200 / .06)", line: "rgb(240 225 200 / .09)", "line-2": "rgb(240 225 200 / .16)",
      fg: "#E8E0D2", "fg-2": "#B5AA98", "fg-3": "#8C8271", "h-fg": "#F2EADC", link: "#8FC0C2", "quote-line": "rgb(208 122 106 / .4)", "code-bg": "rgb(240 225 200 / .05)", tk: "#706657",
      "note-bg": "rgb(208 122 106 / .16)", "seg-track": "rgb(0 0 0 / .2)", "seg-thumb": "#3A332B",
    },
    options: [
      { id: "texture", label: "纸纹", type: "choice", choices: [["full", "标准"], ["soft", "淡"], ["none", "无"]], default: "full" },
      { id: "uifont", label: "界面字体", hint: "正文字体在「设置 → 编辑器」里", type: "choice", choices: [["serif", "宋体"], ["sans", "黑体"]], default: "serif" },
    ],
    css: `:root:root:root[data-mode="light"][data-o-texture="soft"]{--desk:linear-gradient(rgb(242 237 226 / .7), rgb(242 237 226 / .7)), var(--img-xuan) 0 0 / 512px #EEE8DA}
:root:root:root[data-mode="dark"][data-o-texture="soft"]{--desk:linear-gradient(rgb(40 35 29 / .66), rgb(40 35 29 / .66)), var(--img-xuan-dark) 0 0 / 512px #28231D}
:root:root:root[data-mode="light"][data-o-texture="none"]{--desk:#EEE8DA}
:root:root:root[data-mode="dark"][data-o-texture="none"]{--desk:#28231D}
:root[data-o-uifont="sans"]{--f-ui:${SANS}}`,
  },
  {
    id: "wumian", name: "雾面", author: "HolyMark", version: "1.0.0", description: "整个窗口是一块磨砂玻璃，可以透出桌面，也可以垫一张图",
    accent: { light: ["#4E6A9E", "#3D5689"], dark: ["#8DA6D6", "#B9CAEB"] },
    images: { dusk },
    backdrop: { window: true, image: "dusk", custom: true },
    style: { rs: "1.25" },
    light: {
      desk: "linear-gradient(rgb(246 247 250 / var(--g-desk, .48)), rgb(246 247 250 / var(--g-desk, .48))), var(--backdrop)",
      pane: "rgb(255 255 255 / var(--g-pane, .29))", "main-bg": "rgb(255 255 255 / var(--g-main, .34))", "pane-line": "rgb(30 40 70 / .10)",
      bg: "#F4F6FA", surface: "#EEF1F6", raised: "#FFFFFF", hover: "rgb(30 40 70 / .06)", line: "rgb(30 40 70 / .11)", "line-2": "rgb(30 40 70 / .18)",
      fg: "#1C212C", "fg-2": "#454C5E", "fg-3": "#636A7E", "h-fg": "#151A24", link: "#3D5689", "quote-line": "rgb(30 40 70 / .2)", "code-bg": "rgb(30 40 70 / .05)", tk: "#8A90A0",
      "note-bg": "rgb(78 106 158 / .16)", "seg-track": "rgb(30 40 70 / .07)", "seg-thumb": "#FFFFFF",
    },
    dark: {
      desk: "linear-gradient(rgb(16 18 24 / var(--g-desk, .48)), rgb(16 18 24 / var(--g-desk, .48))), var(--backdrop)",
      pane: "rgb(10 12 16 / var(--g-pane, .29))", "main-bg": "rgb(10 12 16 / var(--g-main, .34))", "pane-line": "rgb(255 255 255 / .08)",
      bg: "#1A1D24", surface: "#1F232B", raised: "#262A33", hover: "rgb(255 255 255 / .07)", line: "rgb(255 255 255 / .09)", "line-2": "rgb(255 255 255 / .15)",
      fg: "#ECEEF2", "fg-2": "#B8BEC9", "fg-3": "#9CA3B1", "h-fg": "#F5F6F8", link: "#A9BEE6", "quote-line": "rgb(255 255 255 / .18)", "code-bg": "rgb(255 255 255 / .05)", tk: "#7D8494",
      "note-bg": "rgb(141 166 214 / .2)", "seg-track": "rgb(0 0 0 / .25)", "seg-thumb": "rgb(255 255 255 / .14)",
    },
    options: [
      { id: "glass", label: "玻璃", hint: "跟随系统：白天浅色，晚上深色", type: "choice", choices: [["system", "跟随系统"], ["dark", "深色"], ["light", "浅色"]], default: "system", mode: { system: "system", dark: "dark", light: "light" } },
      { id: "clear", label: "通透", hint: "越通透，后面的东西越清楚；太通透时字会不好认", type: "range", min: 0, max: 90, step: 5, unit: "%", default: "60" },
      { id: "panels", label: "面板", hint: "整体：一整块玻璃；分块：两侧栏和正文区各自浮起", type: "choice", choices: [["whole", "整体"], ["split", "分块"]], default: "whole" },
    ],
    // 玻璃色的不透明度由「通透」滑块（--o-clear，0–90）换算：桌面一层 (1 − 通透) × .8，侧栏、正文区各再叠桌面那层的 .6、.7 倍。
    // 深色玻璃上的正文对比度（实算）：垫主题壁纸这类中等明度的背景时，通透 60% 约 10:1、90% 约 7:1；
    // 后面是大片纯白时，60% 约 2.8:1，拉到 40% 及以下才过 4.5:1。默认 60% 以通透为先，背景很亮时往回拉。
    // 透出桌面时系统的毛玻璃自己已经带了底色和足够的对比度，页面只补一层很薄的纯白（深色是纯黑）：
    // 半透明的中性灰叠在彩色上只会降饱和、压对比，叠得越多越像蒙了一层灰，所以这时不用带蓝的灰，侧栏也不再单独叠一层，
    // 只有正文区再薄薄地提亮（压暗）一点，让版心和两侧分得开。
    css: `:root{--g-desk:calc((1 - var(--o-clear, 60) / 100) * .8 * var(--g-k, 1));--g-pane:calc(var(--g-desk) * .6);--g-main:calc(var(--g-desk) * .7)}
:root[data-native]{--g-k:.35}
:root:root:root[data-native][data-mode="light"]{--desk:rgb(255 255 255 / var(--g-desk));--pane:transparent;--main-bg:rgb(255 255 255 / var(--g-main))}
:root:root:root[data-native][data-mode="dark"]{--desk:rgb(0 0 0 / var(--g-desk));--pane:transparent;--main-bg:rgb(0 0 0 / var(--g-main))}
:root:root:root[data-native][data-mode="light"][data-o-panels="split"]{--pane:rgb(255 255 255 / var(--g-main))}
:root:root:root[data-native][data-mode="dark"][data-o-panels="split"]{--pane:rgb(0 0 0 / var(--g-main))}
:root[data-o-panels="split"]{--gap:10px;--r-panel:14px}
:root:root:root[data-o-panels="split"]{--pane-line:transparent;--panel-sh:inset 0 0 0 1px rgb(255 255 255 / .12), 0 10px 30px rgb(0 0 0 / .2)}
:root:root:root[data-mode="light"][data-o-panels="split"]{--panel-sh:inset 0 0 0 1px rgb(255 255 255 / .6), 0 10px 30px rgb(30 40 70 / .1)}`,
  },
  {
    // 液态玻璃：唯一一套换控件的主题（kit: "glass"）。颜色、材质在这里；控件和面板的结构在 src/features/glass/。
    // 按 Liquid Glass UI 的整屏规矩：玻璃只给控件，面板是普通的半透明板子，浮在一张有色彩的壁纸上，清透的玻璃才有东西可折射。
    id: "liquid", name: "液态玻璃", author: "HolyMark", version: "0.1.0", description: "实验性：浮在壁纸上的按钮是会折射的清透玻璃，标签、分段、开关和滑块会形变",
    kit: "glass",
    accent: { light: ["#0A7CFF", "#0062D6"], dark: ["#3D9BFF", "#9CCBFF"] },
    images: { dawn, night },
    backdrop: { window: true, image: "dawn", custom: true },
    style: { rs: "1.6", gap: "12px", "r-panel": "22px", blur: "blur(30px) saturate(1.8)" },
    light: {
      desk: "var(--backdrop)", bar: "transparent", "ribbon-bg": "transparent",
      pane: "rgb(255 255 255 / .40)", "main-bg": "rgb(255 255 255 / .70)", "pane-line": "transparent",
      "panel-sh": "0 12px 32px rgb(40 30 60 / .10)", rim: "inset 0 0 0 1px rgb(255 255 255 / .65)",
      bg: "rgb(250 250 252 / .62)", surface: "rgb(255 255 255 / .45)", raised: "rgb(255 255 255 / .78)", hover: "rgb(20 20 40 / .05)",
      line: "rgb(20 20 40 / .08)", "line-2": "rgb(20 20 40 / .14)",
      fg: "#24262F", "fg-2": "#474B58", "fg-3": "#656A79", "h-fg": "#1B1D25", "quote-line": "rgb(20 20 40 / .18)", tk: "#7C8190",
      "code-bg": "rgb(255 255 255 / .55)", "seg-track": "rgb(20 20 40 / .05)", "seg-thumb": "#FFFFFF", scrim: "rgb(20 16 40 / .18)",
      pop: "inset 0 0 0 1px rgb(255 255 255 / .7), 0 24px 60px -12px rgb(40 30 70 / .28)",
      float: "inset 0 0 0 .5px rgb(255 255 255 / .7), 0 10px 30px -6px rgb(40 30 70 / .22)",
    },
    dark: {
      desk: "var(--backdrop)", bar: "transparent", "ribbon-bg": "transparent",
      pane: "rgb(14 14 26 / .42)", "main-bg": "rgb(12 12 22 / .66)", "pane-line": "transparent",
      "panel-sh": "0 12px 32px rgb(0 0 0 / .30)", rim: "inset 0 0 0 1px rgb(255 255 255 / .10)",
      bg: "rgb(24 24 36 / .62)", surface: "rgb(255 255 255 / .06)", raised: "rgb(30 30 46 / .78)", hover: "rgb(255 255 255 / .07)",
      line: "rgb(255 255 255 / .09)", "line-2": "rgb(255 255 255 / .16)",
      fg: "#EEF0F6", "fg-2": "#C0C4D0", "fg-3": "#9AA0B0", "h-fg": "#FFFFFF", "quote-line": "rgb(255 255 255 / .22)", tk: "#7E8496",
      "code-bg": "rgb(0 0 0 / .25)", "seg-track": "rgb(255 255 255 / .08)", "seg-thumb": "rgb(255 255 255 / .16)", scrim: "rgb(0 0 0 / .35)",
      pop: "inset 0 0 0 1px rgb(255 255 255 / .12), 0 24px 60px -12px rgb(0 0 0 / .6)",
      float: "inset 0 0 0 .5px rgb(255 255 255 / .14), 0 10px 30px -6px rgb(0 0 0 / .5)",
    },
    // 深色用「夜」那张壁纸（用户选了自己的图或透出桌面时不换）
    css: `:root:root[data-mode="dark"][data-backdrop="image"]{--backdrop:var(--img-night) center / cover no-repeat}`,
  },
  {
    id: "zhongduan", name: "终端", author: "HolyMark", version: "1.0.0", description: "冷灰深底、淡网格、等宽界面字，直角细线",
    accent: { light: ["#3D7F78", "#2F6660"], dark: ["#6AA7A0", "#8CC4BD"] },
    style: { "f-ui": MONO, "f-head": MONO, "head-w": "600", "head-ls": "0", rs: ".35", "icon-stroke": "1.5" },
    dark: {
      desk: "linear-gradient(rgb(140 170 200 / .045) 1px, transparent 1px) 0 0 / 24px 24px, linear-gradient(90deg, rgb(140 170 200 / .045) 1px, transparent 1px) 0 0 / 24px 24px, #111418",
      "main-bg": "var(--desk)", pane: "#13171B", "pane-line": "#22282F", bar: "#13171B", "ribbon-bg": "#13171B",
      bg: "#14181D", surface: "#13171B", raised: "#1A1F25", hover: "#1E242B", line: "#252C34", "line-2": "#323B45",
      fg: "#C9D0D7", "fg-2": "#8E98A3", "fg-3": "#6B7580", "h-fg": "#DDE3E8", link: "#7FB5AE", "quote-line": "#323B45", "code-bg": "#0F1215", tk: "#4C5661",
      "note-bg": "rgb(106 167 160 / .16)", "seg-track": "#0F1215", "seg-thumb": "#262E37",
    },
    options: [
      { id: "grid", label: "网格", type: "toggle", default: "on" },
      { id: "uifont", label: "界面字体", type: "choice", choices: [["mono", "等宽"], ["sans", "黑体"]], default: "mono" },
    ],
    css: `:root:root:root[data-o-grid="off"]{--desk:#111418}
:root[data-o-uifont="sans"]{--f-ui:${SANS};--f-head:${SANS}}`,
  },
  {
    id: "sumo", name: "素墨", author: "HolyMark", version: "1.0.0", description: "只有黑白灰，对比更强，适合校对",
    accent: "graphite",
    light: {
      bg: "#FFFFFF", surface: "#F7F7F7", raised: "#FFFFFF", hover: "#EFEFEF", line: "#E5E5E5", "line-2": "#D4D4D4",
      fg: "#111111", "fg-2": "#4D4D4D", "fg-3": "#808080", "h-fg": "#000000", "quote-line": "#BDBDBD", "code-bg": "#F5F5F5", tk: "#A3A3A3",
      "seg-track": "#EDEDED", "seg-thumb": "#FFFFFF",
    },
    dark: {
      bg: "#0B0B0B", surface: "#121212", raised: "#181818", hover: "#1F1F1F", line: "#242424", "line-2": "#303030",
      fg: "#EDEDED", "fg-2": "#A8A8A8", "fg-3": "#6E6E6E", "h-fg": "#FFFFFF", "quote-line": "#3D3D3D", "code-bg": "#101010", tk: "#5C5C5C",
      "seg-track": "#121212", "seg-thumb": "#2E2E2E",
    },
  },
];
export const BUILTIN_IDS = new Set(BUILTIN.map((t) => t.id));
