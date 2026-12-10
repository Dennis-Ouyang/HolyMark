import { describe, expect, it } from "vitest";
import { matchesQuery, queryWords } from "../src/lib/match";
import { COMMANDS } from "../src/lib/commandRegistry";

/** 和 ⌘K 一样：名字、说明、别名都参与匹配 */
const find = (q: string) => COMMANDS.filter((c) => matchesQuery(q, c.paletteTitle ?? c.title, c.sub ?? c.alias, c.alias)).map((c) => c.id);

describe("⌘K 命令筛选", () => {
  it("输入按空格、中英文交界拆开", () => {
    expect(queryWords(" 导出pdf  Word ")).toEqual(["导出", "pdf", "word"]);
    expect(queryWords("图表mermaid")).toEqual(["图表", "mermaid"]);
    expect(queryWords("")).toEqual([]);
  });
  it("有说明的命令，别名也能搜到", () => {
    expect(find("标点")).toContain("tidy");
    expect(find("微信")).toContain("copy_wechat");
    expect(find("富文本")).toEqual(expect.arrayContaining(["copy_rich", "copy_wechat"]));
  });
  it("几个词分开写、不分先后都能搜到", () => {
    expect(find("导出 PDF")).toContain("export");
    expect(find("导出pdf")).toContain("export");
    expect(find("pdf 导出")).toContain("export");
    expect(find("插入 公式")).toContain("insert_math");
  });
  it("整串能搜到的照旧能搜到；有一段对不上就不算", () => {
    expect(find("存档")).toContain("save_version");
    expect(find("导出 微信")).not.toContain("export");
    expect(matchesQuery("", "任何东西")).toBe(true);
  });
});
