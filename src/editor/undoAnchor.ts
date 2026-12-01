import type { EditorView } from "@codemirror/view";

/**
 * 撤销会把光标放回「改动之前光标在的地方」并滚过去。拖动、删除、复制块时光标多半还停在上次打字的位置，
 * 和这一块无关，撤销就会跳到不相干的地方。动手之前先把光标放到这一块里（不滚动、不进撤销历史），
 * 撤销时就回到这一块原来的位置；光标本来就在这一块里时不动它
 */
export function anchorForUndo(view: EditorView, from: number, to: number) {
  const h = view.state.selection.main.head;
  if (h >= from && h <= to) return;
  view.dispatch({ selection: { anchor: from } });
}
