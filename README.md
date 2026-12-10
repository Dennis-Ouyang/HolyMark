# HolyMark

面向长篇中文写作的本地 Markdown 编辑器。打开一个文件夹就开始写，稿件就是普通的 `.md` 文件，不锁在任何软件里。支持 macOS 和 Windows。

## 能做什么

**写**

- **实时预览**：光标所在的块显示 Markdown 源码，其余部分按格式渲染。标题、强调、==高亮==、上下标、脚注、多级列表、任务列表、引用、表格、代码块、LaTeX 公式、Mermaid 图表、图片都能直接看到效果。
- **中文友好**：`这是~~**测试**~~文字` 这类紧挨着中文的格式符号也能正确识别；「中文排版整理」帮你统一中英文间距和标点。
- **顺手的编辑方式**：选中文字出现格式栏；行首打「/」或「、」弹出斜杠菜单；每个块左侧悬停出现把手，可以拖动、转换类型、整节上移下移；表格可以拖动列宽；公式写在 `$…$` 里时下方浮出渲染结果，还有公式符号面板。
- **专心写**：连续打字时界面自己淡出，只留正文；专注模式、阅读模式、打字机滚动、段落聚焦、米白和护眼灰纸张底色；浅色、深色两套界面，可以换主题、从主题市场安装或导入 `.css` 主题，九种主题色。

**管理文稿**

- **文件树**：新建、改名、副本、移动、删除到废纸篓，每一步都能在提示条上撤销；可以按名称排序或手动拖动排序。图片、PDF、Word、Excel 可以直接预览。
- **链接文件和文献**：`⌘⇧C` 或在正文里打 `@` 插入文件链接或文献引用 `[@key]`；PDF、Word 等文件链接显示成一条横条，悬停可以看纸张预览。可以按 DOI 取回文献信息。
- **搜索与替换**：`⌘K` 搜本文、整个文件夹和所有命令；可以在整个文件夹里替换。
- **并排参考**：在正文右边并排打开另一篇文稿，对照着写。
- **批注**：选中文字添加批注，正文里只铺一层很浅的底色。文件里存的是标准的 CriticMarkup（`{==原文==}{>>@作者 日期：内容<<}`），AI 工具读得到，导出 Word 时变成原生批注。

**不丢稿**

- **一直自动保存**；`⌘S` 是不打断写作的存档点，可以顺手起个名字。
- **版本历史**：定期自动记一个版本；文件被外部程序（比如 Claude Code）改写时也会记下来，还没写盘的字按段落和外部修改合并。任意版本都能和现在整篇对照、逐段恢复，也可以拖动时间轴一个个往回看；任意两篇文稿也能左右对比。
- **改动痕迹**：正文左侧细线标出上次存档以来改过的段落，滚动条旁也标出章节、批注和改动的位置；目录里的篇幅刻度显示各节长短。

**交稿**

- **导出** Word、PDF、Markdown：纸张、页边距、页眉页脚、中西文字体、各级标题和编号都能设，右边实时预览。内置学位论文、课程论文、投稿、打印稿四个场景预设；可以读取一份 Word 文件的样式作参考；可以把整个文件夹合并导出或分别导出。Pandoc 和 Typst 已经内置在安装包里，不用另装。
- **从 Word 导入**；**复制为带格式的文字**，直接粘进 Word、邮件或公众号编辑器。

**上手**

- **HolyMark 学院**：20 节课程和附录，从打开文件夹讲到导出定稿；第一次使用时有四步导览、一份可以随便改的示例文稿，用到新功能时旁边会有简短提示。
- **自动更新**：后台下好新版本，点一下重新启动就更新好了。

## 安装

直接下载安装即可，**不需要另装任何开发工具**（下面「开发」一节里的 Rust、Node.js 等只有从源码编译时才用得到）。

**Mac（推荐）**：打开「终端」，粘贴下面这行回车。它会按你的芯片（Apple 芯片 / Intel）下载最新版，装进「应用程序」并打开，不会弹出「无法验证」的拦截。

```bash
curl -fsSL https://raw.githubusercontent.com/Dennis-Ouyang/HolyMark/main/scripts/install-mac.sh | bash
```

