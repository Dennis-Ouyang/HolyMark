/**
 * 各课「动手试试」的内容：初始文稿、跟着做的几步，以及怎么判断做到了（只看编辑器里的实际内容和光标）。
 * 文字写法同课程正文：不用人称，反引号包住的是按键或代码（见 Inline.tsx）。
 * 只给在正文里就能完成的课配练习；文件、版本、导出这类要在应用里操作的课，靠图示和课程按钮。
 */
import type { EditorState } from "@codemirror/state";
import type { BibEntry } from "../../lib/bib";
import { foldedHeadingLines } from "../../editor/sectionFold";
import { NOTE_RE } from "../../editor/notes";

export interface PracticeCtx {
  state: EditorState;
  text: string;
  /** 这一步自己的记事本：需要「先进去、再出来」这类前后两个状态的判断时用 */
  mem: Record<string, unknown>;
  /** 练习编辑器的外框，用来看悬停提示之类有没有出现 */
  host: HTMLElement | null;
  tidyOpen: boolean;
}
export interface PracticeTask { t: string; done: (c: PracticeCtx) => boolean }
export interface PracticeDef {
  doc: string;
  /** 初始光标放在这段文字后面 */
  cursor?: string;
  tasks: PracticeTask[];
  /** 选中文字时出现浮动格式栏 */
  toolbar?: boolean;
  /** 输入 @ 弹出示例文献 */
  bib?: boolean;
  /** 编辑器上方放「排版整理」按钮 */
  tidy?: boolean;
  /** 编辑器上方放一个把示例数据复制到剪贴板的按钮 */
  paste?: { label: string; text: string };
}

export const DEMO_BIB: BibEntry[] = [
  { key: "zhang2021", author: "张伟", year: "2021", title: "写作工具与认知负荷", venue: "写作研究, 12(3): 45–58" },
  { key: "li2019", author: "李明 and 王芳", year: "2019", title: "长篇写作中的注意力分配", venue: "心理科学进展, 27(8): 1302–1311" },
];

const lineNo = (s: EditorState, needle: string) => {
  const i = s.doc.toString().indexOf(needle);
  return i < 0 ? -1 : s.doc.lineAt(i).number;
};
const curLine = (s: EditorState) => s.doc.lineAt(s.selection.main.head).number;
const count = (text: string, re: RegExp) => (text.match(re) || []).length;
/** 表格行数（含表头，不含分隔行） */
const tableRows = (text: string) => text.split("\n").filter((l) => /^\s*\|.*\|\s*$/.test(l) && !/^\s*\|(\s*:?-+:?\s*\|)+\s*$/.test(l)).length;

