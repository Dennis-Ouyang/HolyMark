/** 更新的单例和 React 接线：标题栏按钮、设置里的「关于」、⌘K 命令共用同一份状态 */
import { useEffect, useSyncExternalStore } from "react";
import { isTauri } from "../../lib/backend";
import { notify } from "../../editor/notice";
import { createUpdater, demoDriver, tauriDriver, type Updater } from "./updater";

let inst: Updater | null = null;
const demo = () => { try { return new URLSearchParams(location.search).get("update") === "demo"; } catch { return false; } };

export function updater(): Updater {
  if (!inst) {
    inst = createUpdater(isTauri ? tauriDriver() : demo() ? demoDriver(() => {
      notify("演示：桌面版会在这里装好新版本并重新启动");
      inst?.setOpen(false);
    }) : null);
  }
  return inst;
}

export function useUpdateState() {
  const u = updater();
  return useSyncExternalStore(u.subscribe, u.get);
}

/** 自动更新：启动 8 秒后检查一次，之后每 6 小时一次 */
const FIRST_MS = 8_000, EVERY_MS = 6 * 3600_000;
export function useAutoUpdate(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const u = updater();
    if (!u.supported) return;
    const t = window.setTimeout(() => { void u.check(false); }, FIRST_MS);
    const iv = window.setInterval(() => { void u.check(false); }, EVERY_MS);
    return () => { window.clearTimeout(t); window.clearInterval(iv); };
  }, [enabled]);
}

/** 手动检查（⌘K、菜单）：已是最新或出错时用提示条说一声；有新版本就打开标题栏的浮窗 */
export async function checkNow() {
  const u = updater();
  if (!u.supported) { notify("浏览器预览里不检查更新，桌面版会自动检查"); return; }
  await u.check(true);
  const s = u.get();
  if (s.phase === "latest") notify(`HolyMark ${__APP_VERSION__} 已是最新版本`, "success");
  else if (s.error) notify(s.error, "error");
}

/** 更新后第一次启动：提示一句「已更新到 x」，带「更新内容」 */
const LAST = "holymark-last-version";
export function lastVersionChange(): { from: string; to: string } | null {
  try {
    const prev = localStorage.getItem(LAST);
    localStorage.setItem(LAST, __APP_VERSION__);
    return prev && prev !== __APP_VERSION__ ? { from: prev, to: __APP_VERSION__ } : null;
  } catch { return null; }
}