**Mac（手动下载）**：在 [Releases](https://github.com/Dennis-Ouyang/HolyMark/releases/latest) 下载 `HolyMark-macOS-AppleSilicon.dmg`（Apple 芯片）或 `HolyMark-macOS-Intel.dmg`。第一次打开时系统会提示「无法验证」：点「完成」，到 **系统设置 → 隐私与安全性**，在底部点「仍要打开」。

**Windows**：在 [Releases](https://github.com/Dennis-Ouyang/HolyMark/releases/latest) 下载 `HolyMark-Windows-Setup.exe` 运行。安装包没有代码签名，SmartScreen 拦一下时点「更多信息 → 仍要运行」。HolyMark 用系统的 WebView2 显示界面，Windows 10 和 11 都已自带。

**更新**：0.10.0 起，HolyMark 会在后台检查并下载新版本，下好后左栏底部出现更新按钮，点开看更新内容、重新启动即可。也可以在「HolyMark → 检查更新…」（Mac）、`⌘K` 或「设置 → 关于」里手动检查，在「设置 → 关于」里关掉自动下载。更早的版本需要手动再装一次。

**Mac 和 Windows 的区别**：Windows 版没有菜单栏，菜单命令都在功能区、`Ctrl+K` 命令面板和快捷键里（`⌘` 换成 `Ctrl`、`⌥` 换成 `Alt`）；窗口右上角的最小化、最大化、关闭按钮由应用自己画。Mac 的「帮助」菜单可以搜索所有菜单项。默认字体 Mac 是苹方、Windows 是微软雅黑；属性区里写的 Mac 字体在 Windows 上会自动换成对应的字体，反过来也一样。

## 数据放在哪

- **稿件**：你的文件夹里，原样的 Markdown。
- **版本历史**：文件夹里的 `.holymark/`。删掉它不影响稿件，只是丢了历史版本。
  - 列表里，自动版本和外部修改一天内全部列出，两周内每小时一个，更早的每天一个；你手动保存的全部列出。这只影响列表，存储里的版本不删。
  - 文件夹放在网盘（iCloud、OneDrive、坚果云等）里、几台电脑轮流用时，版本按设备分开写（`.holymark/versions/<文稿>/<设备>.jsonl`），读的时候合并，网盘不会生成冲突副本。设备标识在用户目录的 `.holymark-device` 里。
  - 用 git 管理稿件时，`.holymark/.gitignore` 默认忽略临时文件；版本历史要不要跟着提交，按文件里的说明改。
- **导出配置**：`.holymark/export/` 下的 Pandoc defaults（`word.yaml`、`pdf.yaml`）和版式文件，命令行里也能直接用：`pandoc -d .holymark/export/word.yaml 稿件.md -o 稿件.docx`。
- **应用设置和头像**：只在这台电脑上，不写进稿件。头像和昵称在「设置 → 通用 → 个人资料」里改，昵称就是批注署名，会写进批注。

## 开发

技术栈：Tauri 2 + React 18 + CodeMirror 6。改界面之前先读 [`docs/design-vocabulary.md`](docs/design-vocabulary.md)，学院的文案以 [`docs/academy-copy.md`](docs/academy-copy.md) 为准，协作约定见 [`CLAUDE.md`](CLAUDE.md)。

**准备**

| | Mac | Windows |
|---|---|---|
| 编译工具 | `xcode-select --install` | [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/)，勾选「使用 C++ 的桌面开发」 |
| Rust | `curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs \| sh` | 运行 [rustup-init.exe](https://rustup.rs)，一路默认 |
| Node.js | 20 或更新 | 20 或更新 |
| 导出（可选） | `brew install pandoc typst` | 装好 Pandoc 和 Typst 并加进 PATH |

本机编译的应用不带 Pandoc 和 Typst，导出时去 PATH 里找；CI 打出的安装包已经内置。

**运行和打包**

```bash
npm install
npm run tauri dev      # 开发模式，改代码自动刷新
npm run tauri build    # 打包，产物在 src-tauri/target/release/bundle/（Windows 加 -- --bundles nsis）
```

只看界面可以不装 Rust：`npm run dev`，浏览器打开 <http://localhost:1420>。浏览器里用的是内置的演示文件夹，不读写你的文件。地址后面加 `?update=demo` 可以看更新界面，加 `?stress`（或 `?stress=400000`）会生成一篇 20 万字的长稿测手感。

**测试**

```bash
npx tsc --noEmit                  # 类型检查
npx vitest run                    # 前端单元测试
cd src-tauri && cargo test --lib  # 后端：文件树、读写、版本库、Word 样式改写
```

其他脚本（需要先 `npm run dev`，并全局装好 Playwright）：

- 冒烟测试：`NODE_PATH=$(npm root -g) node scripts/smoke.mjs`。依次打开演示稿和覆盖所有块类型的 `tests/fixtures/all-blocks.md`，光标走遍每一行，再开导出和搜索，浅色深色各一遍；控制台出现 error 就失败。要在内容安全策略（CSP）下检查构建产物，先 `npx vite build && npx vite preview`（端口 1421，带和桌面版相同的 CSP），再把 `http://localhost:1421` 作为参数传给脚本。CSP 写在 `src-tauri/tauri.conf.json` 的 `app.security.csp`。
- 长稿性能：`NODE_PATH=$(npm root -g) node scripts/bench-long-doc.mjs 200000`，输出每次按键、移动光标的耗时和超过 50ms 的长任务次数。
- 导出端到端（真的调用 Pandoc 和 Typst）：`npx vite-node scripts/export-smoke.ts /tmp/hm-smoke`，再 `cd src-tauri && HM_EXPORT_JOB=/tmp/hm-smoke/job-pdf.json cargo test --lib e2e_from_env -- --ignored`。

**代码结构**

```
src/
  App.tsx                 界面骨架和各部分的接线
  app/                    文稿、工作区、版本、命令分发等 hook
  editor/                 CodeMirror 扩展：实时预览、格式命令、中文强调识别、列表、表格、批注、斜杠菜单、块把手……
  features/               独立的功能：学院（academy/）、更新（updater/）、个人栏和头像（profile/）、并排参考、排版整理……
  components/             文件树、功能区、右栏、对话框、导出、通用小组件（Presence、Segmented、Tooltip……）
  lib/                    不依赖界面的逻辑：命令注册表、切块与字数、导出、路径、平台、图标
  styles/                 app.css（token 和主体）、features.css（新功能）、academy.css
src-tauri/src/
  lib.rs                  Tauri 命令、外部修改监听、双击文件打开（单实例）
  fsops.rs                文件树、原子写入
  versions.rs             版本库：按段落内容寻址，存在 .holymark/ 里
  export.rs / import.rs   导出、从 Word 导入：调用 Pandoc / Typst，改写 Word 参考文档的样式
  preview.rs              文件预览
  menuspec.rs / menu.rs   macOS 原生菜单（按前端命令注册表生成）
tests/                    前端单元测试
scripts/                  安装、发布、冒烟和性能脚本
```

## 发布

推到 `main` 会触发 `.github/workflows` 里的 macOS（Apple 芯片、Intel）和 Windows 构建，安装包发布到 GitHub Releases。版本号和 `CHANGELOG.md` 每次随改动一起更新。

签名用到两套密钥，都放在仓库的 Actions Secrets 里，请自己备份，不要提交进仓库：

- **Mac 代码签名证书**（`MACOS_SIGN_P12`、`MACOS_SIGN_PASSWORD`）：一张固定的自签名证书「HolyMark Self-Signed」，用 `bash scripts/make-signing-cert.sh` 生成一次。每个版本用同一张证书签名，系统才认得出是同一个程序，升级后文件夹访问权限和「.md 默认用 HolyMark 打开」不会丢。没配置时 CI 退回临时签名，并在构建记录里提醒。
- **更新签名密钥**（`TAURI_SIGNING_PRIVATE_KEY`、`TAURI_SIGNING_PRIVATE_KEY_PASSWORD`）：证明更新包确实是从这里发出的，公钥在 `tauri.conf.json` 的 `plugins.updater.pubkey`。有私钥时 CI 会额外为每个平台发布 `latest-<系统>-<芯片>.json`。私钥丢了，已安装的用户就收不到之后的更新，只能手动重装一次。

## 致谢

图标来自 [Tabler Icons](https://tabler.io/icons)（MIT），PDF 缩略图用 [pdf.js](https://mozilla.github.io/pdf.js/)（Apache-2.0），导出和导入由 [Pandoc](https://pandoc.org) 与 [Typst](https://typst.app) 完成。早期设计稿：<https://claude.ai/artifact/Uj4kSG4mLp19vCAiD6M7n3>
