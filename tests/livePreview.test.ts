import { describe, expect, it } from "vitest";
import { EditorState, RangeSet, TransactionSpec } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { ensureSyntaxTree, syntaxTree } from "@codemirror/language";
import { build, displayMathIn, displayMathStarts, livePreview, newMemo, PreviewOptions, setFocus, topBlocks } from "../src/editor/livePreview";
import { longManuscript } from "../src/lib/stress";

const opts = (syntax: "active" | "always"): PreviewOptions => ({ resolveImage: (s) => s, citeLabel: (k) => k.join(";"), syntax: () => syntax });

function decoSet(state: EditorState) {
  const sets = state.facet(EditorView.decorations).filter((d) => typeof d !== "function");
  return sets as RangeSet<any>[];
}

describe("livePreview 增量装饰", () => {
  for (const [mode, seed0] of [["active", 11], ["always", 12], ["active", 99], ["active", 2024]] as const) {
    it(`随机编辑后与整篇重算一致（${mode}，种子 ${seed0}）`, () => {
      const o = opts(mode);
      let state = EditorState.create({ doc: longManuscript(12_000, seed0), extensions: [markdown({ base: markdownLanguage }), livePreview(o)] });
      state = state.update({ effects: setFocus.of(true) }).state;
      let seed: number = seed0;
      const r = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 0x100000000);
      const inserts = ["字", "\n", "\n\n", "\n\n\n", "**粗**", "$x$", "| a | b |\n| --- | --- |\n| 1 | 2 |", "```\ncode\n", "```", "- 列表\n", "# 标题\n", "[@k]",
        "$$\n", "$$", "---\n", "> 引用", "![图](a.png)", "{==原==}{>>批注<<}", "1. 一\n2. 二\n", "- [ ] 任务"];
      let compared = 0, maxSize = 0;
      for (let i = 0; i < 400; i++) {
        const len = state.doc.length;
        const at = Math.floor(r() * len);
        const k = r();
        let spec: TransactionSpec;
        if (k < 0.35) spec = { changes: { from: at, insert: inserts[Math.floor(r() * inserts.length)] }, selection: { anchor: at } };
        else if (k < 0.5) spec = { changes: { from: at, to: Math.min(len, at + 1 + Math.floor(r() * 30)) }, selection: { anchor: at } };
        else if (k < 0.55) spec = { changes: { from: at, to: Math.min(len, at + 200 + Math.floor(r() * 800)) } }; // 删掉一大段，跨多个块
        else if (k < 0.6) { const b2 = Math.floor(r() * len); spec = { changes: [{ from: Math.min(at, b2), insert: "甲" }, { from: Math.max(at, b2), insert: "\n\n乙" }] }; } // 一次改两处
        else if (k < 0.63) spec = { effects: setFocus.of(r() < 0.5) };
        else if (k < 0.7) { const ch = ["*", "$", "`", "x", "字", "#", "|", "~"][Math.floor(r() * 8)]; spec = { changes: { from: at, to: Math.min(len, at + 1), insert: ch } }; } // 等长替换：位置长度都不变，内容变了
        else if (k < 0.73) spec = { selection: { anchor: at, head: Math.min(len, at + Math.floor(r() * 2000)) } }; // 跨块选区
        else spec = { selection: { anchor: at } };
        state = state.update(spec).state;
        // 模拟后台解析完成：先把语法树解析到底，再用一个空事务让它生效
        if (r() < 0.6) { ensureSyntaxTree(state, state.doc.length, 5000); state = state.update({}).state; }
        if (syntaxTree(state).length < state.doc.length) continue; // 还没解析完的状态不比较
        const fresh = build(state, o, newMemo());
        const sets = decoSet(state);
        // 第一个是实时预览，后面是改动高亮和父项闪亮（这里都是空的）
        expect(sets).toHaveLength(3);
        maxSize = Math.max(maxSize, fresh.size);
        if (!RangeSet.eq([sets[0]], [fresh])) throw new Error(`第 ${i} 步不一致`);
        compared++;
      }
      expect(compared).toBeGreaterThan(150);
      expect(maxSize).toBeGreaterThan(100);
    });
  }
});

