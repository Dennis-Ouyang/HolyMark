import { beforeEach, describe, expect, it } from "vitest";
import { changedSince, runs } from "../src/lib/changes";
import { countWords, headings, sectionWords } from "../src/lib/markdown";
import { bump, noteCmd, noteDoc, recentCmds, recentDocs } from "../src/lib/recent";
import { isTypingKey } from "../src/features/useHush";

describe("改动痕迹", () => {
  it("新写的、改过的行算改动；原样挪位置、空行、行末空格不算", () => {
    const base = "第一段\n\n第二段\n\n第三段";
    const now = "第三段\n\n第一段 \n\n第二段改了\n\n新的一段\n";
    expect(changedSince(base, now)).toEqual([5, 7]);
  });
  it("连续的行并成一段", () => {
    expect(runs([3, 4, 5, 9, 11, 12])).toEqual([[3, 5], [9, 9], [11, 12]]);
    expect(runs([])).toEqual([]);
  });
});

describe("目录篇幅刻度", () => {
  it("每节字数含子节，不含标题本身", () => {
    const md = "# 章\n\n一二三\n\n## 甲\n\n四五\n\n### 甲一\n\n六\n\n## 乙\n\n七八九十\n";
    const hs = headings(md);
    const w = sectionWords(md, hs, (t) => countWords(t, false));
    expect(hs.map((h) => h.text)).toEqual(["章", "甲", "甲一", "乙"]);
    expect(w).toEqual([10, 3, 1, 4]);
  });
});

describe("⌘K 最近", () => {
  // 测试环境里没有 localStorage：放一个内存里的
  beforeEach(() => {
    const m = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); },
      removeItem: (k: string) => { m.delete(k); }, clear: () => m.clear(),
    };
  });
  it("放到最前、去重、截断", () => {
    expect(bump(["a", "b", "c"], "b", 3)).toEqual(["b", "a", "c"]);
    expect(bump(["a", "b", "c"], "d", 3)).toEqual(["d", "a", "b"]);
  });
  it("文稿按工作区分开记，命令按标题记", () => {
    noteDoc("/w1", "/w1/a.md"); noteDoc("/w1", "/w1/b.md"); noteDoc("/w2", "/w2/c.md"); noteDoc("/w1", "/w1/a.md");
    expect(recentDocs("/w1")).toEqual(["/w1/a.md", "/w1/b.md"]);
    expect(recentDocs("/w2")).toEqual(["/w2/c.md"]);
    noteCmd("导出…"); noteCmd("设置…"); noteCmd("导出…");
    expect(recentCmds()).toEqual(["导出…", "设置…"]);
  });
});

describe("写作时淡出界面", () => {
  const k = (key: string, mods: Partial<{ metaKey: boolean; ctrlKey: boolean; altKey: boolean; isComposing: boolean }> = {}) =>
    ({ key, metaKey: false, ctrlKey: false, altKey: false, isComposing: false, ...mods });
  it("打字、回车、退格、输入法组字算；快捷键、方向键不算", () => {
    expect(isTypingKey(k("a"))).toBe(true);
    expect(isTypingKey(k("Enter"))).toBe(true);
    expect(isTypingKey(k("Backspace"))).toBe(true);
    expect(isTypingKey(k("Process"))).toBe(true);
    expect(isTypingKey(k("n", { isComposing: true }))).toBe(true);
    expect(isTypingKey(k("k", { metaKey: true }))).toBe(false);
    expect(isTypingKey(k("s", { ctrlKey: true }))).toBe(false);
    expect(isTypingKey(k("ArrowDown"))).toBe(false);
  });
});
