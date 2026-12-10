/**
 * 主题的「背景」：透出桌面（窗口半透明 + 系统的毛玻璃材质）、主题自带的壁纸、用户自己的图片。
 * - 透出桌面只在 macOS、Windows 的桌面版里有：窗口在 tauri.conf 里是透明的，平时页面自己画不透明的底，
 *   选了这一项才把页面的底换成半透明的玻璃色，再请系统在窗口后面铺一层模糊材质（macOS 的侧栏材质、Windows 的亚克力）；
 * - 用户的图片缩到长边 2400px 以内、存成 JPEG，放在 localStorage（只在这台电脑上），不写进主题。
 */
import { useSyncExternalStore } from "react";
import { isMac, isWindows } from "../../lib/platform";
import type { Mode } from "../../lib/themes";

const inTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
/** 这台电脑能不能透出桌面 */
export const NATIVE_GLASS = inTauri && (isMac || isWindows);

/* ---------------- 用户自己的背景图 ---------------- */
const KEY = "holymark-backdrop";
let custom: string | null = (() => { try { return localStorage.getItem(KEY); } catch { return null; } })();
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export const customBackdrop = () => custom;
export function useCustomBackdrop(): string | null {
  return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, customBackdrop, customBackdrop);
}

/** 换成别的图（null 是去掉）。存不下（localStorage 满了）时抛出给人看的原因 */
export function setCustomBackdrop(url: string | null) {
  try {
    if (url) localStorage.setItem(KEY, url); else localStorage.removeItem(KEY);
  } catch {
    throw new Error("这张图片存不下，换一张小一点的试试");
  }
  custom = url;
  emit();
}

/** 把用户选的图片缩到长边 2400px 以内，转成 JPEG 的 data: 地址 */
export async function shrinkImage(file: Blob, maxSide = 2400): Promise<string> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  c.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  return c.toDataURL("image/jpeg", 0.85);
}

/* ---------------- 系统的毛玻璃材质 ---------------- */
let glassOn = false;
let pending: Promise<void> = Promise.resolve();

/**
 * 打开或关掉窗口后面的毛玻璃。按顺序排队执行，免得快速切换时前后颠倒。
 * macOS 用侧栏材质（Sidebar，访达、备忘录侧栏的那种），并把窗口外观设成和文字一致，材质跟着外观变浅或变深；Windows 用亚克力。
 * 不用窗口底材质（UnderWindowBackground）和 HUD 材质：前者自带一层偏灰、近乎不透明的底，后者把背后压暗，两者看上去都像蒙了一层灰；
 * 侧栏材质通透，还会提一点背后颜色的饱和度。
 */
export function setWindowGlass(on: boolean, mode: Mode) {
  if (!NATIVE_GLASS || (!on && !glassOn)) return;
  pending = pending.then(async () => {
    try {
      const { getCurrentWindow, Effect, EffectState } = await import("@tauri-apps/api/window");
      const w = getCurrentWindow();
      if (on) {
        const effect = isMac ? Effect.Sidebar : Effect.Acrylic;
        await w.setEffects({ effects: [effect], state: EffectState.FollowsWindowActiveState });
        if (isMac) await w.setTheme(mode);
        glassOn = true;
      } else {
        await w.clearEffects();
        if (isMac) await w.setTheme(null);
        glassOn = false;
      }
    } catch { /* 系统不支持时页面仍然画半透明的玻璃色，只是后面没有模糊 */ }
  });
}
