import { indentLess, indentMore } from "@codemirror/commands";
import { syntaxTree } from "@codemirror/language";
import type { EditorState } from "@codemirror/state";
import type { SyntaxNode } from "@lezer/common";
import type { EditorView, KeyBinding } from "@codemirror/view";
import { indentList } from "./commands";

/** 光标在围栏代码块（``` 之间）里 */
export function inCodeBlock(state: EditorState, pos: number) {
  for (let n: SyntaxNode | null = syntaxTree(state).resolveInner(pos, -1); n; n = n.parent) {
    if (n.name === "FencedCode" || n.name === "CodeBlock") return true;
  }
  return false;
}

export function tabKey(view: EditorView, dir: 1 | -1) {
  if (indentList(view, dir)) return true;
  return dir === 1 ? indentMore(view) : indentLess(view);
}

export const tabKeymap: KeyBinding[] = [
  { key: "Tab", run: (v) => tabKey(v, 1) },
  { key: "Shift-Tab", run: (v) => tabKey(v, -1) },
];
