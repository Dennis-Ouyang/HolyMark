/**
 * 学院文案里的行内标记：反引号包住的片段，按键写成键帽（⌘K、Tab、Esc），图例（● 手动保存）照常显示，其他写成行内代码。
 * 平台说法统一在这里换：⌘ → Ctrl、访达 → 资源管理器、废纸篓 → 回收站。
 */
import { Fragment } from "react";
import { isWindows } from "../../lib/platform";

const MAC_KEYS = /[⌘⇧⌥⌃]/;
/** 不带修饰键、但也算按键的写法 */
const PLAIN_KEYS = new Set(["Tab", "Enter", "Esc", "Delete", "F2", "↑↓←→", "→", "←", "↑", "↓", "/", "、", "@", "\\"]);

/** 平台说法：Mac 符号换成 Windows 的组合键写法，系统名词跟着换 */
export function platformText(s: string, win = isWindows): string {
  if (!win) return s;
  return s
    .replace(/([⌘⇧⌥]+)([^\s，。；、）」`]*)/g, (_m, mods: string, key: string) => {
      const names = [...mods].map((c) => ({ "⌘": "Ctrl", "⇧": "Shift", "⌥": "Alt" }[c]!));
      return key ? [...names, key].join("+") : names.join("+");
    })
    .replace(/访达/g, "资源管理器")
    .replace(/废纸篓/g, "回收站")
    .replace(/（或在 macOS 菜单栏选「文件 → 从 Word 导入…」）/g, "");
}

export type Piece = { kind: "text" | "key" | "code" | "mark"; text: string };

/** 拆成片段（纯函数，测试用） */
export function pieces(src: string, win = isWindows): Piece[] {
  const out: Piece[] = [];
  const parts = src.split("`");
  parts.forEach((p, i) => {
    if (!p) return;
    if (i % 2 === 0) { out.push({ kind: "text", text: platformText(p, win) }); return; }
    if (MAC_KEYS.test(p) && !/[{}=]/.test(p)) out.push({ kind: "key", text: platformText(p, win) });
    else if (PLAIN_KEYS.has(p)) out.push({ kind: "key", text: p });
    else if (/^[●○·] /.test(p)) out.push({ kind: "mark", text: p });
    else out.push({ kind: "code", text: p });
  });
  return out;
}

export function Inline({ text }: { text: string }) {
  return <>{pieces(text).map((p, i) => (
    p.kind === "key" ? <kbd key={i}>{p.text}</kbd>
      : p.kind === "code" ? <code key={i} className="ac-code">{p.text}</code>
        : p.kind === "mark" ? <span key={i} className="ac-mark">{p.text}</span>
          : <Fragment key={i}>{p.text}</Fragment>
  ))}</>;
}

/** 纯文字（搜索、读屏标签用）：去掉反引号，按平台换说法 */
export function plain(src: string, win = isWindows): string {
  return pieces(src, win).map((p) => p.text).join("");
}
