# 制作 HolyMark 主题

HolyMark 的主题是一份配置文件：颜色、材质（纸纹、木纹、毛玻璃）、字体、圆角和间距，可以带纹理图片，也可以给用户几个选项。主题不改变界面的结构：功能区、批注、对话框在所有主题下是同一个样子，只是颜色、材质和字体跟着变。字号、行距、版心宽度仍在「设置 → 编辑器」里由各人自己定；主题也不影响导出的 Word、PDF、HTML。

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
| `id` | 小写字母、数字和连字符，最长 48 个字符。不写就用名称生成。不能叫 `default`，也不能和随应用附带的主题（`suqian`、`yedu`、`xuanzhi`、`wumian`、`liquid`、`zhongduan`、`sumo`）重名 |
| `name` | 必填，最长 40 个字 |
| `author` `version` `description` | 选填。主题市场靠 `version` 判断有没有更新（`1.2.10` 比 `1.2.9` 新） |
| `light` / `dark` | 两组颜色，可以只给一组：只有深色的主题，换上时外观会自动切到深色；之后切回浅色时用默认配色 |
| `accent` | 主题色。写预设名（`indigo` `blue` `teal` `green` `amber` `red` `rose` `purple` `graphite`），或者浅色、深色各一对 `[主色, 文字色]`。自带主题色时，「主题色」一行会多出一个「主题自带」，用户仍可以换成别的 |
| `css` | 额外的 CSS，两种外观都生效。只想在深色时生效，选择器前面加 `:root[data-mode="dark"]` |
| `style` | 样式：字体、圆角、间距、图标线宽，不分浅深，见下文 |
| `images` | 纹理图片，`{ "名字": "data:image/webp;base64,…" }`，在颜色和材质里用 `var(--img-名字)` 引用 |
| `options` | 给用户的选项，显示在「设置 → 主题」里，见下文 |
| `backdrop` | 玻璃主题的背景，见下文 |
| `kit` | 界面套件，换掉控件本身，见下文。目前只有 `"glass"` |

没写的颜色沿用默认主题，所以只改几项也可以。

## 材质、样式和图片

一个纸张主题的例子：

```json
{
  "id": "kraft",
  "name": "牛皮纸",
  "images": { "kraft": "data:image/webp;base64,UklGR…" },
  "style": { "f-body": "\"Songti SC\", serif", "rs": ".6", "page-pad": "48px", "page-top": "28px", "r-page": "3px" },
  "light": {
    "desk": "var(--img-kraft) 0 0 / 256px #D9C9A8",
    "main-bg": "var(--desk)",
    "page": "#FBF8F1",
    "page-sh": "0 1px 2px rgb(60 40 10 / .08), 0 12px 32px rgb(60 40 10 / .12)",
    "pane": "#E8DDC6", "pane-line": "#D2C2A2",
    "bg": "#FBF8F1", "fg": "#2E2618"
  }
}
```

**材质**写在 `light` / `dark` 里，值是 CSS 的 background 写法（颜色、渐变、`var(--img-名字)` 加位置和尺寸都行）：

| 变量 | 是什么 |
|---|---|
| `desk` | 窗口最底下那层，桌面 |
| `pane` `pane-line` | 左右侧栏的底和分隔线 |
| `main-bg` | 正文区的底（写 `var(--desk)` 就和桌面连成一片） |
| `bar` | 标题栏和状态栏 |
| `ribbon-bg` | 功能区 |
| `page` `page-line` `page-sh` | 纸页：正文垫在一张纸上时，纸的底、边线和阴影 |
| `panel-sh` | 面板各自浮起时（`gap` 大于 0）的阴影 |
| `rim` | 液态玻璃套件（`kit: "glass"`）里面板的亮边，一般是一圈 1px 的内描边（`inset 0 0 0 1px …`）；画在面板最上层，贴边的并排参考、版本对比不会把它盖住 |

侧栏、正文区的纹理按窗口对齐，和桌面连在一起看不出接缝；纸页跟着正文滚动。

**样式**写在 `style` 里，不分浅深：

| 变量 | 是什么 |
|---|---|
| `f-ui` `f-head` `f-body` | 界面、标题、正文的字体。正文和标题字体只在用户没改过「设置 → 编辑器」里的字体时生效 |
| `head-w` `head-ls` | 标题的字重和字距 |
| `rs` | 圆角倍数，`1` 是默认，`.4` 更方、`1.3` 更圆 |
| `r-panel` `r-page` | 浮起的面板、纸页的圆角 |
| `gap` | 面板之间的缝，大于 0 时三栏各自浮起 |
| `page-pad` `page-top` | 纸页左右多出的内边距、离顶部的距离 |
| `blur` | 面板的背景模糊，只能写 `blur()` `saturate()` `brightness()` `contrast()` |
| `icon-stroke` | 图标线宽，默认 `1.75` |

**图片**只收 `data:` 内嵌的 png、jpeg、webp，每张不超过 1.5 MB。平铺用的纹理要四边无缝，做得浓一些也没关系，在主题里叠一层半透明的纸色就能压淡：`linear-gradient(rgb(255 254 251 / .3), rgb(255 254 251 / .3)), var(--img-paper) 0 0 / 256px #FFFEFB`。正文背后的纹理要淡到不干扰读字。

## 选项

```json
"options": [
  { "id": "sheet", "label": "版面", "hint": "纸页：正文垫在一张纸上", "type": "choice", "choices": [["paper", "纸页"], ["flat", "平铺"]], "default": "paper" },
  { "id": "grid", "label": "网格", "type": "toggle", "default": "on" }
]
```

