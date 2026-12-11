import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "fs";
import { accentOf, entryOf, forcedMode, modesOf, newerVersion, normalizeTheme, optionsOf, optionValues, parseIndex, parseThemeCss, parseThemeFile, parseThemeJson, previewLayers, sanitizeCss, slug, swatchOf, themeCss, type ThemePack } from "../src/lib/themes";
import { BUILTIN } from "../src/features/themes/builtin";
import { choosePatch, lockText, lookOf } from "../src/features/themes/useTheme";
import { DEFAULTS } from "../src/lib/settings";

describe("主题包校验", () => {
  it("只留白名单里的 token，去掉带 url() 和花括号的值", () => {
    const p = normalizeTheme({ id: "x", name: "X", light: { bg: "#fff", "--fg": "#111", evil: "#000", surface: "url(https://a/b.png)", line: "red; } body { display:none" } }) as ThemePack;
    expect(p.light).toEqual({ bg: "#fff", fg: "#111" });
  });
  it("没有名称时报错；id 不合法时由名称生成", () => {
    expect(normalizeTheme({ id: "x" })).toBe("主题文件里缺少名称（name）");
    expect((normalizeTheme({ id: "Bad ID!", name: "Night Owl" }) as ThemePack).id).toBe("night-owl");
    expect(normalizeTheme({ id: "default", name: "伪装" })).toMatch(/default/);
  });
  it("中文名生成的 id 稳定", () => {
    expect(slug("我的主题")).toBe(slug("我的主题"));
    expect(slug("我的主题")).toMatch(/^theme-[a-z0-9]+$/);
  });
  it("坏的 JSON 给出人话", () => {
    expect(parseThemeJson("{")).toBe("主题文件不是有效的 JSON");
  });
  it("主题色：预设名、自带色、只给一种外观时另一种照抄", () => {
    const a = normalizeTheme({ name: "A", accent: "teal" }) as ThemePack;
    expect(accentOf(a, "dark")?.[0]).toBe("#38BDB6");
    const b = normalizeTheme({ name: "B", accent: { dark: ["#112233", "#445566"] } }) as ThemePack;
    expect(accentOf(b, "light")).toEqual(["#112233", "#445566"]);
    expect((normalizeTheme({ name: "C", accent: "nope" }) as ThemePack).accent).toBeUndefined();
  });
});

describe("额外 CSS 清理", () => {
  it("去掉 @import、外部 url()，保留 data: 内嵌", () => {
    const out = sanitizeCss(`@import url("https://x/a.css"); .a { background: url(https://x/b.png); } @font-face { src: url(data:font/woff2;base64,AAA) } </style><script>`);
    expect(out).not.toMatch(/@import|https:/);
    expect(out).toContain("url(data:font/woff2;base64,AAA)");
    expect(out).not.toContain("</style");
  });
});

describe(".css 主题（Typora 式写法）", () => {
  const css = `/* @name 夜读 @author 某某 @mode dark */
:root { --bg: #101010; --fg: #eee; --accent: #66ccff; --unknown: 1px; }
.hm-h1 { color: red; }`;
  it("顶上注释是元数据，:root 里的变量提成 token，--accent 提成主题色", () => {
    const p = parseThemeCss(css) as ThemePack;
    expect(p.name).toBe("夜读");
    expect(p.author).toBe("某某");
    expect(modesOf(p)).toEqual(["dark"]);
    expect(p.dark).toEqual({ bg: "#101010", fg: "#eee" });
    expect(accentOf(p, "dark")).toEqual(["#66ccff", "#66ccff"]);
    expect(p.css).toBe(".hm-h1 { color: red; }");
  });
  it("没写 @mode 时看 color-scheme；没写 @name 用文件名", () => {
    const p = parseThemeFile(":root { --bg: #000; color-scheme: dark; }", "/a/b/Midnight.css") as ThemePack;
    expect(p.name).toBe("Midnight");
    expect(modesOf(p)).toEqual(["dark"]);
    const q = parseThemeFile(":root { --bg: #fff; }", "Paper.css") as ThemePack;
    expect(modesOf(q)).toEqual(["light"]);
  });
  it("不拆坏带别的选择器的 :root 规则", () => {
    const p = parseThemeCss("/* @name T */ .a, :root { --bg: #fff; }") as ThemePack;
    expect(p.css).toContain(".a, :root { --bg: #fff; }");
  });
});

