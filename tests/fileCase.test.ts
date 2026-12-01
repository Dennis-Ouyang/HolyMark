import { describe, expect, it } from "vitest";
import { readdirSync } from "node:fs";
import { join } from "node:path";

/** macOS、Windows 的文件系统不分大小写：只差大小写的两个文件在那里会撞成一个（Linux 上测不出来），安装包构建直接失败 */
function walk(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name.startsWith(".")) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}

describe("文件名", () => {
  it("没有只差大小写的两个文件", () => {
    const seen = new Map<string, string>();
    const clash: string[] = [];
    for (const f of [...walk("src"), ...walk("tests"), ...walk("docs")]) {
      const k = f.toLowerCase();
      if (seen.has(k)) clash.push(`${seen.get(k)} ↔ ${f}`); else seen.set(k, f);
    }
    expect(clash).toEqual([]);
  });
});
