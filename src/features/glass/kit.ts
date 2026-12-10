/**
 * 当前的界面套件（主题的 kit 字段）。paintTheme 在换主题时写进来，组件用 useKit() 决定画自己的控件还是液态玻璃控件。
 * 和根元素的 data-kit 同步：CSS 看 data-kit，React 看这里。
 */
import { useSyncExternalStore } from "react";
import type { Kit } from "../../lib/themes";

let kit: Kit | null = null;
const listeners = new Set<() => void>();

export function setKit(k: Kit | null) {
  if (k === kit) return;
  kit = k;
  listeners.forEach((f) => f());
}

export const kitNow = () => kit;

export function useKit(): Kit | null {
  return useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => kit, () => null);
}

/** 液态玻璃套件开着 */
export const useGlass = () => useKit() === "glass";