- `type` 是 `choice`（2–5 项选一项，显示成分段控件）、`toggle`（开关，值是 `on` / `off`）或 `range`（滑块，要写 `min`、`max`，可选 `step`（默认 1）和 `unit`（如 `"%"`，最多 4 个字），`default` 写成字符串）；最多 8 个选项，名称不超过 8 个字比较好看。
- 选中的值写在根元素的 `data-o-<id>` 上，在 `css` 里按它改变量：

  ```css
  :root[data-o-sheet="flat"] { --page-pad: 0px; --page-top: 0px }
  :root:root:root[data-o-sheet="flat"] { --page: none; --page-sh: none }
  ```

  颜色和材质变量是用 `:root:root:root` 写进去的，按选项改它们时选择器也要写三个 `:root`；样式和图片变量用一个 `:root[data-o-…]` 就够。
- 滑块的值另外写成 CSS 变量 `--o-<id>`（纯数字，不带单位），可以直接算：`--g-desk: calc((1 - var(--o-clear, 60) / 100) * .8)`。
- 选项可以固定外观：`"mode": { "dark": "dark", "light": "light" }` 表示选了 `dark` 这一项就固定用深色；值写 `"system"` 表示这一项跟着系统的深浅走。这时「外观」一行变灰，并写明原因。只有一种外观的主题（`@mode dark` 或只写了 `dark`）应用后也一样。

## 玻璃主题（背景）

```json
"backdrop": { "window": true, "image": "dusk", "custom": true }
```

声明了 `backdrop` 的主题会多一项「背景」：

- `window`：透出桌面。只有 macOS、Windows 的桌面版有：窗口变透明，系统在后面铺一层毛玻璃（macOS 的侧栏材质、Windows 的亚克力）；
- `image`：主题自带的壁纸，填 `images` 里的名字；
- `custom`：用户自己选的图片，只存在那台电脑上。

主题里用 `var(--backdrop)` 引用这一层，把半透明的玻璃色叠在上面：`"desk": "linear-gradient(rgb(16 18 24 / .52), rgb(16 18 24 / .52)), var(--backdrop)"`。垫图时整层会模糊一次，看上去就是毛玻璃。玻璃色的不透明度请按「后面是纯白或纯黑」的最坏情况算，正文对比度不低于 4.5:1。

## 界面套件（实验性）

```json
"kit": "glass"
```

主题平常只换颜色、材质和字体，界面结构不动。写了 `kit` 的主题会连控件一起换：`"glass"` 是「液态玻璃」主题用的那一套（[Liquid Glass UI](https://github.com/bilalgursen/liquid-glass)，WebGL2 绘制）：浮在壁纸上的按钮是会折射、会随按压形变的清透玻璃，分段的选中一格由玻璃透镜滑过去（标签的选中块是一枚平的小胶囊），开关和滑块换成玻璃组件；面板、对话框和菜单是磨砂的板子，里面的控件是扁平的胶囊。

- 套件只负责控件的样子和手感，颜色、壁纸仍由主题的 `light` / `dark`、`backdrop` 决定，所以可以用同一个套件做出不同配色的玻璃主题；
- 玻璃需要底下有颜色才看得出来，建议同时声明 `backdrop` 并给一张有色块的壁纸，面板用半透明的 `pane`、`main-bg`；
- 显卡不支持 WebGL2、或者背景选了「透出桌面」时，玻璃按钮退回同样形状的磨砂样式，功能不受影响；
- 换回别的主题，控件立刻还原。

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

值可以是颜色、`rgba()`、`color-mix()`、渐变、阴影；不能带 `url()`、分号和花括号（图片请放进 `images`，用 `var(--img-名字)` 引用）。

## 额外 CSS 里常用的类名

| 类名 | 是什么 |
|---|---|
| `.hm-h` `.hm-h1` … `.hm-h6` | 正文里的标题行 |
| `.hm-quote` | 引用 |
| `.hm-link` | 链接 |
| `.hm-strong` `.hm-em` `.hm-hl` | 加粗、斜体、高亮 |
| `.hm-editor .cm-content` | 整个正文 |
| `.side` `.panel` `.titlebar` `.statusbar` | 左栏、右栏、标题栏、状态栏 |

根元素上有这些属性可以用来写选择器：`data-mode`（实际是 `light` 还是 `dark`）、`data-skin`（当前主题的 id）、`data-theme`（用户选的外观，跟随系统时没有）、`data-o-<id>`（选项的值）、`data-backdrop`（背景：`window` / `image` / `custom`）。

出于安全考虑，额外 CSS 里的 `@import` 和指向网络、本机文件的 `url()` 会被去掉；字体和图片请用 `data:` 内嵌。CSS 最大 256 KB。

如果主题把界面改坏了，按 `⌘K`（Windows 上 `Ctrl+K`）搜「换回默认主题」。

## 放进主题市场

主题市场的目录就是这个仓库的 `public/themes/`：

1. 把主题文件（`你的-id.json` 或 `你的-id.css`）放进 `public/themes/`；
2. 运行 `npx vite-node scripts/theme-index.ts` 重新生成 `public/themes/index.json`；
3. `npx vitest run tests/themes.test.ts` 通过后提交 PR。

合进 `main` 以后，所有人打开「设置 → 主题」就能在主题市场里看到。更新主题时记得把 `version` 调高，已经装了的人会看到「更新」按钮。
