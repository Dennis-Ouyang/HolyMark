# 制作 HolyMark 主题

HolyMark 的主题只管颜色和少量正文样式：界面和正文的底色、文字、细线、标题颜色，以及一点额外的 CSS。字体、字号、行距、版心宽度仍在「设置 → 编辑器」里由各人自己定；主题也不影响导出的 Word、PDF、HTML。

在「设置 → 主题」里点一下主题卡片就换上。主题有两种写法，选顺手的一种：

- **JSON**（推荐）：浅色、深色两组颜色写在一个文件里，可以只写其中一组；
- **CSS**：和 Typora 的主题一样，写一个 `.css` 文件，变量放在 `:root { }` 里。

写好后在「设置 → 主题 → 导入主题…」选这个文件，马上就能看到效果。改了文件再导入一次，同一个 id 会直接覆盖。

## JSON 写法

```json
{
  "id": "my-theme",
  "name": "我的主题",
  "author": "你的名字",
  "version": "1.0.0",
  "description": "一句话说明，显示在主题卡片上",
  "accent": { "light": ["#2E8B7A", "#1F6D5F"], "dark": ["#5CC2AC", "#A8E2D3"] },
  "light": { "bg": "#F7FAF8", "surface": "#EEF4F1", "fg": "#1D2A25", "h-fg": "#1F4A40" },
  "dark":  { "bg": "#111816", "surface": "#151E1B", "fg": "#DDE8E3", "h-fg": "#BFE3D5" },
  "css": ".hm-h1, .hm-h2 { letter-spacing: .06em; }"
}
```

| 字段 | 说明 |
|---|---|
| `id` | 小写字母、数字和连字符，最长 48 个字符。不写就用名称生成。不能叫 `default`，也不能和随应用附带的主题（`xuanzhi`、`sumo`）重名 |
| `name` | 必填，最长 40 个字 |
| `author` `version` `description` | 选填。主题市场靠 `version` 判断有没有更新（`1.2.10` 比 `1.2.9` 新） |
| `light` / `dark` | 两组颜色，可以只给一组：只有深色的主题，换上时外观会自动切到深色；之后切回浅色时用默认配色 |
| `accent` | 主题色。写预设名（`indigo` `blue` `teal` `green` `amber` `red` `rose` `purple` `graphite`），或者浅色、深色各一对 `[主色, 文字色]`。自带主题色时，「主题色」一行会多出一个「主题自带」，用户仍可以换成别的 |
| `css` | 额外的 CSS，两种外观都生效。只想在深色时生效，选择器前面加 `:root[data-mode="dark"]` |

没写的颜色沿用默认主题，所以只改几项也可以。

## CSS 写法

```css
/*
 * @name 夜航
 * @id yehang
 * @author 你的名字
 * @version 1.0.0
 * @mode dark
 * @description 深海军蓝配冰蓝主题色
 */
:root {
  --bg: #0D1320; --surface: #111827; --fg: #E2E8F3;
  --accent: #4FB3E8; --accent-fg: #A6D8F5;
}
.hm-h1 { font-weight: 700; }
```

- 开头注释里的 `@name` `@id` `@author` `@version` `@description` 对应 JSON 里的同名字段；`@name` 不写就用文件名。
- `@mode` 写 `light`、`dark` 或 `both`。不写时，文件里有 `color-scheme: dark` 就算深色，否则算浅色。
- 选择器恰好是 `:root` 的那几段里，认识的变量会提出来当颜色（见下表）；`--accent`、`--accent-fg` 当作主题色。其余规则原样当额外 CSS。

## 能改的颜色

| 变量 | 用在哪里 |
|---|---|
| `bg` | 窗口的主底色（标题栏、正文区、右栏） |
| `surface` | 侧栏、设置左栏、输入框底色 |
| `raised` | 浮层、菜单、对话框、提示条 |
| `hover` | 悬停时的浅底 |
| `line` `line-2` | 细线和边框（`line-2` 深一档） |
| `fg` `fg-2` `fg-3` | 正文、次要文字、时间和计数 |
| `body-fg` | 正文文字的颜色（默认是 `fg` 往底色淡 8%，比标题略浅） |
| `h-fg` | 正文里标题的颜色（默认同 `fg`） |
| `link` | 正文里链接的颜色（默认同主题色文字色） |
| `quote-line` | 引用左边的竖线 |
| `tk` | 正文里 Markdown 符号（`#`、`**`） |
| `code-bg` `code-bg-alpha` `icode-bg` | 代码块、半透明代码底、行内代码 |
| `sel-bg` | 选中文字的底色 |
| `mark-bg` `hit-bg` `hit-cur` `hit-line` | `==高亮==`、搜索命中、当前命中、滚动条上的命中刻度 |
| `ins` `ins-bg` `del` `del-bg` `warn` `warn-bg` | 新增、删除、提醒（浅底深字，各一对） |
| `note-bg` `note-bg-hover` | 批注原文的底色 |
| `hl-kw` `hl-str` `hl-num` `hl-com` `hl-fn` | 代码高亮：关键字、字符串、数字、注释、函数名 |
| `seg-track` `seg-thumb` | 分段控件的底槽和滑块 |
| `pop` `float` | 浮层阴影 |
| `scrim` | 对话框后面的遮罩 |
| `paper-cream` `paper-gray` | 「纸张底色」的米白、护眼灰 |

值可以是颜色、`rgba()`、`color-mix()`、阴影；不能带 `url()`、分号和花括号。

## 额外 CSS 里常用的类名

| 类名 | 是什么 |
|---|---|
| `.hm-h` `.hm-h1` … `.hm-h6` | 正文里的标题行 |
| `.hm-quote` | 引用 |
| `.hm-link` | 链接 |
| `.hm-strong` `.hm-em` `.hm-hl` | 加粗、斜体、高亮 |
| `.hm-editor .cm-content` | 整个正文 |
| `.side` `.panel` `.titlebar` `.statusbar` | 左栏、右栏、标题栏、状态栏 |

根元素上有三个属性可以用来写选择器：`data-mode`（实际是 `light` 还是 `dark`）、`data-skin`（当前主题的 id）、`data-theme`（用户选的外观，跟随系统时没有）。

出于安全考虑，额外 CSS 里的 `@import` 和指向网络、本机文件的 `url()` 会被去掉；字体和图片请用 `data:` 内嵌。CSS 最大 256 KB。

如果主题把界面改坏了，按 `⌘K`（Windows 上 `Ctrl+K`）搜「换回默认主题」。

## 放进主题市场

主题市场的目录就是这个仓库的 `public/themes/`：

1. 把主题文件（`你的-id.json` 或 `你的-id.css`）放进 `public/themes/`；
2. 运行 `npx vite-node scripts/theme-index.ts` 重新生成 `public/themes/index.json`；
3. `npx vitest run tests/themes.test.ts` 通过后提交 PR。

合进 `main` 以后，所有人打开「设置 → 主题」就能在主题市场里看到。更新主题时记得把 `version` 调高，已经装了的人会看到「更新」按钮。
