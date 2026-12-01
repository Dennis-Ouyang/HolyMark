/**
 * 学院练习编辑器的命令通道。
 * 学院盖在写作界面上面，正文编辑器还在底下：快捷键（以及 macOS 原生菜单）默认作用到正文。
 * 练习编辑器有焦点时，编辑类命令先交给它，免得在练习里按 ⌘2 改到自己的文稿。
 */
import { redo, undo } from "@codemirror/commands";
import type { EditorView } from "@codemirror/view";
import { BlockKind, indentList, insertBlock, insertLink, insertNote, setBlock, shiftHeading, tableMarkdown, toggleInline } from "../../editor/commands";
import { foldHeadings, foldToLevel, unfoldAll } from "../../editor/sectionFold";

export interface PracticeTarget {
  view: EditorView;
  /** 练习自己接管的命令（打开文献浮层、排版整理……），返回 true 表示处理了 */
  extra?: (id: string) => boolean;
}

let current: PracticeTarget | null = null;
export function setPracticeTarget(t: PracticeTarget | null) { current = t; }
export function clearPracticeTarget(view: EditorView) { if (current?.view === view) current = null; }

const INLINE = { bold: "bold", italic: "italic", strike: "strike", code: "code", math: "math", highlight: "highlight", sup: "sup", sub: "sub" } as const;

/** 在练习编辑器里执行一条编辑命令；不是编辑类命令（设置、搜索……）返回 false，照常交给应用 */
export function runInView(v: EditorView, id: string): boolean {
  const block = id.startsWith("block_") ? (id.slice(6) as BlockKind) : null;
  if (block) { setBlock(v, block); return true; }
  if (id in INLINE) { toggleInline(v, INLINE[id as keyof typeof INLINE]); return true; }
  switch (id) {
    case "undo": undo(v); return true;
    case "redo": redo(v); return true;
    case "link": insertLink(v); return true;
    case "note": insertNote(v); return true;
    case "insert_table": insertBlock(v, tableMarkdown(2, 3), 2); return true;
    case "insert_code": insertBlock(v, "```\n\n```", 4); return true;
    case "insert_math": insertBlock(v, "$$\n\n$$", 3); return true;
    case "insert_mermaid": insertBlock(v, "```mermaid\nflowchart LR\n  A[开始] --> B[结束]\n```", 11); return true;
    case "insert_hr": insertBlock(v, "---"); return true;
    case "indent": indentList(v, 1); return true;
    case "outdent": indentList(v, -1); return true;
    case "heading_up": shiftHeading(v, -1); return true;
    case "heading_down": shiftHeading(v, 1); return true;
    case "fold_all": foldHeadings(v, 1); return true;
    case "unfold_all": unfoldAll(v); return true;
    case "fold_h2": foldToLevel(v, 2); return true;
    // 这些在练习里没有意义，吞掉，免得作用到底下的正文
    case "insert_image": case "cite": case "tidy": case "math_symbols": case "find": case "save_version": case "save_version_named": return true;
  }
  return false;
}

/** 应用的命令入口先问这里：练习编辑器有焦点时，编辑类命令交给它 */
export function routeToPractice(id: string): boolean {
  const t = current;
  if (!t || !t.view.hasFocus) return false;
  if (t.extra?.(id)) return true;
  return runInView(t.view, id);
}