describe("生成样式和预览", () => {
  const p = normalizeTheme({ id: "t", name: "T", dark: { bg: "#000", "h-fg": "#abc" }, css: ".x{}" }) as ThemePack;
  it("只在支持的外观下生效，优先级盖过 app.css", () => {
    expect(themeCss(p, "dark")).toBe(":root:root:root{--bg:#000;--h-fg:#abc;}\n.x{}\n");
    expect(themeCss(p, "light")).toBe("");
  });
  it("预览颜色缺的用默认主题补齐", () => {
    const sw = swatchOf(p, "dark", "#7D84F4");
    expect(sw).toMatchObject({ bg: "#000", h: "#abc", fg: "#E7E8EC", accent: "#7D84F4" });
  });
  it("版本比较", () => {
    expect(newerVersion("1.2.10", "1.2.9")).toBe(true);
    expect(newerVersion("1.0", "1.0.0")).toBe(false);
    expect(newerVersion(undefined, "1.0")).toBe(false);
  });
});

describe("材质、图片、选项", () => {
  const png = "data:image/png;base64,iVBORw0KGgo=";
  const raw = {
    id: "m", name: "M",
    style: { "f-ui": "serif", rs: 0.5, blur: "blur(20px) saturate(1.2)", gap: "url(x)", evil: "1" },
    images: { tex: png, far: "https://evil.example/a.png", local: "/assets/a.webp", "Bad Name": png },
    light: { desk: "var(--img-tex) 0 0 / 256px #eee", page: "#fff", bg: "#fafafa" },
    dark: { desk: "#111", bg: "#000" },
    backdrop: { window: true, image: "tex", custom: true },
    options: [
      { id: "glass", label: "玻璃", type: "choice", choices: [["dark", "深色"], ["light", "浅色"], ["auto", "跟随外观"]], default: "dark", mode: { dark: "dark", light: "light", auto: "sepia" } },
      { id: "grid", label: "网格", type: "toggle", default: true },
      { id: "backdrop", label: "冒名", type: "toggle", default: "on" },
      { id: "one", label: "只有一项", type: "choice", choices: [["a", "A"]], default: "a" },
    ],
  };
  const p = normalizeTheme(raw) as ThemePack;
  it("样式只收白名单里的键，模糊只收滤镜函数", () => {
    expect(p.style).toEqual({ "f-ui": "serif", rs: "0.5", blur: "blur(20px) saturate(1.2)" });
    expect(normalizeTheme({ ...raw, style: { blur: "url(#f)" } }) as ThemePack).not.toHaveProperty("style.blur");
  });
  it("图片只收内嵌的 data:；打包地址只有附带主题能用", () => {
    expect(p.images).toEqual({ tex: png });
    expect((normalizeTheme(raw, true) as ThemePack).images).toEqual({ tex: png, local: "/assets/a.webp" });
  });
  it("选项：坏的、和「背景」重名的、只有一项的都不要；外观映射只留 light / dark", () => {
    expect(p.options?.map((o) => o.id)).toEqual(["glass", "grid"]);
    expect(p.options?.[0].mode).toEqual({ dark: "dark", light: "light" });
    expect(p.options?.[1].default).toBe("on");
  });
  it("能透出桌面时才有「透出桌面」；默认值是第一项", () => {
    expect(optionsOf(p, true)[0]).toMatchObject({ id: "backdrop", default: "window" });
    expect(optionsOf(p, false)[0].choices?.map((c) => c[0])).toEqual(["image", "custom"]);
  });
  it("换控件的主题（kit）默认垫壁纸，透出桌面排最后", () => {
    const k = { ...p, kit: "glass" } as ThemePack;
    expect(optionsOf(k, true)[0]).toMatchObject({ id: "backdrop", default: "image" });
    expect(optionsOf(k, true)[0].choices?.map((c) => c[0])).toEqual(["image", "custom", "window"]);
  });
  it("选项值：存着的不在选项里就用默认；选项能固定外观", () => {
    const v = optionValues(p, { glass: "light", grid: "maybe", backdrop: "window" }, false);
    expect(v).toEqual({ backdrop: "image", glass: "light", grid: "on" });
    expect(forcedMode(p, v, false)).toBe("light");
    expect(forcedMode(p, { ...v, glass: "auto" }, false)).toBeNull();
  });
  it("生成的样式：样式和图片在 html:root，颜色和材质在 :root:root:root", () => {
    const css = themeCss(p, "light");
    expect(css).toContain(`html:root{--f-ui:serif;--rs:0.5;--blur:blur(20px) saturate(1.2);--img-tex:url("${png}");}`);
    expect(css).toContain(":root:root:root{--desk:var(--img-tex) 0 0 / 256px #eee;--page:#fff;--bg:#fafafa;}");
  });
  it("预览卡片：图片换成真实地址，纹理尺寸减半；没有材质的主题不画", () => {
    expect(previewLayers(p, "light")).toEqual({ desk: `url("${png}") 0 0 / 128px #eee`, pane: undefined, main: "#fff", sheet: true });
    expect(previewLayers(normalizeTheme({ id: "c", name: "C", light: { bg: "#fff" } }) as ThemePack, "light")).toBeNull();
  });
  it("雾面：默认玻璃跟随系统，白天浅色、晚上深色；选了深色就固定深色", () => {
    const w = BUILTIN.find((t) => t.id === "wumian")!;
    const v = optionValues(w, undefined, true);
    expect(forcedMode(w, v, true, false)).toBe("light");
    expect(forcedMode(w, v, true, true)).toBe("dark");
    expect(forcedMode(w, { ...v, glass: "dark" }, true, false)).toBe("dark");
  });
  it("滑块选项：范围、步长、默认值都校验；存着的值夹回范围并对齐步长", () => {
    const t = normalizeTheme({ id: "r", name: "R", options: [
      { id: "clear", label: "通透", type: "range", min: 0, max: 90, step: 5, unit: "%", default: "63" },
      { id: "bad", label: "坏的", type: "range", min: 10, max: 10 },
    ] }) as ThemePack;
    expect(t.options).toEqual([{ id: "clear", label: "通透", type: "range", min: 0, max: 90, step: 5, unit: "%", default: "65" }]);
    expect(optionValues(t, { clear: "120" }, false)).toEqual({ clear: "90" });
    expect(optionValues(t, { clear: "12" }, false)).toEqual({ clear: "10" });
    expect(optionValues(t, { clear: "abc" }, false)).toEqual({ clear: "65" });
  });
  it("只有一种外观的主题：外观固定，不管「外观」设置是什么", () => {
    const yedu = BUILTIN.find((t) => t.id === "yedu")!;
    const look = lookOf(yedu, { theme: "light", themeOpts: {} }, false);
    expect(look).toMatchObject({ mode: "dark", forced: true, lock: "single" });
    expect(lockText(look)).toBe("「夜读」只有深色外观");
  });
});