describe("topBlocks 识别属性区与公式块", () => {
  const kinds = (doc: string) => {
    const state = EditorState.create({ doc, extensions: [markdown({ base: markdownLanguage })] });
    ensureSyntaxTree(state, doc.length, 5000);
    return topBlocks(state.update({}).state).filter((b) => b.kind === "math" || b.kind === "frontmatter").map((b) => [b.kind, doc.slice(b.from, b.to)]);
  };
  it("属性区、多行与单行公式、代码块里的 $$ 不算", () => {
    expect(kinds("---\ntitle: x\n---\n\n$$\na\n$$\n\n$$ b $$\n\n```\n$$\nc\n$$\n```\n")).toEqual([
      ["frontmatter", "---\ntitle: x\n---"], ["math", "$$\na\n$$"], ["math", "$$ b $$"],
    ]);
  });
  it("没有闭合的属性区当作正文；没有闭合的 $$ 之后仍能识别单行公式", () => {
    expect(kinds("---\n$$ a $$\n")).toEqual([["math", "$$ a $$"]]);
    expect(kinds("段落\n\n$$\n没闭合\n\n$$ b $$\n")).toEqual([["math", "$$ b $$"]]);
  });
  it("列表项、引用块里的 $$ 不算顶层公式块，列表和引用保持完整", () => {
    const all = (doc: string) => {
      const state = EditorState.create({ doc, extensions: [markdown({ base: markdownLanguage })] });
      ensureSyntaxTree(state, doc.length, 5000);
      return topBlocks(state.update({}).state).map((b) => b.kind);
    };
    expect(all("1. 第一步\n   文字\n   $$x$$\n   $$\n   y\n   $$\n   后文\n\n段落\n")).toEqual(["OrderedList", "Paragraph"]);
    expect(all("> 引用\n> $$x$$\n> $$\n> y\n> $$\n")).toEqual(["Blockquote"]);
  });
});

describe("引用块、列表里的行间公式", () => {
  const st = (doc: string) => {
    const state = EditorState.create({ doc, extensions: [markdown({ base: markdownLanguage })] });
    ensureSyntaxTree(state, doc.length, 5000);
    return state.update({}).state;
  };
  it("单行、多行、夹在文字中间的都找得到，代码里的不算", () => {
    const doc = "> 一\n>    $$F = \\overline{A}$$\n> $$\n> a+b\n> c\n> $$\n> 句中 $$x^2$$ 后 `$$y$$`\n";
    const found = displayMathIn(st(doc), 0, doc.length).map((d) => [doc.slice(d.from, d.to), d.tex, d.multi, d.alone]);
    expect(found).toEqual([
      ["$$F = \\overline{A}$$", "F = \\overline{A}", false, true],
      ["$$\n> a+b\n> c\n> $$", "a+b\nc", true, true],
      ["$$x^2$$", "x^2", false, false],
    ]);
  });
  it("没闭合的 $$ 原样显示", () => {
    const doc = "> $$\n> a\n>\n> b\n";
    expect(displayMathIn(st(doc), 0, doc.length)).toEqual([]);
  });
  it("渲染时换成公式，列表和引用的其他行照常", () => {
    const doc = "> 引用\n>    $$x$$\n\n1. 项\n   $$\n   y\n   $$\n   续行\n";
    const state = st(doc);
    const widgets: [string, string][] = [];
    build(state, opts("active")).between(0, doc.length, (from, to, v) => {
      const w = v.spec.widget as { tex?: string; nested?: string } | undefined;
      if (w?.tex !== undefined) widgets.push([doc.slice(from, to), w.nested ?? ""]);
    });
    expect(widgets).toEqual([["$$x$$", "line"], ["$$\n   y\n   $$", "line"]]);
    expect(displayMathStarts(state)).toEqual([doc.indexOf("$$x$$"), doc.indexOf("$$\n   y")]);
  });
});

describe("段间空行", () => {
  const gapLines = (state: EditorState) => {
    const out: number[] = [];
    decoSet(state)[0].between(0, state.doc.length, (from, _to, v) => { if ((v.spec as { class?: string }).class === "hm-gap") out.push(state.doc.lineAt(from).number); });
    return out;
  };
  it("光标停在空行上时按正常行高显示，离开后再收窄", () => {
    const doc = "第一段\n\n第二段\n\n第三段";
    let state = EditorState.create({ doc, extensions: [markdown({ base: markdownLanguage }), livePreview(opts("active"))] });
    state = state.update({ effects: setFocus.of(true) }).state;
    expect(gapLines(state)).toEqual([2, 4]);
    state = state.update({ selection: { anchor: doc.indexOf("\n\n") + 1 } }).state; // 第 2 行
    expect(gapLines(state)).toEqual([4]);
    expect(RangeSet.eq([decoSet(state)[0]], [build(state, opts("active"), newMemo())])).toBe(true);
    state = state.update({ selection: { anchor: doc.length } }).state;
    expect(gapLines(state)).toEqual([2, 4]);
    // 编辑器没有焦点时不显示光标，空行保持收窄
    state = state.update({ selection: { anchor: doc.indexOf("\n\n") + 1 }, effects: setFocus.of(false) }).state;
    expect(gapLines(state)).toEqual([2, 4]);
  });
});

