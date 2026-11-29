/**
 * 示例文稿（演练工作区）的内容，见 docs/academy-copy.md「三 · 示例文稿」。
 * 目录：正文/01 快速上手练习.md（默认打开）、正文/02 论文样稿：研究设计.md（沿用演示文件夹第三章），
 * 资料/导师意见.md、references.bib、访谈提纲.pdf、图3-1.svg、受访者编码表.xlsx。
 */
import type { DemoFile } from "../../lib/backend";
import { DEMO_CH3, DEMO_DOCS, DEMO_IMAGES, DEMO_ROOT } from "../../lib/demo";
import { kbd } from "../../lib/platform";

export const PRACTICE_START = "正文/01 快速上手练习.md";

export function practiceQuickStart(): string {
  return `# 快速上手练习

这篇文稿包含五项基础练习，你可以直接在正文中按步骤操作。

## 1. 实时预览

点击下面这句话里的**粗体**或==高亮==文字，你会看到这一段显露出 Markdown 符号；再点击其他段落，符号会自动收起，恢复为排版效果。

## 2. 斜杠菜单

点击下面这一空行，输入 \`/\`（中文输入法下输入顿号 \`、\` 也可以）。在弹出的菜单中选择「表格」或输入 \`bg\`，选定 2 行 × 3 列后按回车，正文会插入一张三线表。



## 3. 添加批注

选中下面这句话，点击上方浮动工具栏中的「批注」并输入意见。完成后，原文会显示浅色底色，行尾出现圆点，右栏「批注」也会同步列出这条记录。

这段文字用于练习添加、查看和解决批注。

## 4. 存档与查看版本

按 \`${kbd("⌘S")}\` 存档一次，再随意修改上面任意一句话。点击右栏「版本」，选择刚保存的版本，正文区会切换为整篇对照视图，以红色删除线和绿色高亮标出差异。

## 5. 导出与分页预览

按 \`${kbd("⌘⇧E")}\` 打开导出窗口，在右上角「套用预设…」中切换「学位论文」与「投稿」，右侧会实时更新对应的分页预览效果。
`;
}

/** 02 论文样稿：沿用演示文件夹第三章原文，只在 3.2 节末尾加一行访谈提纲的文件横条 */
export function practiceSample(): string {
  return DEMO_CH3.replace("\n## 3.3　分析框架", "\n[访谈提纲.pdf](../资料/访谈提纲.pdf)\n\n## 3.3　分析框架");
}

export const PRACTICE_ADVISOR = `# 第三章审阅意见

整体结构清晰，研究问题与分析框架能够对应。以下四处需要在下一稿中补充修订，建议将本文件在右侧并排参考，对照正文逐条处理：

1. **样本说明过简**：[3.2 节](<../正文/02 论文样稿：研究设计.md#样本与数据>)只给出了 24 名受访者的身份分布，缺少招募渠道、筛选标准以及知情同意流程，请补充说明。
2. **明确排除依据**：前两周屏幕录制数据未纳入正式分析，需要补充解释观察者效应的消退周期，说明为何以两周为界。
3. **核对公式变量**：[3.3.1 节](<../正文/02 论文样稿：研究设计.md#理论基础>)的外在负荷估算式 $L_{ext}$ 中，权重 $w_i$ 与时长 $t_i$ 的度量方式尚未交代，请在公式下方逐项界定。
4. **精简过渡句**：3.3.2 节中「在一定程度上可以说」表述偏虚，建议直接切入核心发现，并在第二轮编码完成后补齐一致性系数。
`;

export const PRACTICE_BIB = `@article{zhang2021,
  author  = {张伟 and 王敏},
  title   = {学术写作中的数字工具使用与产出效率},
  journal = {中国电化教育},
  year    = {2021},
  number  = {4},
  pages   = {82--89}
}

@article{sweller1988,
  author  = {Sweller, John},
  title   = {Cognitive load during problem solving: Effects on learning},
  journal = {Cognitive Science},
  year    = {1988},
  volume  = {12},
  number  = {2},
  pages   = {257--285}
}

@article{lin2023,
  author  = {林静 and 陈明},
  title   = {长篇写作中的注意力中断与界面克制设计},
  journal = {新闻与传播研究},
  year    = {2023},
  volume  = {30},
  number  = {6},
  pages   = {45--58}
}

@inproceedings{chen2024,
  author    = {Chen, Wei and Liu, Mei},
  title     = {Authorial Agency in AI-Assisted Long-Form Writing},
  booktitle = {Proceedings of the CHI Conference on Human Factors in Computing Systems},
  year      = {2024},
  pages     = {1--14}
}
`;

/** 演练工作区的全部文件 */
export function practiceFiles(): DemoFile[] {
  const xlsx = DEMO_DOCS[`${DEMO_ROOT}/资料/受访者编码表.xlsx`];
  return [
    { rel: PRACTICE_START, text: practiceQuickStart() },
    { rel: "正文/02 论文样稿：研究设计.md", text: practiceSample() },
    { rel: "资料/导师意见.md", text: PRACTICE_ADVISOR },
    { rel: "资料/references.bib", text: PRACTICE_BIB },
    { rel: "资料/访谈提纲.pdf", dataUrl: DEMO_IMAGES[`${DEMO_ROOT}/资料/访谈提纲.pdf`] },
    { rel: "资料/图3-1.svg", dataUrl: DEMO_IMAGES[`${DEMO_ROOT}/资料/图3-1.svg`] },
    {
      rel: "资料/受访者编码表.xlsx",
      sheets: xlsx?.sections?.map((s) => ({ name: s.title, rows: s.lines.map((l) => l.split("\t")) })) ?? [],
      doc: xlsx,
    },
  ];
}
