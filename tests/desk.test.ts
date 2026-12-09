import { describe, expect, it } from "vitest";
import { inkRadius, inkWeeks, looseEnds, paperRows, shichenOf, shichenRange, shichenTotals, spineTitle, spineWidth, todaySheet, SHEET } from "../src/features/desk/deskData";
import { emptyLog, record } from "../src/lib/writingLog";

describe("案头：稿纸", () => {
  it("每段另起一行，开头空两格；半角字母数字两个一格", () => {
    const rows = paperRows("你好\nAB12x", 20);
    expect(rows.length).toBe(2);
    expect(rows[0].map((c) => c.ch)).toEqual(["", "", "你", "好"]);
    expect(rows[1].map((c) => c.ch)).toEqual(["", "", "AB", "12", "x"]);
  });
  it("行首的句号挤进上一行最后一格", () => {
    const rows = paperRows("一二三。四", 5); // 两格缩进 + 一二三 正好一行
    expect(rows[0].map((c) => c.ch)).toEqual(["", "", "一", "二", "三"]);
    expect(rows[0][4].tail).toBe("。");
    expect(rows[1].map((c) => c.ch)).toEqual(["四"]);
  });
  it("写满几张、这一张显示几行", () => {
    const rows = paperRows("字".repeat(1000));
    expect(todaySheet(rows, 0).rows.length).toBe(0);
    const a = todaySheet(rows, 45);
    expect(a.full).toBe(0);
    expect(a.rows.length).toBe(3);
    const b = todaySheet(rows, SHEET * 2 + 1);
    expect(b.full).toBe(2);
    expect(b.filled).toBe(1);
    expect(todaySheet(rows, SHEET).full).toBe(0);
    expect(todaySheet(rows, SHEET).rows.length).toBe(15);
  });
});

describe("案头：落墨与时辰", () => {
  it("周历以周一开头，最后一列含今天，之后的日子标为未来", () => {
    let l = record(emptyLog(), "2026-12-07", "/a.md", 0, 0, true);
    l = record(l, "2026-12-07", "/a.md", 500, 520);
    const w = inkWeeks(l, new Date(2026, 11, 9), 4, false); // 周三
    expect(w.length).toBe(4);
    expect(w[3][0].key).toBe("2026-12-07");
    expect(w[3][0].net).toBe(500);
    expect(w[3][0].files).toEqual([["/a.md", 500]]);
    expect(w[3][2].future).toBe(false);
    expect(w[3][3].future).toBe(true);
  });
  it("墨点面积和字数成正比，没写就没有墨点", () => {
    expect(inkRadius(0, 100)).toBe(0);
    expect(inkRadius(-50, 100)).toBe(0);
    expect(inkRadius(100, 100)).toBe(8);
    expect(inkRadius(400, 100)).toBe(8);
  });
  it("子时是 23–1 点", () => {
    expect(shichenOf(23)).toBe(0);
    expect(shichenOf(0)).toBe(0);
    expect(shichenOf(1)).toBe(1);
    expect(shichenOf(22)).toBe(11);
    expect(shichenRange(0)).toBe("23–1 点");
    expect(shichenRange(11)).toBe("21–23 点");
  });
  it("最近 30 天按时辰合计", () => {
    let l = record(emptyLog(), "2026-12-09", "/a.md", 0, 0, true);
    l = record(l, "2026-12-09", "/a.md", 300, 300, false, 22);
    l = record(l, "2026-12-09", "/a.md", 400, 400, false, 9);
    const t = shichenTotals(l, new Date(2026, 11, 9));
    expect(t[11]).toBe(300);
    expect(t[5]).toBe(100);
    expect(t.reduce((a, b) => a + b, 0)).toBe(400);
  });
});

describe("案头：还没收尾的事与书架", () => {
  it("找出开着的批注和没勾的待办", () => {
    const md = "正文{==原文==}{>>@王老师 2026-11-18：要改<<}\n\n- [ ] 补引语\n- [x] 已做\n1. [ ] 画图";
    const xs = looseEnds("/a.md", md);
    expect(xs.map((x) => [x.kind, x.text])).toEqual([["note", "要改"], ["task", "补引语"], ["task", "画图"]]);
    expect(md.slice(xs[1].pos, xs[1].pos + xs[1].len)).toBe("补引语");
    expect(xs[0].who).toBe("王老师");
  });
  it("书脊宽度有上下限，编号拆出来", () => {
    expect(spineWidth(0)).toBe(26);
    expect(spineWidth(1e6)).toBe(64);
    expect(spineTitle("03 研究设计.md")).toEqual({ num: "03", title: "研究设计" });
    expect(spineTitle("README.md")).toEqual({ num: "", title: "README" });
  });
});