describe("待办和列表的渲染（C 节）", () => {
  /** 列出某种装饰：行的 class、部件的 spec */
  function scan(doc: string, focusAt?: number) {
    let state = EditorState.create({ doc, extensions: [markdown({ base: markdownLanguage }), livePreview(opts("active"))] });
    if (focusAt !== undefined) state = state.update({ selection: { anchor: focusAt }, effects: setFocus.of(true) }).state;
    const lines: string[] = [], widgets: any[] = [];
    decoSet(state)[0].between(0, state.doc.length, (from, _to, v) => {
      const spec = v.spec as { class?: string; widget?: any };
      if (spec.class?.includes("hm-li")) lines.push(`${state.doc.lineAt(from).number}:${spec.class}`);
      if (spec.widget) widgets.push(spec.widget);
    });
    return { lines, widgets };
  }
  it("父项画进度环、行尾显示只数叶子的计数，不再铺整行底色", () => {
    const r = scan("- [ ] 收拾行李\n  - [x] 护照\n  - [ ] 大件\n    - [x] 箱子\n    - [ ] 背包\n- [ ] 别的");
    expect(r.widgets.find((w) => w.done !== undefined && w.total !== undefined && !w.s)).toMatchObject({ done: 2, total: 3 });
    expect(r.widgets.find((w) => w.s?.total === 3).s).toMatchObject({ kind: "task", state: "partial", done: 2 });
    expect(r.lines.join(" ")).not.toContain("hm-task-parent");
  });
  it("光标进入列表时仍是渲染状态：符号还是部件", () => {
    const doc = "段落\n\n- 一\n  - 二\n    - 三";
    const r = scan(doc, doc.indexOf("二"));
    expect(r.widgets.filter((w) => w.s?.kind === "bullet").map((w) => w.s.depth)).toEqual([0, 1, 2]);
  });
  it("有序列表按「起始号 + 序号」显示", () => {
    const r = scan("8. 八\n10. 十\n11. 十一");
    expect(r.widgets.filter((w) => w.s?.kind === "num").map((w) => w.s.shown)).toEqual([8, 9, 10]);
  });
  it("紧跟段落的列表第一行留段距", () => {
    const r = scan("基于此：\n- 一\n- 二");
    expect(r.lines[0]).toContain("hm-li-after");
    expect(r.lines[1]).toContain("hm-li-next");
  });
});

describe("公式编辑：光标所在的公式", async () => {
  const { mathAt } = await import("../src/editor/mathTools");
  const at = (doc: string, mark: string) => {
    const pos = doc.indexOf(mark);
    return mathAt(EditorState.create({ doc: doc.replace(mark, ""), selection: { anchor: pos } }));
  };
  it("行内 $…$", () => {
    expect(at("公式 $e^{i|\\pi}$ 结束", "|")).toMatchObject({ tex: "e^{i\\pi}", display: false });
    expect(at("公式 $e$ 结|束", "|")).toBeNull();
  });
  it("行间 $$ 块", () => {
    expect(at("前文\n\n$$\na+|b\n$$\n\n后文", "|")).toMatchObject({ tex: "a+b", display: true });
    expect(at("$$x|$$", "|")).toMatchObject({ tex: "x", display: true });
  });
  it("引用块、列表里的公式", () => {
    expect(at("> 前\n>    $$x|+1$$\n", "|")).toMatchObject({ tex: "x+1", display: true });
    expect(at("> $$\n> a|+b\n> $$\n", "|")).toMatchObject({ tex: "a+b", display: true });
    expect(at("句中 $$y|$$ 后", "|")).toMatchObject({ tex: "y", display: true });
  });
  it("两个公式之间的正文不算", () => {
    expect(at("$$\na\n$$\n正|文\n$$\nb\n$$", "|")).toBeNull();
  });
});

describe("脚注（G10）", async () => {
  const { footnoteText } = await import("../src/editor/footnotes");
  it("找到定义和续行", () => {
    const st = EditorState.create({ doc: "正文[^1]。\n\n[^1]: 第一行\n    续行\n[^2]: 二" });
    expect(footnoteText(st, "1")).toBe("第一行 续行");
    expect(footnoteText(st, "2")).toBe("二");
    expect(footnoteText(st, "3")).toBeNull();
  });
});