describe("换上主题", () => {
  const dark = BUILTIN[0];
  it("只有深色的主题把外观切过去，并换上主题自带的主题色", () => {
    const p = normalizeTheme({ id: "d", name: "D", dark: { bg: "#000" }, accent: { dark: ["#111111", "#222222"] } }) as ThemePack;
    expect(choosePatch(p, DEFAULTS, "light")).toEqual({ themeId: "d", theme: "dark", accent: "theme" });
  });
  it("换回没有自带主题色的主题时，主题色回到靛蓝", () => {
    expect(choosePatch(dark, { ...DEFAULTS, accent: "theme" }, "light")).toEqual({ themeId: "default", accent: "indigo" });
    expect(choosePatch(dark, { ...DEFAULTS, accent: "rose" }, "dark")).toEqual({ themeId: "default" });
  });
});

describe("桌面版的 CSP", () => {
  it("index.html 里没有内联 <style>（否则 Tauri 加 nonce，'unsafe-inline' 失效，主题样式被拦下）", () => {
    expect(readFileSync("index.html", "utf8").replace(/<!--[\s\S]*?-->/g, "")).not.toMatch(/<style/i);
  });
});

describe("附带主题和主题市场", () => {
  it("附带的主题都能通过校验，id 不重复", () => {
    // 附带的主题是可信的：纹理图片用打包后的地址，不必内嵌成 data:
    for (const t of BUILTIN.slice(1)) expect(normalizeTheme(t, true)).toEqual(t);
    expect(new Set(BUILTIN.map((t) => t.id)).size).toBe(BUILTIN.length);
  });
  it("public/themes/index.json 和主题文件对得上（改了主题文件要跑 npx vite-node scripts/theme-index.ts）", () => {
    const dir = new URL("../public/themes/", import.meta.url);
    const files = readdirSync(dir).filter((f) => f !== "index.json").sort();
    const idx = parseIndex(readFileSync(new URL("index.json", dir), "utf8"))!;
    const want = files.map((f) => {
      const p = parseThemeFile(readFileSync(new URL(f, dir), "utf8"), f);
      expect(typeof p, f).toBe("object");
      return JSON.parse(JSON.stringify(entryOf(p as ThemePack, f)));
    });
    expect(idx.themes).toEqual(want);
    const ids = [...BUILTIN.map((t) => t.id), ...idx.themes.map((t) => t.id)];
    expect(new Set(ids).size).toBe(ids.length);
  });
});
