/**
 * 重新生成主题市场的目录 public/themes/index.json：读同一文件夹里每个主题文件，算好预览卡片要用的颜色。
 * 加了、改了主题文件以后跑一次：npx vite-node scripts/theme-index.ts
 * （tests/themes.test.ts 会检查目录和文件对得上）
 */
import { readdirSync, readFileSync, writeFileSync } from "fs";
import { entryOf, parseThemeFile } from "../src/lib/themes";

const DIR = new URL("../public/themes/", import.meta.url);
function buildIndex() {
  const files = readdirSync(DIR).filter((f) => /^[a-z0-9-]+\.(json|css)$/.test(f) && f !== "index.json").sort();
  const themes = files.map((f) => {
    const p = parseThemeFile(readFileSync(new URL(f, DIR), "utf8"), f);
    if (typeof p === "string") throw new Error(`${f}：${p}`);
    return entryOf(p, f);
  });
  return { themes };
}
writeFileSync(new URL("index.json", DIR), JSON.stringify(buildIndex(), null, 2) + "\n");
console.log("已更新 public/themes/index.json");
