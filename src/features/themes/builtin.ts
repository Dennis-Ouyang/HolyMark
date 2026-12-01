/**
 * 随应用附带、不能卸载的主题。主题市场里的其余主题在 public/themes/，装了以后存在本机（store.ts）。
 * 颜色的取法：底色和文字在同一个色相里拉开明度，次要文字逐级降灰；主题色浅色、深色各一对（主色、文字色）。
 */
import type { ThemePack } from "../../lib/themes";

export const BUILTIN: ThemePack[] = [
  { id: "default", name: "HolyMark", author: "HolyMark", description: "冷灰与靛蓝，安静、不抢正文" },
  {
    id: "xuanzhi", name: "宣纸", author: "HolyMark", version: "1.0.0", description: "暖白纸色配赭石，深色是灯下的旧纸",
    accent: { light: ["#A0612F", "#82491F"], dark: ["#D49A62", "#EBC9A2"] },
    light: {
      bg: "#FBF8F1", surface: "#F4EFE4", raised: "#FFFDF8", hover: "#EDE7DA", line: "#E6DECD", "line-2": "#D9CFBA",
      fg: "#2B2620", "fg-2": "#6B6152", "fg-3": "#9A8F7E", "h-fg": "#3A2E22", "quote-line": "#D9C9A8", "code-bg": "#F3EDE0", tk: "#B3A68F",
      "seg-track": "#EEE7D8", "seg-thumb": "#FFFDF8",
    },
    dark: {
      bg: "#1A1713", surface: "#1F1B16", raised: "#26211B", hover: "#2C2620", line: "#322B23", "line-2": "#3E362C",
      fg: "#E8E1D3", "fg-2": "#B3A895", "fg-3": "#7D7364", "h-fg": "#F0E6D2", "quote-line": "#4A3F31", "code-bg": "#1D1915", tk: "#6E6455",
      "seg-track": "#1E1A15", "seg-thumb": "#3A3229",
    },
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
