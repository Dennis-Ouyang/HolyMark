import { beforeEach, describe, expect, it } from "vitest";
import { APPENDICES, EXTRA_TIPS, LESSONS, TIPS, TOUR, nextUp } from "../src/features/academy/content";
import { pieces, platformText, plain } from "../src/features/academy/Inline";
import { academy } from "../src/features/academy/progress";
import { place } from "../src/features/academy/tips";
import { practiceFiles, practiceSample } from "../src/features/academy/practice";
import { COMMANDS } from "../src/lib/commandRegistry";

describe("学院文案", () => {
  it("20 节课，课号连续，相关课程都存在", () => {
    expect(LESSONS.map((l) => l.n)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    const ids = new Set<number | string>([...LESSONS.map((l) => l.n), ...APPENDICES.map((a) => a.id)]);
    for (const l of LESSONS) for (const r of l.related) expect(ids.has(r)).toBe(true);
  });
  it("15 项功能提示 + 6 条补充提示，都对得上课程", () => {
    expect(TIPS).toHaveLength(15);
    expect(EXTRA_TIPS).toHaveLength(6);
    for (const t of [...TIPS, ...EXTRA_TIPS]) expect(LESSONS.some((l) => l.n === t.lesson)).toBe(true);
  });
  it("长度上限：标题 ≤ 8 字、要点 ≤ 3 条且说明 ≤ 50 字、补充提示 ≤ 40 字、导览正文 ≤ 70 字", () => {
    for (const t of TIPS) {
      expect([...t.title].length).toBeLessThanOrEqual(8);
      expect(t.points.length).toBeLessThanOrEqual(3);
      for (const p of t.points) expect([...plain(p.d, false)].length).toBeLessThanOrEqual(50);
    }
    for (const t of EXTRA_TIPS) expect([...plain(t.text, false)].length).toBeLessThanOrEqual(40);
    for (const s of TOUR) expect([...plain(s.body, false)].length).toBeLessThanOrEqual(70);
  });
  it("课程操作里用到的命令都在命令注册表里", () => {
    const special = new Set(["demo", "settings_general", "settings_editor", "settings_keys", "show_all_files"]);
    for (const l of LESSONS) if (!special.has(l.action.act)) expect(COMMANDS.some((c) => c.id === l.action.act)).toBe(true);
  });
  it("帮助菜单：学院、导览、示例文稿、语法速查、快捷键", () => {
    expect(COMMANDS.filter((c) => c.category === "help" && !c.paletteOnly).map((c) => c.title)).toEqual(["HolyMark 学院", "重新查看导览", "打开示例文稿", "Markdown 语法速查", "快捷键"]);
  });
  it("「接着读」的三种状态", () => {
    expect(nextUp(new Set()).button).toBe("开始阅读");
    expect(nextUp(new Set([1, 2, 3])).title).toBe(LESSONS[3].title);
    expect(nextUp(new Set(LESSONS.map((l) => l.n))).title).toBe("已完成全部 20 节课程");
  });
});

describe("平台说法", () => {
  it("Windows 上换成 Ctrl / Shift / Alt 和资源管理器、回收站", () => {
    expect(platformText("按 ⌘⇧E 导出", true)).toBe("按 Ctrl+Shift+E 导出");
    expect(platformText("按住 ⌥ 点击", true)).toBe("按住 Alt 点击");
    expect(platformText("从访达移到废纸篓", true)).toBe("从资源管理器移到回收站");
    expect(platformText("按 ⌘⇧E 导出", false)).toBe("按 ⌘⇧E 导出");
  });
  it("反引号：按键是键帽，图例照常，其他是行内代码", () => {
    expect(pieces("按 `⌘K` 或 `Tab`，`● 手动保存`，`.md`", false).map((p) => p.kind)).toEqual(["text", "key", "text", "key", "text", "mark", "text", "code"]);
  });
});

describe("学习进度", () => {
  beforeEach(() => academy._reset());
  it("看过、读过对应课程、关掉开关后，提示不再出现；重置提示可以撤销", () => {
    expect(academy.tipWanted("slash")).toBe(true);
    academy.markSeen("slash");
    expect(academy.tipWanted("slash")).toBe(false);
    academy.markRead(5);
    expect(academy.tipWanted("handle")).toBe(false);
    const undo = academy.resetTips();
    expect(academy.tipWanted("slash")).toBe(true);
    expect(academy.tipWanted("handle")).toBe(false); // 读过的课程不受重置影响
    undo();
    expect(academy.tipWanted("slash")).toBe(false);
    academy.setTipsOn(false);
    expect(academy.tipWanted("versions")).toBe(false);
  });
});

describe("提示的位置", () => {
  const vw = 1280, vh = 800;
  it("不压住讲解对象：右栏面板的提示放在面板左边", () => {
    const panel = { left: 980, top: 44, right: 1280, bottom: 772 };
    const p = place(panel, 320, 280, vw, vh, ["left"]);
    expect(p.side).toBe("left");
    expect(p.x + 320).toBeLessThanOrEqual(panel.left);
  });
  it("斜杠菜单的提示不压住菜单，也不压住光标所在行", () => {
    const menu = { left: 300, top: 220, right: 560, bottom: 420 };
    const caret = { left: 300, top: 190, right: 900, bottom: 214 };
    const p = place(menu, 300, 200, vw, vh, ["right", "left", "below"], [caret]);
    const r = { left: p.x, top: p.y, right: p.x + 300, bottom: p.y + 200 };
    const over = (a: typeof r, b: typeof r) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    expect(over(r, menu)).toBe(false);
    expect(over(r, caret)).toBe(false);
  });
  it("哪儿都放不下时报告放不下（换精简版），位置仍给空间最大的那一侧", () => {
    const big = { left: 100, top: 100, right: 1180, bottom: 700 };
    const p = place(big, 320, 280, vw, vh, ["right"]);
    expect(p.fits).toBe(false);
    expect(p.side).not.toBe(undefined);
    // 一行的精简版放得下：贴在面板下面，不压住它
    const q = place(big, 400, 44, vw, vh, ["right"]);
    expect(q.fits).toBe(true);
    expect(q.y).toBeGreaterThanOrEqual(big.bottom);
  });
});

describe("示例文稿", () => {
  it("包含快速上手练习和沿用第三章的论文样稿（加了访谈提纲的文件横条）", () => {
    const files = practiceFiles();
    expect(files.map((f) => f.rel)).toContain("正文/01 快速上手练习.md");
    expect(practiceSample()).toContain("[访谈提纲.pdf](../资料/访谈提纲.pdf)\n\n## 3.3");
    expect(files.find((f) => f.rel.endsWith(".xlsx"))?.sheets?.length).toBeGreaterThan(0);
  });
});
