import { describe, expect, it } from "vitest";
import { EditorState } from "@codemirror/state";
import { headings, normalizeEol, parseNotes } from "../src/lib/markdown";

describe("normalizeEol", () => {
  it("把 \\r\\n 和单独的 \\r 都换成 \\n，没有 \\r 时原样返回", () => {
    expect(normalizeEol("a\r\nb\rc\n")).toBe("a\nb\nc\n");
    const s = "只有\n换行";
    expect(normalizeEol(s)).toBe(s);
  });

  it("统一后，按文字算出的批注、标题位置和编辑器里的位置一致", () => {
    const raw = "---\r\ntitle: 测试\r\n---\r\n# 第一章\r\n\r\n正文{==原文==}{>>@我 12-06：看一下<<}。\r\n\r\n## 第二节\r\n";
    const text = normalizeEol(raw);
    const doc = EditorState.create({ doc: raw }).doc; // 编辑器内部只用 \n
    expect(doc.toString()).toBe(text);
    const n = parseNotes(text)[0];
    expect(doc.sliceString(n.at, n.at + n.length)).toBe("{==原文==}{>>@我 12-06：看一下<<}");
    for (const h of headings(text)) expect(doc.lineAt(h.pos).text).toMatch(/^#+ /);
  });
});
