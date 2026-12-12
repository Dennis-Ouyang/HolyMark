/**
 * 当前的界面套件（主题的 kit 字段）、外观和主题色。paintTheme 换主题时写进来，
 * 组件用 useKit() / useGlass() 决定画自己的控件还是液态玻璃控件；玻璃控件要的外观（theme）和颜色（color）也从这里取。
 * 和根元素的 data-kit 同步：CSS 看 data-kit，React 看这里。
 */
import { useSyncExternalStore } from "react";
import type { Kit, Mode } from "../../lib/themes";

interface KitState { kit: Kit | null; mode: Mode; accent: string; customBackdrop: boolean }
let state: KitState = { kit: null, mode: "light", accent: "#5A62DE", customBackdrop: false };
const listeners = new Set<() => void>();

export function setKit(kit: Kit | null, mode: Mode, accent: string, customBackdrop: boolean) {
  if (kit === state.kit && mode === state.mode && accent === state.accent && customBackdrop === state.customBackdrop) return;
  state = { kit, mode, accent, customBackdrop };
  listeners.forEach((f) => f());
}

export const kitNow = () => state.kit;

const sub = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export function useKitState(): KitState {
  return useSyncExternalStore(sub, () => state, () => state);
}
export const useKit = () => useKitState().kit;

/** 液态玻璃套件开着 */
export const useGlass = () => useKitState().kit === "glass";

/** 自选照片可能很大。避免每个控件为折射反复截取页面，保留 CSS 磨砂和选中高亮。 */
export function useGlassEffects() {
  const { kit, customBackdrop } = useKitState();
  return kit === "glass" && !customBackdrop;
}
