/**
 * 写作时淡出界面：在正文里连续打字一会儿，功能区、标题栏、状态栏淡出，两侧栏变淡；
 * 动一下鼠标、按快捷键、焦点离开正文，就回来。只改透明度，不挪动任何东西，所以版面不会跳。
 */
import { useEffect, useState } from "react";

/** 连续打字多少下、持续多久才淡出（拼音输入时每个字母都算一下） */
const MIN_KEYS = 6;
const MIN_MS = 2000;
/** 两下之间隔得比这更久，就算重新开始 */
const GAP_MS = 1500;
/** 鼠标累计移动超过这么多像素才算「动了」，桌子轻轻一碰不算 */
const MOVE_PX = 12;

/** 这一下按键算不算「在打字」：可见字符、回车、退格、输入法正在组字；带 ⌘ / Ctrl / Alt 的是快捷键 */
export function isTypingKey(e: Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "altKey" | "isComposing">): boolean {
  if (e.metaKey || e.ctrlKey || e.altKey) return false;
  return e.isComposing || e.key.length === 1 || e.key === "Enter" || e.key === "Backspace" || e.key === "Process";
}

export function useHush(enabled: boolean): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!enabled) { setOn(false); return; }
    let keys = 0, start = 0, last = 0, moved = 0, lx = -1, ly = -1, hushed = false;
    const set = (v: boolean) => { if (hushed !== v) { hushed = v; setOn(v); } };
    const wake = () => { keys = 0; moved = 0; set(false); };
    // 只看正文编辑器（并排参考、批注浮层、对话框里的输入框不算）
    const inEditor = (t: EventTarget | null) => !!(t as HTMLElement | null)?.closest?.(".app .main .hm-editor .cm-content");
    const key = (e: KeyboardEvent) => {
      if (!inEditor(e.target)) return;
      if (!isTypingKey(e)) { if (e.metaKey || e.ctrlKey || e.key === "Escape") wake(); return; }
      const now = performance.now();
      if (now - last > GAP_MS) { keys = 0; start = now; }
      keys++; last = now;
      if (keys >= MIN_KEYS && now - start >= MIN_MS) { moved = 0; lx = -1; set(true); }
    };
    const move = (e: MouseEvent) => {
      if (!hushed) { lx = e.clientX; ly = e.clientY; return; }
      if (lx >= 0) moved += Math.abs(e.clientX - lx) + Math.abs(e.clientY - ly);
      lx = e.clientX; ly = e.clientY;
      if (moved > MOVE_PX) wake();
    };
    const out = (e: FocusEvent) => { if (inEditor(e.target) && !inEditor(e.relatedTarget)) wake(); };
    addEventListener("keydown", key, true);
    addEventListener("mousemove", move, true);
    addEventListener("mousedown", wake, true);
    addEventListener("focusout", out, true);
    addEventListener("blur", wake);
    return () => {
      removeEventListener("keydown", key, true);
      removeEventListener("mousemove", move, true);
      removeEventListener("mousedown", wake, true);
      removeEventListener("focusout", out, true);
      removeEventListener("blur", wake);
      setOn(false);
    };
  }, [enabled]);
  return on;
}
