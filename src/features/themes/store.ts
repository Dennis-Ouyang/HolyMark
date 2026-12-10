/**
 * 装在这台电脑上的主题（主题市场下载的、自己导入的），存在 localStorage。
 * 随应用附带的主题在 builtin.ts，不在这里，也不能卸载。
 */
import { useSyncExternalStore } from "react";
import { normalizeTheme, type ThemePack } from "../../lib/themes";
import { BUILTIN, BUILTIN_IDS } from "./builtin";

const KEY = "holymark-themes";
let installed: ThemePack[] = load();
let all: ThemePack[] = [...BUILTIN, ...installed];
const subs = new Set<() => void>();

function load(): ThemePack[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    return raw.map((x) => normalizeTheme(x)).filter((t): t is ThemePack => typeof t !== "string" && !BUILTIN_IDS.has(t.id));
  } catch { return []; }
}
function commit(next: ThemePack[]) {
  installed = next;
  all = [...BUILTIN, ...installed];
  try { localStorage.setItem(KEY, JSON.stringify(installed)); } catch { /* 隐私模式下只在这次打开时有效 */ }
  subs.forEach((f) => f());
}

export const isBuiltin = (id: string) => BUILTIN_IDS.has(id);
export const allThemes = () => all;
export const findTheme = (id: string): ThemePack | undefined => all.find((t) => t.id === id);

/** 装上或更新（同一个 id 覆盖，位置不变）；随应用附带的主题不能被覆盖 */
export function installTheme(p: ThemePack): "added" | "updated" | "builtin" {
  if (BUILTIN_IDS.has(p.id)) return "builtin";
  const i = installed.findIndex((t) => t.id === p.id);
  commit(i < 0 ? [...installed, p] : installed.map((t, j) => (j === i ? p : t)));
  return i < 0 ? "added" : "updated";
}

/** 卸载，返回原来的样子和位置，给「撤销」用 */
export function removeTheme(id: string): { pack: ThemePack; index: number } | null {
  const index = installed.findIndex((t) => t.id === id);
  if (index < 0) return null;
  const pack = installed[index];
  commit(installed.filter((t) => t.id !== id));
  return { pack, index };
}
export function restoreTheme(r: { pack: ThemePack; index: number }) {
  const next = installed.filter((t) => t.id !== r.pack.id);
  next.splice(Math.min(r.index, next.length), 0, r.pack);
  commit(next);
}

function subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; }
/** 所有主题（附带的在前），装上、卸载时重绘 */
export function useThemes(): ThemePack[] {
  return useSyncExternalStore(subscribe, allThemes, allThemes);
}
