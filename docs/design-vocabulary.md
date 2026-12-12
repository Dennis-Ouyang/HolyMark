# HolyMark 设计词汇与动效规矩

改界面之前先读这一篇。人也好，AI 也好，改动都要按这里的规矩来；要破例就在这篇里写明理由。

来源：[Topinspo · Design Vocabulary](https://topinspo.design/vocabulary)。这个网站收了 75 个界面设计术语，每个词都配有改前/改后对比和一句「Say to AI」。本篇第一部分是把它落到 HolyMark 上的规矩，用的是这个项目实际在用的数值和写法；第二部分原样摘录与我们相关的那些「Say to AI」，作为对照。

HolyMark 的气质：**长篇写作工具，安静、克制、不抢正文**。网站上的数值是通用的，遇到"活泼"和"安静"冲突时，我们站安静那边：时长更短，幅度更小，回弹更轻。

---

## 一、动效规矩

### 1. 现成的工具，先用它们

| 要做的事 | 用什么 | 在哪 |
|---|---|---|
| 进场缓动 | `var(--ease)`，即 `cubic-bezier(.2,.8,.2,1)`（先快后缓） | `src/styles/app.css` 顶部 token |
| 退场缓动 | `var(--ease-out)`，即 `cubic-bezier(.4,0,1,1)`（先慢后快） | 同上 |
| 弹簧 | `var(--spring)` + `var(--spring-ms)`：stiffness 400 / damping 30，回弹约 3%，420ms 落定。旧 WebView 不支持 `linear()`，会自动退回 `--ease` / 220ms | 同上 |
| 条件渲染的弹窗、浮窗、提示条要有退场 | `<Presence>{cond && <X/>}</Presence>`，退场动画写在 `.leaving …` 规则里 | `src/components/Presence.tsx` |
| 按钮进入加载态 | 加 `.loading` 类，文字包在 `<span className="lbl">` 里，**文字不换** | `.btn.loading`，示例见 `ExportDialog.tsx` 的导出按钮 |
| 列表第一次出现时错峰进场 | `useStagger(group)`，返回 `{ cls, style }` 加到条目上 | `src/components/SidePanel.tsx` |
| 单选、分段切换 | `<Segmented>`，滑块用弹簧 | `src/components/Segmented.tsx` |

### 2. 时长与幅度

| 场景 | 时长 | 幅度 | 备注 |
|---|---|---|---|
| hover、颜色、边框变化 | 120ms | — | 不要更长 |
| 小浮层进场（菜单、下拉、浮窗、格式栏） | 120–160ms | `scale(.96–.97)` + 3–4px 位移 | 网站给的是 280ms / `scale(.92)`，对写作工具来说太慢太大 |
| 对话框进场 | 160–180ms | `scale(.98)` | |
| 退场 | 100–140ms | 往进来的方向退回去 | **退场比进场短** |
| 弹簧 | `--spring-ms` | 回弹 ≤ 3% | 关键帧里手写的回弹也不超过 `scale(1.04)` |
| 按下 | 按住 90ms ease-out，松开走弹簧 | 文字按钮 `.97`，图标按钮 `.94` | 已对 `.btn` `.ib` `.rb` 统一生效 |
| 错峰 | 每条间隔 40ms | 第 8 条以后一起进 | 只在第一次出现时错峰，平时重绘不重播 |
| 跳转高亮、闪烁提示 | ≤ 1s | — | 一次就停，不循环 |

### 3. 规则

1. **进场先快后缓，退场先慢后快。** 不要用 `linear` 做位移（转圈除外）。
2. **有进场就要有退场。** 新加的对话框、浮窗、提示条，用 `<Presence>` 包起来，并在 `.leaving` 规则里写退场。挂在 `document.body` 上的 portal（`Menu`、`Select`）不在 Presence 的 DOM 里，没有退场，进场做好就行。
3. **从哪来，往哪长（原点缩放）。** 浮层的 `transform-origin` 放在触发它的那个角或那个点：下拉放在按钮角上，右键菜单放在鼠标点上，格式栏放在选区那一侧。居中的对话框例外，从中心缩放。
4. **按钮的宽度和位置不能因为状态变化而跳。** 加载、成功、失败时都不换按钮文字；要显示状态，用叠加的图标或旁边的状态文字。
5. **等一下再显示加载。** 很快就能完成的操作，120–200ms 内不要出现转圈，免得一闪。
6. **弹簧只用在"落定"上**，比如滑块、开关、按下回弹。不要用在大面积位移或整页切换上。
7. **错峰只给列表首次出现用。** 打字、保存、增删一条时都不重播。
8. **每个动画都要尊重"减弱动态效果"。** `app.css` 里已有全局 `prefers-reduced-motion` 规则；新写的 JS 动画（`setTimeout`、`requestAnimationFrame` 驱动的）要自己判断。
9. **用 `scale`、`translate` 这类单独的变换属性，或者 `opacity`。** 不要去动画 `width`、`height`、`top`、`left`。唯一例外是分段滑块的 `width`。
10. **Windows 上避免半像素。** 定位用整数像素；静止状态不要留下 `translateX(-50%)` 这类会让文字发虚的变换。

### 4. 已经写明理由的例外

- **文件横条的纸张预览**（`src/editor/fileCard.ts`、`.hm-fpeek`）：文件卡片已改成横条，一叠纸的画法只在悬停图标 400ms 后出现的浮层里，静止的纸张不再常驻正文；浮层退场 100ms。
- **公式预览浮层**（`.hm-mathtip`）、批注浮层（`.hm-notebub`）、链接提示（`.hm-linktip`）挂在 CodeMirror 的 tooltip 层里，和 `Menu`、`Select` 一样不在 `Presence` 里，没有退场。
- **编辑器里的 DOM 菜单和小浮层**（`domMenu.ts` 的块把手菜单、批注的更多菜单、引用和脚注的悬停浮层、统一悬停提示 `Tooltip.tsx`）不是 React，不走 `Presence`；菜单关闭时加 `.leaving` 走 100ms 淡出，悬停提示直接消失（只是文字提示，没有退场更安静）。
- **侧栏抽屉**（窄窗口，`.app.narrow`）用 `translate` 200ms `--ease` 滑出。理由：这是一整块面板的进出，从屏幕边缘滑进来比淡入更好懂；时长仍在对话框档位内。
- **学院题图可以多色、用大色块**（`src/features/academy/`，`.ac-hero`、`.ac-art`）：学院首页的题图用深靛蓝底，叠放主题色色块和斜放的界面小样；每节课的题图按章节取一种主题色的浅底（工作区海蓝、编辑与排版靛蓝、文稿管理青碧、保存与版本松绿、版式与导出紫藤）。理由：学院是离开写作时才进来的地方，需要一眼分出章节、记得住。范围只限学院首页题图、课程卡片和课程页题图；学院里的导航、正文、按钮仍按本篇的规矩，写作界面本身不受影响。
- **写作时淡出界面**（`src/features/useHush.ts`、`.app.hush`）：连续打字约 2 秒后，标题栏、功能区、状态栏用 700ms `--ease-out` 淡到 0，两侧栏淡到 35%；动一下鼠标、按快捷键或焦点离开正文，按原来的 300ms 回来。理由：这不是对某次点击的回应，而是写字时外框慢慢退到背景里，快了反而会被眼角注意到；回来时走原时长，不让人等。只动透明度，不挪任何东西，版面不跳。
- **改动痕迹、滚动条标记**（`src/editor/changeMarks.ts`、`src/components/ScrollMarks.tsx`）：画在 CodeMirror 的图层和正文旁的绝对定位层里，跟着重算出现、消失，没有退场；改动竖线第一次出现时淡入 160ms，之后打字只改位置和高度，不重播。滚动条标记 `pointer-events: none`，不挡滚动条。
- **首次使用提示放不下时换成一行**（`src/features/academy/tips.tsx`）：完整卡片在讲解对象外面放不下（比如 1440 宽窗口里的 ⌘K、导出窗口），换成「标题：要点、要点」一行加「查看教程」；一行也放不下就这次不出，不算看过。提示讲的东西被对话框盖住、挂靠的状态没了（功能区换了页签、退出阅读模式），提示随之收起。

---

## 二、视觉与交互规矩

- **浅底深字（Tint & Shade）**：状态标签、提示条、选中态用同色系浅底（8–14%）配同色深字，不用纯色实底。现成的 token：`--accent-soft` / `--accent-fg`，`--ins-bg` / `--ins`，`--del-bg` / `--del`，`--anno` / `--anno-line`。
- **遮罩（Scrim）**：一律用 `var(--scrim)`，浅色 28%、深色 50%，不要在组件里写死 rgba。
- **一个区域只有一个主按钮**（`.btn.acc`），其余用普通 `.btn` 或文字链接。
- **次要文字分级降灰**：正文 `--fg`，次要 `--fg-2`，时间和计数 `--fg-3`。
- **细线描边**：分组优先用留白，留白不够再用 `--line` 细线；不要叠加粗边框和阴影。
- **先做后撤销，代替"确定吗"**：可撤回的操作直接执行，再弹带「撤销」的提示条（`say(msg, { label: "撤销", run })`）。确认弹窗只留给真正无法撤回、而且会影响文件以外东西的操作。
- **会跳动的数字用等宽数字**：字数统计、进度、页码，用 `font-variant-numeric: tabular-nums`。
- **长文件名在中间截断**，保住扩展名和区分用的后缀。
- **快捷键提示右对齐、弱化**，统一用 `kbd()` 生成。
- **Tabs 和分段控件不要混用**：切换"页面"用标签，切换"同一份内容的不同看法"用 `Segmented`。

### 圆角与描边（主题卡片上反复返工后定下的写法）

圆角元素上的边框、选中框、遮罩，四角最容易出两种毛病：**四角比四边粗**、**边角漏出一圈浅色**。根子都是「两条圆角曲线没对齐」或「同一条边被抗锯齿了两次」。照下面写：

1. **描边、选中框画在元素里面，不往外扩。** 用 `::after { inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 Npx … }`，和元素自己的裁切是同一条曲线。不要用 `box-shadow: 0 0 0 2px` 往外画：外圈的外弧半径是 `r + 2`、内弧贴着 `r`，两条弧对不齐，WebKit 下四角明显发粗。要表达「选中」就把描边加粗到 2px，不要再叠一圈外框。
2. **盖在圆角元素上的东西放进同一个裁切里。** 遮罩、高光、悬停层做成这个元素的子元素（父级 `overflow: hidden`），不要做成兄弟元素、各自再写一遍 `border-radius` 叠上去。分开裁切时，两条边各被抗锯齿一次，边缘那一像素会透出底下的颜色。边框、选中框的层级压在遮罩上面（`z-index` 高于遮罩）。
3. **大块的圆角卡片用平滑圆角。** 普通 `border-radius` 是圆弧直接接直线，曲率在接口处从 0 突变到 1/r，眼睛看得出一道折。作为视觉主体、圆角 ≥ 12px 的卡片（现在是主题卡片的小样 `.thv`），用曲率连续的平滑圆角：半径 14px、平滑度 60%，接近 Figma 的 corner smoothing，由 `scripts/squircle.py` 生成九宫格遮罩（`-webkit-mask-box-image`，实心一张裁切、1px 和 2px 环形各一张描边），任意宽高都适用。描边也用同一套形状挖出来（`::after` 铺底色、环形遮罩挖边），不要在平滑圆角的元素上再用 `border-radius` 的内阴影，两种曲线对不上。写在 `@supports` 里，不认识的浏览器退回 `border-radius`。按钮、输入框、菜单这些小圆角控件仍用普通圆角。
4. **遮罩下面的阴影挪到父级。** 遮罩（`mask`）会把元素自己的 `box-shadow` 一起裁掉，平滑圆角元素的投影用父级的 `filter: drop-shadow(…)`，它跟着遮罩后的形状走。
5. **嵌套的圆角要同心。** 外层圆角 = 内层圆角 + 两者之间的间距（例：小样 14px，里面距边 5px 的勾选圆半径 9px）。
6. **圆角写成 `calc(Npx * var(--rs, 1))`**，主题能整体调圆或调方（`--rs`）；平滑圆角的遮罩尺寸是固定的，不跟 `--rs` 走。
7. **改完放大到 4 倍看四角**（Playwright `deviceScaleFactor: 4` 截图后放大），深色、浅色外观各看一次：描边四角和四边一样粗、边缘没有浅色细线、曲线没有折点，才算过。

## 二之一、图标与窄窗口

### 图标只从 Tabler Icons 取

- **所有图标都用 [Tabler Icons](https://tabler.io/icons)（MIT）**，不在组件里手画 `<svg>`，也不混用别的图标库或 emoji。找不到合适的，先在 Tabler 里换个说法搜（它有五千多个），再不行就在这里写明理由。
- **只有一个入口**：`src/lib/icons.ts` 里加一行 `import`、在 `RAW` 里起个名字；React 里用 `<Icon name="…" />`，编辑器这类不是 React 的地方用 `iconSvg(name, size, stroke)`。
- **默认线条版（outline）**，24 格、1.75 线宽，常用 16px，次要位置 14px。**实心版（filled）**只用在很小、需要一眼看出方向的地方（比如折叠三角 `caretFill`），名字以 `Fill` 结尾，`iconSvg` 和 `<Icon>` 会自动改成填充。
- **10–12px 的小图标**（勾选框里的勾、半选的横线）线条会发虚，用 `iconSvg` 的第三个参数加粗到 3.25–3.5，不另画一套。
- **不算图标、可以自己画的**：表达数据的图形（待办父项的进度扇形 `.hm-pie`）、学院题图里的界面小样（`features/academy/art.ts`）。

### 窄窗口（`.app.narrow`，≤ 1100px）

- **带文字的控件放不下时收成图标，不换行、不挤成竖排。** 标题栏的搜索框窄窗口下收成和右边一样的图标按钮（同一个 `search` 图标、同样 28px 见方、同样的悬停和按下），文字和 `⌘K` 键帽藏起来，提示改由悬停提示给；宽窗口恢复原样。新加的标题栏控件照此办理，并且一律 `white-space: nowrap; flex: none`。
- **放不下的文字在边上渐隐，不硬切。** 标题栏路径真的被挤掉时（App 里量出 `scrollWidth > clientWidth` 才加 `.clip`），右端 28px 用 `mask-image` 渐隐；没被挤掉时不加，免得把完整的字也淡掉。
- **课程步骤图示**（`StepArt.tsx`，`.ac-fig`）：每节课挑一个需要「看一眼才懂」的步骤，在说明下方画一张界面小样，演示做完这一步会看到什么；能对比的画成「之前 → 之后」两栏，上方用 12px `--fg-3` 小字标明状态。图示在正文里，所以不享受题图的配色例外：`--surface` 浅底、`--line` 细线框、12px 圆角，浮起的小样用 `--raised` 加 `--float`，选中态浅底深字，颜色取主题 token，深色模式直接可用。小样照真实界面画（任务列表是圆形勾选框、做完的项变灰加删除线……），界面改了图示跟着改。容器窄于 480px 时两栏改成上下排，箭头转向下。
  - **图示的动效是本篇唯一的循环动效**，理由：图示的任务就是「演示一个动作」，静止的画面只能看结果、看不到过程。约束：每张一个 6 秒慢循环，只演示这一步的那个动作（菜单高亮逐项下移、整节拖到落点、单元格随 Tab 前进、柱子逐根长高……）；位移不超过一个控件的距离，关键帧回弹不超过 `scale(1.04)`；指针用 Tabler 实心 `pointer`；滚出视口（`IntersectionObserver`）就暂停。系统要求减弱动效时 `animation: none`，停在最终画面——不能沿用全局的「时长压成 1ms」，那会让循环动画高速闪烁；所以静态样式写的就是做完这一步的样子。
  - 第 17 课演示主题色本身，用的是 `settings.ts` 里各主题色的浅色取值，写在 `academy.css` 里，只此一处。
- **动手试试**（`LessonPractice.tsx`、`practices.ts`）：正文里就能完成的课（第 3–8、12–14 课）在步骤后面放一块练习，比正文栏宽（最宽 960px，居中伸出去），`--surface` 底、细线框、14px 圆角。左边是真的编辑器（斜杠菜单、块把手、浮动格式栏、批注、表格、公式补全都是正文里那一套，不另画假的），右边 260px「跟着做」：当前一步浮起（`--raised` + `--float`），做到了按编辑器里的实际内容自动打勾（绿底白勾，240ms 轻弹），顶栏一句「在这里随便改，不会影响你的文稿」和「重来」；全部做完时这句淡出、换成 `--ins` 色的「✓ 都做到了，点「重来」可以再练一遍」（两句叠在同一格里换着淡入，进场 200ms、退场 160ms），不另加一行，练习区高度不变。窗口窄于 1064px（练习区窄于 720px）时「跟着做」移到编辑器上方。练习区不用 `container-type`、不 `overflow: hidden`：前者会把里面 fixed 定位的浮层（斜杠菜单、补全）圈在练习区里，再被后者裁掉；圆角由里面各块自己画。
  - **练习编辑器有焦点时，快捷键和原生菜单的编辑命令都交给它**（`practiceBus.ts`，在 `useCommands` 的命令入口先问一句），不会改到学院底下的正文；Esc 只离开练习编辑器，不关学院。块把手和落点线挂在 body 上，学院开着时提到层级 49（学院 48、对话框遮罩 50）。
- **大屏不留半边空白。** 卡片网格类页面（学院首页 `.ac-cards`）不给外层设固定最大宽度，卡片用 `auto-fill` 铺满正文区，列数随窗口增加，最多 6 列，再宽就把卡片放大；只有要逐行读的文字（简介、「接着读」、附录列表）限在 680px 内。正文、课程页这类阅读版面仍限宽居中。
- **文字压在图上时，在文字下面淡入一层同底色的渐变阴影。** 学院首页题图比正文区宽时（容器查询 `≤ 980px`），界面小样会滑到标题底下：`.ac-hero::after` 用题图底色从下往上渐变（220ms `--ease` 淡入），标题和副标题再加一层同色的柔和文字阴影。阴影的颜色取自底色，不用纯黑；宽的时候不出现。

### 软件更新

- **后台的事不打扰写作。** 自动更新打开时，启动 8 秒后和每 6 小时在后台检查，找到新版本就悄悄下好；下载过程、检查失败都不出声，下好了才在标题栏搜索框左边出现「新版本 x.y.z」小按钮（`.updchip`，浅底深字，进场 150ms 从右侧淡入、退场 110ms）。窄窗口收成 28px 的图标按钮（Tabler `circle-arrow-up`）。
- **更新按钮的位置跟着左栏走。** 左栏看得见时，按钮在左栏底部个人栏的右侧（`.upddot`，24px 主题色实心圆、白色 `arrow-up` 图标，浮窗从按钮上方长出来、原点在左下角）；左栏收起、专注模式、窄窗口抽屉关着时，才在标题栏显示 `.updchip`。两处不同时出现。实心圆配白色图标是产品负责人指定的例外：它是左下角唯一需要被注意到的东西，浅底深字在一排灰色图标里不够醒目。
- **按钮文字整个过程不变。** 下载、安装时只把图标换成同样大小的进度细环（`.upd-ring`，没有总大小时转圈），宽度不跳。
- **更新浮窗**（`.hm-float.updpop`，340px）从按钮右下角长出来：版本号和 `.tag`「新版本」、`--fg-2` 的一行「你现在用的是 x，重新启动前会先保存正在写的内容。」、按小标题分组的更新内容（取 CHANGELOG 这一版，最高 260px 可滚动）；底部细线下面「稍后」和唯一的主按钮等宽、填满整行（下好了是「重新启动并更新」，没下是「下载并更新」，按下后 `.btn.loading`），不另写状态文字，进度看标题栏按钮上的细环。
- **手动检查**（macOS 应用菜单「检查更新…」、⌘K、设置 → 关于）每一步都看得见：已是最新版本用提示条说一声，出错用人话说明原因（`updateError`）。设置 → 关于里的「软件更新」一行用设置的通用行布局：状态写在说明里，右边一个按钮。
- **更新后第一次启动**用提示条说「已更新到 HolyMark x」，带「更新内容」打开发布页，不弹窗。

### 左栏底部的个人栏

- **Mac 和 Windows 一样**（`src/features/profile/UserBar.tsx`，`.userbar`，高 44px，上面一条 `--line` 细线）。左边是圆形头像（22px）和昵称，昵称放不下时右端 20px 渐隐（量出来才加 `.clip`）；右对齐依次是：有新版本时的更新按钮、学院（Tabler `school`）、设置（`settings`），都是 28px 的 `.ib`。
- **点头像和昵称**打开个人菜单（`.hm-float.up.usermenu`，从按钮上方长出来，原点左下角，进场 4px 上移 + `scale(.97)`，退场 110ms）。菜单只放「和自己有关、偶尔用一下」的东西：抬头是 32px 头像、昵称和 `--fg-2` 的「今天写了 +n 字」（等宽数字）；细线之间是「外观」和一个 `Segmented`（跟随系统 / 浅色 / 深色）；下面依次是「个人资料…」「快捷键」「检查更新…」「反馈问题」「关于 HolyMark」，每项左边一个 15px 图标，选中态浅底深字，方向键上下移动、Esc 关闭。学院和设置已经在栏上，菜单里不重复。
- **换头像、改昵称只在「设置 → 通用 → 个人资料」里**，菜单里只给「个人资料…」这个入口，不在菜单里直接编辑。头像那一行：40px 头像（悬停盖一层 `var(--scrim)` 和相机图标，点了选图片）、「选择图片… / 更换…」按钮、文字链接「移除」（先做后撤销）。
- **昵称就是批注署名**（设置 → 通用里的同一项）；**头像只存在这台电脑上**（localStorage，裁成 160px 正方形 JPEG），不写进文件。头像统一用 `.hm-avatar`：自己的有图显示图，没图显示名字第一个字（浅底深字主题色）；别人的只显示第一个字（中性灰）。批注浮层抬头 18px、右栏批注署名前 16px。

### 设置对话框

- **尺寸**：最大 1000 × 680，左栏 224px（`--surface` 底，右边一条 `--line` 细线），顶部「设置」15px 加粗。每一页一行：16px 图标 + 14px 名称，高 34px，选中浅底深字（图标一起变色）；「关于」和前面的页之间画一条细线。窗口窄于 820px 时左栏收成 60px，只剩图标，名称放进悬停提示；顶部「设置」两个字换成齿轮图标，比下面各页的图标大一号（20px）、线条粗一档（2.25）、颜色用 `--fg`，当作标题。
- **不落在半像素上**：`.scrim` 在窗口宽高是奇数时右边、下边多垫 1px（`round()`），居中的对话框永远在整数像素上；`.prow` 上内边距 11px 加 1px 细线、文字行高用整数像素，控件垂直居中也是整数。
- **每一行**（`.prow`）：名称和说明靠左、占满剩下的宽度，控件靠右（最宽 460px）。开关带文字时，文字在开关左边，开关贴着右边缘，所有开关上下对齐。一页里要分组时用 `.psec` 小标题（14px 加粗 `--fg`）。
- **只有图标的单选**用 `<Segmented icons={…}>`（`.segm.pill`）：每格 26px 的圆，几格拼成一个胶囊，滑块也是圆的、走弹簧；文字改成悬停提示和 `aria-label`。图标 16px，四周正好 5px，不落在半像素上；笔画偏向一侧的图标（月牙）按墨迹重心做 1px 视觉居中（`data-icon` 上单独写）。整个胶囊 `will-change: transform` 单独成一层，滑块和按钮按同一个原点取整（否则 WebKit 在半像素位置上会把滑块和图标分别取整，差出半个像素）。目前用在「外观」（跟随系统 `device-desktop`、浅色 `sun`、深色 `moon`），设置和个人菜单是同一个控件。

### 正文版式（默认值）

- **以 16px 正文为基准**：正文行高 1.6（25.6px）、字距 normal；版心 44 字（约 700px），左右各留 24px。行距、版心仍可在设置和「本文显示」里改。
- **标题**：H1 2em / 行高 1.1 / 700 / 字距 -0.025em；H2 1.3125em / 1.25 / 650 / -0.02em；H3 1em / 1.35 / 600；H4–H6 不再放大，靠字重和颜色区分。全用 em，跟着正文字号走。
- **代码块**：13px / 行高 20px（`.8125rem` / `1.25rem`），不随正文字号变。
- **字体**：标题、正文是默认的苹方（Windows 微软雅黑）时，西文另配一组，中文仍落到苹方 / 雅黑（`editorFont`，`src/lib/settings.ts`）：标题西文用 Iowan Old Style 一路退到 Palatino 的旧式衬线，正文西文用系统界面字体（SF / Segoe UI）。用户换了别的字体就照原样用，不再加。
- **颜色**：正文用 `--body-fg`，默认比 `--fg` 往底色淡 8%（浅色约 `#28292C`），标题仍用 `--fg`，标题比正文略重一点。
- 批注页边的编号圆标收到 `right: -24px`，正好落在 24px 页边里。

### 主题（设置 → 主题）

- **主题是一份配置，换的是 token，不换结构。** 一套主题是浅色、深色两组 token（可以只给一组），加上可选的主题色、样式、纹理图片、选项、背景和少量额外 CSS（`src/lib/themes.ts`，写法见 `docs/themes.md`）。界面代码照旧只写 `var(--bg)` 这些 token，不为某个主题写特例；功能区、批注、对话框、菜单在所有主题下是同一个样子，只是颜色、材质、字体、圆角跟着变。正文多了四个可换的 token：`--body-fg`（正文文字）、`--h-fg`（标题）、`--link`（链接）、`--quote-line`（引用竖线），默认分别等于 `--fg` 往底色淡 8%、`--fg`、`--accent-fg`、`--line-2`。
- **材质 token**：`--desk`（窗口最底下那层，桌面）、`--pane` / `--pane-line`（侧栏）、`--main-bg`（正文区）、`--bar`（标题栏、状态栏）、`--ribbon-bg`（功能区）、`--page` / `--page-line` / `--page-sh`（纸页）、`--panel-sh`（浮起的面板）。值是 CSS 的 background 写法，可以引用主题图片 `var(--img-名字)`。主题给了任何一项材质（或样式、图片）时根元素带 `data-material`，侧栏、正文区、吸顶的文件夹名的纹理按窗口对齐（`background-attachment: fixed`），看不出接缝；纸页跟着正文滚。功能区放不下时，两头的渐隐改成给按钮加遮罩，不再垫 `--bg`。
- **样式 token**（不分浅深）：`--f-ui` `--f-head` `--f-body`（界面、标题、正文字体；正文字体只在用户没改过「设置 → 编辑器」时生效）、`--head-w` `--head-ls`（标题字重、字距）、`--rs`（圆角倍数，界面里 4–12px 的圆角都写成 `calc(Npx * var(--rs, 1))`）、`--r-panel` `--r-page`、`--gap`（面板之间的缝，大于 0 时三栏各自浮起）、`--page-pad` `--page-top`（纸页的内边距和离顶距离）、`--blur`（面板的背景模糊）、`--icon-stroke`（图标线宽）。
- **纹理图片**：随应用附带的在 `src/features/themes/textures/`，由 `scripts/theme-textures.py` 生成，周期噪声加纤维，四边无缝平铺，WebP，单张不超过 300 KB。图本身做得浓一些，主题里用一层半透明的纸色压到合适的浓淡（`linear-gradient(纸色 / α, 纸色 / α), var(--img-…)`），正文背后的纹理要淡到不干扰读字。第三方主题只能用 `data:` 内嵌的 png / jpeg / webp。
- **主题卡片的操作**：已安装的卡片悬停小样时盖一层深色遮罩（`var(--scrim)` 叠两层），中间浮出两个 38px 圆形图标按钮：「应用」（`check`）和「设置」（`adjustments-horizontal`，主题没有选项时不出现），按钮从下方 4px 升上来；键盘移进来、设置浮层开着时遮罩保持显示。正在用的主题「应用」按钮是主题色文字，点了没有反应。
- **主题的选项**：点「设置」，从按钮处长出一个 400px 宽的浮层（`.pop.thset`，挂在 body 上 fixed 定位，`transform-origin` 对准按钮，下方放不下就朝上，两边都放不下就夹在窗口里），标题统一写「主题设置」，不加小字说明。一行一项：开关和名称在同一行、开关贴右边缘；几选一（`<Segmented full>`）和滑块（`.hm-range`，右边是等宽数字的当前值）占满一行、放在名称下面。改了立刻存下；不是正在用的主题，底部给一个「应用」。点外面、Esc 收起（Esc 只关浮层，不关设置窗口）；滚动设置页时浮层跟着按钮走，按钮滚出可见区域才收起。选项写到根元素的 `data-o-<id>` 上，主题的额外 CSS 按它改 token；存在 `themeOpts[主题 id]` 里，换主题再换回来还在。外观被固定时，设置里的「外观」和个人菜单里的「外观」都变灰，说明写清原因：只有一种外观的主题（夜读、终端）写「「某某」只有深色外观」；选项固定的（雾面的「深色玻璃」）写是哪个选项、选了什么，选「跟随系统」时外观跟着系统走、同样不能手动切。
- **主题样式不用 `<style>` 标签写**：主题的 CSS 挂在 `document.adoptedStyleSheets` 上（老系统退回 `<style id="hm-theme">`）。桌面版会给页面里的 `<style>` 加 nonce 并写进 CSP，CSP 一旦带 nonce，`'unsafe-inline'` 就失效，运行时插入的 `<style>` 整段被拦下；所以 `index.html` 里也不要写内联 `<style>`（有测试检查）。
- **玻璃主题（背景）**：主题声明 `backdrop` 时多一项「背景」：透出桌面（只有 macOS、Windows 的桌面版有，窗口透明，系统在后面铺侧栏材质（Sidebar）/ 亚克力）、主题壁纸、我的图片（缩到长边 2400px、JPEG，存在 localStorage，不写进主题；去掉先做后撤销）。垫图时整层 `--desk` 模糊 40px 当毛玻璃。玻璃色的不透明度按「后面是纯白或纯黑」的最坏情况取，正文对比度不低于 4.5:1；深色玻璃配浅色字，浅色玻璃配深色字，不做按背景自动判断字色（背景一直在变，字色跟着跳更难读）。透出桌面时对比度交给系统材质，页面只补一层很薄的纯白（深色纯黑），侧栏不另叠、正文区再薄薄一层：不要用带色相的灰去叠，半透明的中性灰盖在彩色上只会降饱和、压对比，叠几层就像蒙了灰。Windows 上玻璃主题的滚动区不垫不透明底，文字用灰度抗锯齿，这是透明窗口的代价。
- **主题页的结构**：「外观」「主题色」两行，然后是「已安装」和「主题市场」两组卡片网格（`.thgrid`，每张最窄 176px，`auto-fill` 铺满）。卡片上半是 96px 高、14px 圆角的界面小样（`.thv`，设 `width: 100%` 且 `.thpick` 设 `align-items: stretch`，避免 macOS WebKit 下 `<button>` 里纵向 flex 子项收缩；内容为侧栏、标题、三行正文、主题色按钮，颜色全取那套主题自己的，带材质的主题把桌面、侧栏、正文区的纹理也画上，纹理平铺尺寸减半；当前外观不支持时画它唯一的那种外观），下半是名称、「仅深色 / 仅浅色」`.tag` 和一句说明。小样属于「表达数据的图形」，可以自己画。
- **选中态**：小样里面 2px `--accent` 描边，平时 1px `--line`、悬停 `--line-2`；小样和描边都是平滑圆角（写法见上文「圆角与描边」）。左下角 18px 主题色实心圆配白勾（半径 9px，距左下 5px，与 14px 小样圆角同心；和主题色色板 `.sw` 同一种画法），进场 140ms 从 `.6` 放大；右上角悬停出现的卸载按钮 8px 圆角、距右上 6px，同样同心。
- **换主题直接生效，不弹确认**；整页用 View Transitions 淡入淡出 180ms（系统要求减弱动态效果时直接换）。启动时在 React 渲染前先画好主题（`main.tsx`），不闪默认配色。
- **只有一种外观的主题**：换上时把「外观」切过去；之后用户切到另一种外观，用默认配色，「外观」一行的说明写明「『暮山』只有深色外观，浅色时用默认配色」，不锁住外观控件。
- **卸载、导入都先做后撤销**：卸载按钮只在悬停卡片时出现在小样右上角；导入后立即换上，提示条带「撤销」。
- **主题市场**：先取 GitHub 上 `public/themes/index.json`，连不上就用随应用附带的同一份目录，在标题右边用 12px `--fg-3` 小字说明，不弹错误。目录还没取到时放三张静止的空卡片占位，不转圈。安装按钮用 `.btn.sm.loading`，最窄 56px，文字不换；装好后弹「已安装」，提示条带「换上」。
- **主题出问题时的退路**：⌘K「换回默认主题」，带撤销。

## 二之二、新功能加的规矩

新功能的样式放在 `src/styles/features.css`，组件和编辑器扩展尽量放进新文件（`src/features/`、`src/editor/features.ts`），共用的大文件里只加接线。

- **浮层外观**用 `app.css` 的 `--float`（见下文「叠层阴影」），新功能不另定义 token。新做的浮层用 `.hm-float`（`position: fixed`，`--raised` 底，容器圆角 12px、里面的控件 8px，进场 150ms `floatIn`、退场 110ms `floatOut`，包在 `<Presence>` 里）。
- **小标签 `.tag`**：浅底深字，默认是主题色（`--accent-soft` / `--accent-fg`）；`.tag.soft` 是提醒用的琥珀色（`--warn-bg` / `--warn`，都在 `app.css`），只用于「提醒你看一眼、但不是错误」的信息。
- **等宽数字 `.num`**：会变的数字一律加。
- **只标出、不改**：程序发现但不该替用户决定的地方（比如重复字词），在正文里用 `--warn` 的细波浪下划线 `.hm-repeat` 标出，改到那几个字时标记自动消失。不用红色，红色留给错误和删除。
- **从触发点长出来**：从功能区按钮打开的浮层贴着按钮下沿、`transform-origin` 放在按钮那一侧；从 ⌘K 打开、没有触发点的，放在正文区右上角，原点在右上角。

- **补全列表 `.hm-ac`**：CodeMirror 的补全浮层也用 `--float` 外观；每一项是「名称（等宽）、弱化的说明、右对齐的预览」。补全只在特定位置出现（比如公式里的 `\`），正文里打字不弹。补全列表开着时，同一处的错误提示（「公式有误」）先藏起来，免得两层浮层叠在一起。
- **符号面板这类「连续点」的浮层**：按下时 `preventDefault`，焦点一直留在正文里，可以连着点；Esc 或右上角的叉关闭，关闭后焦点回到正文原来的位置。

- **文献、脚注的悬停浮层**：阅读模式和编辑时用同一套（文献 `.hm-citetip`：题名、作者和年份、出处；脚注 `.hm-fntip`），不另做一套外观。缺了的文献写「文献库里没有 @key」。
- **悬停提示只有一个 `.hm-tip`**：要异步算内容的（文件树悬停显示字数），在元素上写 `data-tipsrc`，用 `setTipSource` 登记，由 `TooltipLayer` 统一显示，不自己再画一个。
- **图片放大 `.lightbox`**：遮罩 `var(--scrim)` 加 2px 模糊；第一张从正文里原来的位置长出来（量出原位和终点，`transform` 260ms `--ease`），之后翻页只淡入；退场 110ms 淡出并缩到 .97，比进场短。图注和「第几张」放在图片下方的小牌子里，计数用 `--fg-3` 等宽数字。缩放以指针处为中心，静止时位移取整数像素。
- **打开链接只有一个入口**（`editor/links.ts` 的 `openLink`）：编辑时 ⌘ / Ctrl + 点击、阅读模式单击、文件横条、跨文件 `.md#锚点` 都走它；锚点按 Pandoc 规则找，找不到用提示条说明，跳转记进返回 / 前进。后端拦下（比如不直接打开程序和脚本）时，提示条显示后端给的原因。
- **阅读模式**：只是「不能编辑」，不换一套样式：版式、字体、颜色都和编辑时一样，只把编辑用的控件（图片工具条、表格工具条、批注小图标）藏起来，链接显示手形、图片显示放大镜。

- **斜杠菜单 `.hm-slash`**：外观和插入文件浮层一样（`.ins`），从光标处长出来、下面放不下就翻到上方；每一项是「图标容器、名称、右对齐的弱化快捷键」。分组标题用 `.ins-gh`。只在行首的「/」「、」后出现，代码块、公式里不出现；筛不出东西就自己收起，不留一个空浮层。

- **块把手（N8）**：所有块共用一个把手（`blockHandle.ts` 的 `handleProviders`，列表的提供者先问），悬停时出现在版心左侧、和块的第一行垂直居中。菜单顺序固定：转换类型（只有文字块有）→ 细线 → 在下方复制一份、复制内容、上移、下移（标题写「整节上移 / 下移」）、显示源代码 → 细线 → 「删除」（`--del` 红色）。移动整节后弹「已把「X」移到「Y」之后」带「撤销」；普通块的移动不弹提示，⌘Z 撤销。目录里拖动标题，落点是一条 2px 的 `--accent` 细线（`.ol-drop`），和正文里的 `.hm-dropline` 一样。
  - **拖到滚动区边缘自动滚动**：拖动时指针离正文滚动区（或学院页面）上下边缘 48px 以内就开始滚，越靠边越快，最快每帧 16px；拖出窗口外按最快速度滚。滚过以后重新取落点，滚出来的位置也能放下；左右拖改层级时不滚。
  - **撤销回到被操作的那一块**：拖动、删除、复制块，以及拖动、菜单改列表之前，若光标不在这一块里，先把光标放到这一块开头（不滚动、不进撤销历史，`undoAnchor.ts`）。撤销、重做恢复的是改动前后的光标，原来光标还停在上次打字的地方，撤销会跳到不相干的位置。
  - 别处嵌的编辑器（学院练习）给外框加 `.hm-handle-area`，和正文的 `.scroller` 一样把左边放把手的留白算进正文，否则指针往把手走就被当成离开正文、把手消失。
- **「显示源代码」的说法统一**：把手菜单、文件横条「更多」里写「显示源代码」；表格、图片工具条上的窄按钮写「源代码」，悬停提示是「显示源代码」。

- **并排参考（N20）**：正文右边的只读面板，`--bg` 底，左边一条 `--line` 细线隔开，进场从右侧 12px 淡入（200ms `--ease`）；顶部 40px：文件图标容器、文件名（中间截断）、`.tag`「参考」、关闭。左边缘拖动调整宽度、双击恢复默认。打开时右栏收起、关掉恢复；窄窗口（< 1100）用 `Segmented`「正文 | 参考」二选一。
- **对比页里逐段处理（N19）**：按钮只在悬停那一段时出现在右上角（`--raised` + `--float`），不常驻，免得满屏按钮。

- **纸张底色**：`--paper-cream`、`--paper-gray` 两个 token，深浅色各一套（米白 / 暖黑，护眼灰 / 深灰），只铺在正文区（`.main .scroller`），侧栏、标题栏、右栏不变。
- **段落聚焦**：开着就一直生效，不看编辑器有没有焦点（原先只在有焦点时生效，从菜单、设置里打开时焦点不在正文，看上去像没开，点侧栏又整页闪回）；光标所在段落以外的块降到 35% 不透明度，160ms 过渡。只作用于正文，学院练习、并排参考不受影响，阅读模式下不淡化。
- **打字机滚动不做动画**：每次按键都在移动，平滑滚动会和编辑器自己的滚动校正互相打断，所以直接到位（这条是「滚动要平滑」的例外）。

## 二之三、教学引导（学院、导览、首次使用提示）

文案以 `docs/academy-copy.md` 为准，代码里的文字集中在 `src/features/academy/content.ts`。

- **同一时间只有一项教学引导**：四步导览进行时不弹功能提示；功能提示一次只出一张，不抢正文焦点。
- **提示不压住它讲的东西**：讲版本的提示放在版本面板旁边，讲斜杠菜单的提示放在菜单旁边，都不盖在上面；光标所在的那一行也不压。按偏好的方向依次试，哪儿都放不下时放在空间最大的那一侧（`tips.tsx` 的 `place`）。
- **功能提示**用 `.hm-float`，贴着它讲的那个面板、浮层或按钮，`transform-origin` 放在那一侧，不画箭头；进场 150ms 从那一侧长出（位移 4px、`scale(.97)`），退场 110ms；标题、最多三条要点（加粗短标题 + `--fg-2` 说明），底部「查看教程」是文字链接，「知道了」是普通 `.btn`，不用主按钮。
- **补充提示**只有一句话，加「查看教程」和关闭。
- **关提示不关它讲的东西**：点提示本身、「知道了」、关闭的叉，不算「点外面」，提示讲的浮层（字数统计、菜单、插入浮层……）留着；「查看教程」要打开学院，浮层照常收起。新写「点外面关闭」时用 `src/lib/outside.ts` 的 `clickedOutside`，不要只判断 `contains`。
- **四步导览**：遮罩 `var(--scrim)` 180ms 淡入，只把要讲的区域挖空（圆角 10px），说明卡片放在挖空区域旁边、不盖住它；每一步换一张卡片，从挖空区域那一侧长出（同功能提示），挖空区域直接到位，不动画位置和尺寸；计数「2 / 4」用 `--fg-3` 等宽数字，一张卡片里只有「下一步 / 开始写作」一个主按钮。
- **开始页**在正文区垂直居中；标题、说明、功能简介、按钮错峰进场（220ms，每档 40ms），打开文件夹后 110ms 淡出。
- **学院**占满窗口（标题栏「返回写作」），220ms 淡入并从下方 6px、`scale(.99)` 回到原位，110ms 淡出。进场不用 CSS 动画：首页第一帧要画很久，动画会在画面出来前就播完、看上去是硬切；改成先透明挂上去，出了两帧后加 `.in` 用过渡淡入。整窗大小的进场都照此办理，左栏和正文的写法同侧栏、对话框；题图的例外见上面第一部分第 4 节。

## 三、这一轮新增的规矩

### 颜色与 token

- **黄色只留一个色相**（琥珀），按用途分深浅：`--mark-bg`（==高亮==）、`--hit-bg`（搜索命中）、`--hit-cur`（当前命中）、`--hit-line`（滚动条刻度）。不要在组件里写 `rgba(232,180,40,…)`。
- **批注不用黄色**：原文一层 `--note-bg`（主题色 9%，深色 16%），悬停 `--note-bg-hover`，页边圆点 `--note-fg`。琥珀色在语义上是「警告」，只给 `--warn`。
- **删除、移除一律用语义红 `--del`，不跟主题色走。** 凡是删除、移除、移到废纸篓、去掉一段这类操作，文字和图标都是 `--del`，悬停或选中是 `--del-bg` 浅底 + `--del` 字；用户换了主题色（哪怕选的是朱砂、胭脂）也不变。现成的写法：菜单项 `danger: true`（`.menu-item.danger`，放在最下面、上面一条细线）；图标按钮 `.ib.danger`（垃圾桶 `trash`，不写「移除」两个字的文字链接）；悬停浮出的小按钮加 `.danger`（如对比页的「移除这一段」）。不要用 `.lnk`、`--accent-fg` 做删除，主题色只给普通操作和主按钮。
- **语义色**：成功 `--ins`，警告 `--warn`，出错 `--del`。提示条前面的小圆点按语义着色，普通提示不带点（`say(msg, kind, action)`）。
- **选中态一律浅底深字**：菜单、下拉、⌘K、列表的当前项是 `--accent-soft` 底 + `--accent-fg` 字；危险项选中时 `--del-bg` + `--del`。不再用「实色主题色 + 白字」。
- **三档灰的分工**：`--fg-3` 只给时间、计数、快捷键键帽这类可以忽略的信息；承载信息的次要文字（空状态说明、设置说明、「找不到这个文件」、副标题）用 `--fg-2`（`--fg-3` 在白底上对比度只有约 3.3:1）。
- **禁用态**：平的浅灰底（`--hover`）加 `--fg-3` 文字、不带阴影，不整体降透明度；加载中的按钮不受影响。
- **叠层阴影** `--float`：发丝描边 + 1/3/6/12px 四层淡影。浮层（批注、插入文件、DOM 菜单、引用和脚注浮层、悬停提示、块工具条）用它；居中的对话框仍用 `--pop`。

### 块与版心

- **块的左右边缘对齐正文栏**（二选一里选了「对齐」，不向外伸出）：表格、图片框、代码块、公式块、Mermaid 的可见边缘都在正文栏上；悬停底色可以向外伸出（文件横条伸出 8px），但内容的对齐不变。列表、引用里的块对齐所在块的文字起点。
- **块的上下间距两档**：`--gap-text`（段距，空行收窄后的高度；列表紧跟段落时上面也留这一档）；`--gap-media`（图表、公式、图片、表格在段距之外上下各 8px）。列表项之间 5px。
- **块工具条**：图片工具条放在图片内部右上角，选中后出现；表格工具条放在表格块内顶线之上专门留出的右侧区域，悬停或编辑时出现（不遮挡表头、列宽拖动手柄或上一行正文，拖动列宽时自动隐去）；样式统一（`--raised` + `--float`，按下状态浅底深字）。
- **块的「显示源代码」**：表格、图片在工具条右端，文件横条在「更多」菜单，列表在把手菜单；说法统一成「显示源代码 / 源代码」。
- **列表**：符号放在固定宽度的槽（`--slot: 1.75em`）里悬挂在文字左边；每深一层缩进一个槽宽，子项符号对齐父项文字起点；项目符号按 • ◦ ▪ 循环；编号用等宽数字、右对齐、位数多了往左伸。
- **待办**：进度只数叶子；父项用进度环和一个安静的计数「3/4」（12px、`--fg-3`，全部完成时 `--accent-fg`），不铺整行底色；矛盾状态显示半选。
- **表格默认三线表**（顶线、表头下线、底线，没有竖线），数字列右对齐、等宽数字；编辑时字体不变，只有一层聚焦框。

### 文字与信息层级

- **不用「·」把几条信息串成一行一样灰的字**。用字号、字重、三档灰和间距分层，必要时拆两行或右对齐（时间右对齐、等宽数字、`--fg-3`；增减字数用绿 / 红数字单独显示）。
- **中间截断**：文件名、文稿名、路径一律用 `MidName`（React）或 `midNameEl`（编辑器里），保住结尾和扩展名之前的区分部分。
- **文件类型用图标容器**（`fileKind.ts`、`FileBadge`）：类型约 9% 浅底 + 发丝内描边 + 同色深字，Office 和 PDF 写「W」「X」「P」「PDF」，其他用图标。文件横条、文件树、插入浮层共用。文件树里 Markdown 文稿也用同一种容器（中性灰、文稿图标），所有行都是 18px，图标大小和轮廓一致；「PDF」三个字母比单字母宽，字号相应收小。
- **空状态**：一个小图标、一句话说明、一个操作（`Empty`），不用「Markdown 语法」这类术语。
- **悬停提示**用 `TooltipLayer`：名称 + 右对齐的弱化键帽，约 400ms，只放文字，不放可点的东西。快捷键文字由命令注册表的 `tipOf(id)` 生成，不在组件里手写「⌘⇧E」。
- **数字框就地说明**：超出范围改成边界值并在框下面说明（「最大 10 厘米」），不悄悄改掉。
- **引号统一用「」**。

### 交互

- **对话框关闭后把焦点和光标还给正文**（App 统一处理）；**Esc 只关最上面一层**（开着下拉、菜单时先关它们）。
- **先做后撤销**扩展到：恢复默认（导出、设置）、套用预设、删除列表项、勾选父项、解决 / 删除批注、撤销这次打开以来的修改。
- **⌘S 是不打断的存档点**：提示条「已存档」带「起个名字」，点了才弹对话框；关闭应用不问也不回滚。
- **窄窗口**（< 1100）两侧栏变成浮在正文上的抽屉；功能区窄（< 760）时段落样式收成下拉、分组标签收起；导出对话框窄（< 980）时「选项 / 预览」切换。

### 破例：液态玻璃套件（实验性）

「液态玻璃」主题带 `kit: "glass"`，打破了「主题只换 token、不换结构」这条，也有几处不守上面的动效规矩。理由：这是用户点名要的实验性主题；控件来自 Liquid Glass UI（`src/vendor/liquid-glass/`），库的说明要求原样拷贝、只用 props 和 `--glass-tint` 定制，弹簧、折射参数改了就不是那个手感。

**玻璃用在哪里**（这是看过实际效果后定下来的，别再往外扩）：

- **真玻璃只给浮在彩色壁纸上的少数按钮**：标题栏的按钮和搜索、左下角的个人和设置按钮、学院页的返回按钮。玻璃看的是它弯折后面的颜色，压在白色面板上只剩一圈投影，像一颗塑料扣子；压在正文上会把字扭成一团。
- **自定义壁纸例外**。「我的图片」可能很大，反复截图折射会拖慢设置弹窗。只柔化一次背景，控件用普通样式，保留标签高亮，提高面板不透明度，避免照片干扰阅读。
- **玻璃盖得很薄、投影很轻，里外颜色要几乎一样**：盖层一律是白色，浅色 12%、深色 4%；`shadow: 0.35`；边缘内侧的暗环 `inner` 和顶部反光 `reflection` 压到 0.15（库里的顶部反光其实是把上半截压暗、偏黄，放在 32px 的小按钮上会盖满整颗，按钮就灰了一层）；浅色的 `saturation` 提到 1.25，抵掉白色盖层带来的褪色。调的时候在玻璃里外各取一个像素对比，里面只能比外面亮一点点，不能发灰。组件库的默认值（盖六成、投影全开）放在这里一片白（深色下一片黑）。
- **玻璃要跟着页面重拍**：玻璃折射的是它给页面拍的一张照片，只在自己重画时重拍。菜单、对话框关掉以后按钮没有动，就会一直折射着遮罩和菜单，灰扑扑的。所以正文以外有元素出现或消失时，`AutoGlass` 等进退场动画走完（320ms）让所有玻璃重拍一次。
- **透镜和原件控件**：分段（GlassTabs）的选中一格由透镜滑过去；开关、滑块用库里的 Switch、RangeSlider。复选框不换，一列几十行的清单里每行一颗玻璃太吵，仍用扁平的勾选框。
- **标签（功能区、右栏）和段落样式用分段同一颗透镜**（`TabLens` / `LensHl` / `lensHost`）：浅灰轨道（`.tab-row`），选中的一格是白色小块，切换时鼓成玻璃滑过去，和「并排 / 合并」一个样子。透镜把高亮块的底色当成自己的颜色、而且丢掉透明度，所以高亮块（`.lg-hl`）一定是不透明色：浅色纯白、深色 `#404040`；不要用半透明的灰（会落成纯黑）。文件树、目录行之间留 2px，悬停行和选中行不粘连。
- **面板的亮边画在最上层**：主题的 `rim`（1px 内描边）画在面板的 `::after`，不放进 `panel-sh`，贴边的并排参考、版本对比不会盖住它。滚动条轨道两头让出 10px，不压圆角。
- **玻璃类主题里盖在正文区上的层**（版本对比、文件预览、学院）底色是半透明的：盖上以后把下面的东西 `visibility: hidden`，等进场动画走完再藏。
- **标题栏只改左右边距的数值**，不写 `padding` 简写：macOS 红绿灯的 80px、Windows 自绘窗口按钮那一侧要照旧。
- **面板、对话框、菜单是普通的磨砂板子**，不画一整块大玻璃：里面的按钮、输入框是平的浅色胶囊，不带投影和描边；对话框的底比菜单更实（86% / 90%），后面的正文不透上来。编辑区底下的查找替换条也是一张同样的磨砂卡片（它原来的底色 `--surface` 在这套主题里是透明的）。压在三块面板里面的浮层（格式栏、斜杠菜单、批注气泡、查找条、表格工具条）底色几乎不透明（97%，`--lg-pop-in`）：面板自己带 `backdrop-filter`，在 Chromium（Windows 的 WebView2）里它会成为里面元素的「背景根」，浮层的模糊取不到正文，字会清楚地透上来；挂在 body 上的菜单和对话框不受影响，仍是 90% 加模糊。
- **壁纸画在 `.app` 自己的背景上，不画在 `::before` 里**：玻璃靠给页面「拍照」来折射，拍不到伪元素，拍不到壁纸就只能弯折一片灰。透出桌面（`data-native`）时它也看不到桌面，这时不挂玻璃，按钮退回磨砂的平面样子。
- **浅色外观不用近黑**：正文和界面文字用深灰（`--fg: #24262F`），玻璃按钮上的图标用更浅一档的 `--lg-ink`，压在清透玻璃上不发闷。

**不守的规矩**：玻璃按下时的鼓起、拖动时的拉伸、透镜滑动用库自带的弹簧，回弹大于 `scale(1.04)`；库里开关、滑块的禁用态是整体降透明度。只在这个套件里，其他主题照旧。HolyMark 自己的按钮在套件里仍按「禁用态：平的浅灰底加 `--fg-3` 文字」。

**实现方式**：`AutoGlass` 按选择器给上面几处按钮挂玻璃画布，组件本身不改；分段、开关、滑块在 `<Segmented>`、`<Toggle>`、`RangeField` 里按套件切换。新加控件用现成的组件和类名（`.btn`、`.ib`、`.menu`、`.hm-float`…），扁平样式会自动跟上；要不要挂玻璃，按上面的规矩判断，挂的话在 `src/features/glass/AutoGlass.tsx` 的 `RULES` 里登记。

## 四、已经定下来的名字

产品负责人在这一轮拍板的叫法（改界面时照着用，不要另起说法）：

- 功能区第三个页签「本文显示」；属性区键名 `holymark` 显示成「本文显示」；清除时提示「已恢复本篇默认显示」。
- ⌘S「存档」，提示条「已存档」带「起个名字」；另一条命令「保存一个版本…」；右栏版本页「还原到刚打开时」。
- 版本图例「● 手动保存 ○ 外部修改 · 自动」，筛选「只看手动保存」；没起名的版本写「编辑过 n 段」。
- 列表一律叫「任务列表」（不叫「待办列表」）；`$$…$$` 功能名叫「公式块」，解释时说「单独成行的公式」。
- ⌘K 里插入类命令带动词（「插入表格」「添加批注」），菜单里在「插入」下面不带；右栏三个页签的命令是「查看目录 / 查看批注 / 查看版本」。
- 「在文件夹里替换…」「在右侧并排参考」「恢复这一段 / 移除这一段」「排序方式：按名称 / 手动拖动」；斜杠菜单分组「段落与列表 / 插入 / 审阅」；块把手「在下方复制一份」「复制内容」「删除」。
- 「导出整个文件夹…」「合并成一个文件 / 分别导出」，输出文件夹「导出」；场景预设「学位论文 / 课程论文 / 投稿 / 打印稿」；导出里统一叫「引用样式」。
- 文件树右键「复制路径」（提示条「已复制路径」）、「移动到…」（面板分组也叫「移动到」）；非 Markdown 文件悬停「单击预览，双击用默认程序打开」。
- 打开失败统一说「没能打开这个链接」「没能打开这个文件」；后端给了具体原因（比如不直接打开程序和脚本）时显示后端的原因。

---

## 五、原版提示词（Say to AI）

以下原文摘自 topinspo.design/vocabulary，用来对照。数值是网站给的通用值；跟第一部分冲突时，以第一部分为准。

| 词 | 中文 | Say to AI（原文） |
|---|---|---|
| **动效** | | |
| Easing | 缓动 | Animate the panel with ease-out, cubic-bezier(0.32, 0.72, 0, 1), over 240ms instead of linear for a soft stop. |
| Spring | 弹簧 | Animate the active pill with a snappy spring (stiffness 400, damping 30) instead of plain ease for a settle. |
| Press State | 按下反馈 | Scale buttons to 0.97 on press with a 120ms ease-out and spring cleanly back to 1 on release for tactile feel. |
| Loading Button | 加载态按钮 | Lock the submit button's width while loading, fade the label up into a centered spinner, and keep sibling buttons motionless so the toolbar never jumps. |
| Exit Motion | 退场动画 | Animate dismissed list cards out with a brief slide-and-fade before smoothly translating remaining cards upward, instead of snapping instantly. |
| Origin-Aware Motion | 原点缩放 | Set transform-origin on the dropdown menu to match its trigger button corner (e.g. top right) and animate gently from scale(0.92) + -4px over 280ms ease-out instead of popping from center. |
| Stagger | 错峰出场 | Stagger list item entrances by 50ms per row (0, 50, 100ms) instead of fading every row in at the same time. |
| Directional Motion | 方向性转场 | Push sub-pages in from the right while shifting the parent left, and slide back out right on Back instead of fading. |
| Shared Element | 共享元素 | Grow the same thumbnail into the detail view over 520ms with ease-out instead of hard-cutting to a new screen. |
| Hover Reveal | 悬停显示 | Hide the row copy and delete icons by default so the list stays calm, and smoothly fade them in on the hovered row while keeping other rows clean. |
| **层次与容器** | | |
| Scrim | 遮罩层 | Add a 26% dark scrim behind the open modal so the page recedes and focus locks onto the dialog. |
| Edge Fade | 边缘渐隐 | Fade the right 56px of the horizontal chip bar with a CSS mask-image gradient so overflowing tags never clip mid-word. |
| Sticky Header | 吸顶标题 | Give the pinned sticky header an opaque background, a 0.5px bottom hairline, and a soft downward shadow once scrolled so passing rows visibly tuck underneath instead of colliding. |
| Layered Shadow | 叠层阴影 | Replace the single dark smudge with 4 faint shadow layers (1, 3, 6, 12px at 5%) plus a soft hairline ring. |
| Concentric Radius | 同心圆角 | Set the inner cover radius to outer radius minus padding (20 − 10 = 10px) so the corner gap stays uniform. |
| Hairline Border | 细线描边 | Replace the heavy 1.5px #a3a3a3 border with a crisp 0.5px rgb(0 0 0 / 10%) hairline without adding shadow. |
| Divider vs. Space | 分隔线 vs 留白 | Remove dividers between sibling rows; separate items with space inside a group and keep one faint hairline between. |
| **颜色** | | |
| Tint & Shade | 浅底深字 | Replace heavy 100% solid fills on status pills, banners, and active tags with a light tint background (~8% hue), a faint matching hairline border, and deep shade text from the same hue. |
| Accent | 强调色 | Turn secondary actions into neutral white controls and save your one accent color solely for the Publish CTA. |
| Semantic Color | 语义色 | Color status pills by meaning: green for Passed, amber for 90% used, red for Failed; keep the rest neutral. |
| Muted Text | 次要文字降灰 | Keep comment body #171717, step names and Reply down to #737373, and mute timestamps and counts to #a3a3a3. |
| Disabled State | 禁用态 | Style disabled controls as a flat matte light-gray surface (#f2f2f2) with muted text and zero shadow instead of dimming dark buttons with opacity. |
| Destructive Action | 危险操作 | Isolate destructive menu items like Delete at the bottom below a hairline divider with restrained crimson text and icon instead of blending them in. |
| **文字** | | |
| Line Height | 行高 | Set body copy line-height to 1.7 so wrapped lines never crowd each other, while keeping headings tight at 1.2. |
| Tabular Numbers | 等宽数字 | Enable font-variant-numeric: tabular-nums on price columns and live totals so decimals align without jitter. |
| Text Balance | 标题均衡换行 | Add text-wrap: balance to the headline so it wraps into two even lines instead of leaving one orphan word. |
| Middle Truncation | 中间截断 | Use middle truncation instead of end ellipsis on long filenames and paths (e.g. design-sy…light.css) so users can still read the extension and version. |
| Shortcut Hint | 快捷键提示 | Move inline shortcuts like (Cmd+K) out of the menu labels and right-align them as subtle monospace keycaps (⌘ K, ⌘ E, ⌘ S) with a soft hairline border. |
| **交互模式** | | |
| Undo Toast | 先做后撤销 | Archive the email right away and show a toast with Undo for 5 seconds instead of an "Are you sure?" modal. |
| Diff View | 行内差异 | Show the AI rewrite inline in one line: strike removed words in red, tint added words green, with Accept below. |
| Tabs vs. Segmented | 标签页 vs 分段控件 | Keep Overview, Reports and Settings as tabs, and make 7D, 30D and 90D a small segmented control by the number. |
| Switch vs. Checkbox | 开关 vs 复选框 | Use a switch for Auto-save because it applies right away, and a checkbox for terms that only count on Save. |
| Popover vs. Tooltip | 浮层 vs 提示 | Keep tooltips to a short label, and put the share link field and Copy button in a popover that stays open. |
| Progressive Disclosure | 渐进展开 | Keep only the 2 most common export controls upfront and fold low-frequency settings (scale, color profile, metadata) behind a clean Advanced options disclosure row. |
| Command Palette | 命令面板 | Add a ⌘K command palette that filters every action as you type, so Export as PDF is one search away. |
| Empty State | 空状态 | Replace the bare empty text with a small icon, one line explaining what goes here, and a New collection button. |
| Inline Validation | 就地校验 | Show the mismatch error right under the Confirm field and outline that field in red, not at the top of the card. |
| Skeleton | 骨架屏 | While the post loads, show placeholders in its final layout (avatar, name, two lines) instead of a spinner. |
| Touch Target | 点击热区 | Keep the toolbar icons crisp at 15px, but expand each icon button's hit area to 40×40px so tapping never feels cramped. |