export const PRACTICES: Record<number, PracticeDef> = {
  3: {
    doc: "## 研究背景\n\n长篇写作需要**专注**，也需要==节奏==。\n\n选中这一句，给它加粗。\n",
    toolbar: true,
    tasks: [
      { t: "点进第二段，看 `**` 和 `==` 符号出现；再点到别的段落，符号收起", done: ({ state, mem }) => {
        const ln = lineNo(state, "专注");
        if (curLine(state) === ln) mem.in = true;
        return !!mem.in && curLine(state) !== ln;
      } },
      { t: "选中最后一句，在浮动格式栏点「粗体」，或按 `⌘B`", done: ({ text }) => /\*\*[^*\n]*选中这一句[^*\n]*\*\*/.test(text) },
      { t: "选中「节奏」，再点一次格式栏的「高亮」取消高亮", done: ({ text }) => text.includes("节奏") && !text.includes("==节奏==") },
    ],
  },
  4: {
    doc: "## 实验记录\n\n\n",
    cursor: "## 实验记录\n\n",
    tasks: [
      { t: "在空行开头输入 `/`，看菜单里的三组", done: ({ text }) => /^[/、]/m.test(text) },
      { t: "接着输入 `bg` 筛出「表格」，用方向键或鼠标选 2 行 × 3 列，按 `Enter`", done: ({ text }) => /^\|[^\n]*\|[^\n]*\|[^\n]*\|\s*$/m.test(text) },
      { t: "在表格下面的空行输入 `/rw`，插入任务列表", done: ({ text }) => /^\s*[-*] \[[ x]\]/m.test(text) },
    ],
  },
  5: {
    doc: "## 2.1 研究对象\n\n本研究招募 24 名研究生。\n\n## 2.2 研究方法\n\n采用半结构化访谈。\n\n- 访谈\n- 问卷\n- 线上问卷\n",
    tasks: [
      { t: "鼠标移到「2.2 研究方法」左边，按住块把手，把整节拖到「2.1」上面", done: ({ text }) => text.indexOf("2.2 研究方法") >= 0 && text.indexOf("2.2 研究方法") < text.indexOf("2.1 研究对象") && text.indexOf("半结构化") < text.indexOf("2.1 研究对象") },
      { t: "把列表项「线上问卷」的块把手向右拖，让它缩进到「问卷」下面", done: ({ text }) => /^\s+[-*] 线上问卷/m.test(text) },
      { t: "点段落「采用半结构化访谈。」的块把手，选「在下方复制一份」", done: ({ text }) => count(text, /^采用半结构化访谈。$/gm) >= 2 },
    ],
  },
  6: {
    doc: "# 第三章　研究设计\n\n本章说明研究问题与方法。\n\n研究方法\n\n采用半结构化访谈与写作日志。\n\n## 待办\n\n- [ ] 修订清单\n  - [x] 补充访谈样本\n  - [x] 更新图 3-1\n  - [ ] 统一术语\n",
    cursor: "研究方法",
    tasks: [
      { t: "光标在「研究方法」这一行，按 `⌘2` 设为二级标题", done: ({ text }) => /^## 研究方法$/m.test(text) },
      { t: "点「研究方法」左边的小三角，收起这一节", done: ({ state }) => foldedHeadingLines(state).length > 0 },
      { t: "勾选「统一术语」，看父项「修订清单」自动勾上", done: ({ text }) => /^[-*] \[x\] 修订清单/m.test(text) },
    ],
  },
  7: {
    doc: "| 来源 | 人数 |\n| --- | ---: |\n| 硕士 | 14 |\n| 博士 | 待填 |\n\n\n",
    paste: { label: "复制示例数据", text: "专业\t人数\n教育学\t9\n心理学\t15\n" },
    tasks: [
      { t: "点进「待填」所在的单元格，改成 `6`", done: ({ text }) => /\|\s*博士\s*\|\s*6\s*\|/.test(text) },
      { t: "在最后一个单元格按 `Tab`，表格末尾会多出一行", done: ({ text }) => tableRows(text.split("\n\n")[0]) >= 4 },
      { t: "点上方「复制示例数据」（相当于从 Excel 复制），再点到表格下面的空行粘贴", done: ({ text }) => text.includes("心理学") && /\|\s*心理学\s*\|/.test(text) },
    ],
  },
  8: {
    doc: "质能方程：\n\n",
    cursor: "质能方程：",
    tasks: [
      { t: "按 `⌘⇧M` 插入行内公式，输入 `E=mc^2`，下方会出现预览", done: ({ text }) => /\$[^$\n]*mc\^\{?2\}?[^$\n]*\$/.test(text) },
      { t: "换到下一行，按 `⌘⌥B` 插入公式块，输入 `\\fr` 看补全，按 `Enter` 选 `\\frac`", done: ({ text }) => /\$\$[\s\S]*\\frac[\s\S]*\$\$/.test(text) },
      { t: "在空行输入 `/mermaid`，插入一张流程图", done: ({ text }) => text.includes("```mermaid") },
    ],
  },
  12: {
    doc: "本研究的样本量为 24 人，覆盖教育学、心理学与中文三个专业。\n",
    toolbar: true,
    tasks: [
      { t: "选中「24 人」，点浮动格式栏的「批注」或按 `⌘⌥M`，写一句意见", done: ({ text }) => [...text.matchAll(NOTE_RE)].some((m) => /：\s*\S/.test(m[2])) },
      { t: "把光标移进批注的原文，在浮层里点「解决」", done: ({ text, mem }) => {
        if (NOTE_RE.test(text)) { mem.had = true; NOTE_RE.lastIndex = 0; return false; }
        NOTE_RE.lastIndex = 0;
        return !!mem.had && text.includes("24 人");
      } },
    ],
  },
  13: {
    doc: "已有研究多从文本产出效率出发\n",
    cursor: "效率出发",
    bib: true,
    tasks: [
      { t: "在句末输入 `@`，选「写作工具与认知负荷」，按 `Enter` 插入", done: ({ text }) => text.includes("[@zhang2021]") },
      { t: "把光标移到别处，正文显示为（张伟，2021）；鼠标停在上面查看完整题录", done: ({ host, text }) => text.includes("[@zhang2021]") && !!host?.ownerDocument.querySelector(".hm-citetip") },
    ],
  },
  14: {
    doc: "我们使用了HolyMark编辑器,效果很好.\n\n访谈共进行了  24  次,累计约60小时...\n\n这是我们的的初步结论。\n",
    tidy: true,
    tasks: [
      { t: "点上方「排版整理」，看每一项要改几处", done: ({ tidyOpen }) => tidyOpen },
      { t: "点「整理」，空格、标点和省略号一起改好", done: ({ text }) => text.includes("效果很好。") && !text.includes(",") },
      { t: "「的的」只标波浪线、不自动改：自己删掉一个「的」", done: ({ text }) => text.includes("我们的初步结论") },
    ],
  },
};
