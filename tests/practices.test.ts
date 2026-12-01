import { describe, expect, it } from "vitest";
import { EditorState } from "@codemirror/state";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { PRACTICES, PracticeCtx } from "../src/features/academy/practices";
import { routeToPractice } from "../src/features/academy/practiceBus";

const ctx = (doc: string, over: Partial<PracticeCtx> = {}): PracticeCtx => {
  const state = EditorState.create({ doc, extensions: [markdown({ base: markdownLanguage })] });
  return { state, text: doc, mem: {}, host: null, tidyOpen: false, ...over };
};

describe("学院「动手试试」", () => {
  it("刚打开时一步都没做到（初始文稿不会自己满足任何一步）", () => {
    for (const [n, def] of Object.entries(PRACTICES)) {
      def.tasks.forEach((t, i) => expect(t.done(ctx(def.doc)), `第 ${n} 课第 ${i + 1} 步`).toBe(false));
    }
  });

  it("做到了就认得出来", () => {
    const done = (n: number, i: number, doc: string, over: Partial<PracticeCtx> = {}) => PRACTICES[n].tasks[i].done(ctx(doc, over));
    expect(done(3, 1, "选中这一句，**选中这一句，给它加粗。**")).toBe(true);
    expect(done(3, 2, "长篇写作需要**专注**，也需要节奏。")).toBe(true);
    expect(done(4, 1, "## 实验记录\n\n|  |  |  |\n| --- | --- | --- |\n|  |  |  |\n")).toBe(true);
    expect(done(4, 2, "- [ ] \n")).toBe(true);
    expect(done(5, 0, "## 2.2 研究方法\n\n采用半结构化访谈。\n\n## 2.1 研究对象\n")).toBe(true);
    expect(done(5, 1, "- 问卷\n  - 线上问卷\n")).toBe(true);
    expect(done(5, 2, "采用半结构化访谈。\n\n采用半结构化访谈。\n")).toBe(true);
    expect(done(6, 0, "## 研究方法\n")).toBe(true);
    expect(done(6, 2, "- [x] 修订清单\n  - [x] 统一术语\n")).toBe(true);
    expect(done(7, 0, "| 来源 | 人数 |\n| --- | ---: |\n| 博士 | 6 |\n")).toBe(true);
    // Tab 在末尾加出来的空行也算一行
    expect(done(7, 1, "| 来源 | 人数 |\n| --- | ---: |\n| 硕士 | 14 |\n| 博士 | 6 |\n|   |   |\n")).toBe(true);
    expect(done(8, 0, "质能方程：$E=mc^2$")).toBe(true);
    expect(done(8, 1, "$$\n\\frac{a}{b}\n$$")).toBe(true);
    expect(done(12, 0, "本研究的样本量为 {==24 人==}{>>@我 2026-12-01：样本偏小<<}")).toBe(true);
    expect(done(12, 0, "本研究的样本量为 {==24 人==}{>>@我 2026-12-01：<<}")).toBe(false); // 还没写内容
    expect(done(13, 0, "已有研究多从文本产出效率出发[@zhang2021]")).toBe(true);
    expect(done(14, 0, "", { tidyOpen: true })).toBe(true);
    expect(done(14, 2, "这是我们的初步结论。")).toBe(true);
  });

  it("批注要先加上、再解决，才算解决", () => {
    const t = PRACTICES[12].tasks[1];
    const mem = {};
    expect(t.done(ctx("样本量为 {==24 人==}{>>@我 2026-12-01：偏小<<}", { mem }))).toBe(false);
    expect(t.done(ctx("样本量为 24 人", { mem }))).toBe(true);
    expect(t.done(ctx("样本量为 24 人"))).toBe(false); // 从没加过批注
  });

  it("没有练习编辑器有焦点时，命令照常交给应用", () => {
    expect(routeToPractice("block_h2")).toBe(false);
  });
});
