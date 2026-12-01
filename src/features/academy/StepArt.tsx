/**
 * 课程正文里的步骤图示：画在那一步说明的下方，用界面小样演示「做了这一步会看到什么」。
 * 和题图不同，图示在正文里，按写作界面的规矩来：--surface 浅底、细线框、浮起的小样用 --float，
 * 颜色全部取主题 token，深色模式直接可用；不加动效。窄于 480px 时「之前 → 之后」改成上下排。
 */
import type { ReactNode } from "react";
import { Icon } from "../../components/Icons";

/** 光标 */
const Caret = () => <i className="sf-caret" />;
/** Markdown 符号（光标所在块里才显示） */
const Mk = ({ children }: { children: ReactNode }) => <span className="sf-mk">{children}</span>;
/** 灰色占位行，宽度用百分比 */
const Bar = ({ w }: { w: number }) => <i className="sf-bar" style={{ width: `${w}%` }} />;
const Box = ({ on }: { on?: boolean }) => <i className={"sf-box" + (on ? " on" : "")}>{on && <Icon name="check" size={10} />}</i>;

/** 之前 → 之后 */
function Pair({ a, b, la, lb }: { a: ReactNode; b: ReactNode; la: string; lb: string }) {
  return (
    <div className="sf-pair">
      <div className="sf-pane"><div className="sf-l">{la}</div>{a}</div>
      <span className="sf-arrow"><Icon name="right" size={16} /></span>
      <div className="sf-pane"><div className="sf-l">{lb}</div>{b}</div>
    </div>
  );
}

/* 第 3 课 · 按块实时预览：光标所在段落显示符号，标题不受影响；移开后全部恢复预览 */
const livePreview = (
  <Pair la="光标在段落里" lb="光标移开后"
    a={<div className="sf-doc"><div className="sf-h">研究背景</div><p className="sf-p sf-act">这是 <Mk>**</Mk><b>粗体</b><Mk>**</Mk> 与 <Mk>==</Mk><span className="sf-hl">高亮</span><Mk>==</Mk> 文字<Caret /></p></div>}
    b={<div className="sf-doc"><div className="sf-h">研究背景</div><p className="sf-p">这是 <b>粗体</b> 与 <span className="sf-hl">高亮</span> 文字</p></div>} />
);

/* 第 4 课 · 斜杠菜单：输入 /bg 筛出表格，再选行列数 */
const slashMenu = (
  <div className="sf-stage">
    <div className="sf-col">
      <div className="sf-line"><span className="sf-code">/bg</span><Caret /></div>
      <div className="sf-pop">
        <div className="sf-gh">插入</div>
        <div className="sf-item sel"><Icon name="table" size={14} />表格<span className="sf-kbd">Enter</span></div>
        <div className="sf-item"><Icon name="mathb" size={14} />公式块</div>
        <div className="sf-item"><Icon name="task" size={14} />任务列表</div>
      </div>
    </div>
    <div className="sf-pop sf-grid-pop">
      <div className="sf-grid">{Array.from({ length: 24 }, (_, i) => <i key={i} className={i % 6 < 3 && i < 12 ? "on" : ""} />)}</div>
      <div className="sf-gl num">2 × 3</div>
    </div>
  </div>
);

/* 第 5 课 · 拖动排序：拖标题时整节一起走，蓝线是落点 */
const dragBlock = (
  <div className="sf-stage">
    <div className="sf-doc sf-drag-doc">
      <div className="sf-drop" />
      <div className="sf-h sm">2.1　研究对象</div>
      <div className="sf-bars"><Bar w={92} /><Bar w={70} /></div>
      <div className="sf-ghost" />
      <div className="sf-dragged">
        <span className="sf-grip"><Icon name="grip" size={14} /></span>
        <div className="sf-h sm">2.2　研究方法</div>
        <div className="sf-bars"><Bar w={88} /><Bar w={60} /></div>
      </div>
    </div>
  </div>
);

/* 第 6 课 · 任务列表：父项显示子项进度，全部完成后自动勾选 */
const task = (done: boolean) => (
  <div className="sf-doc sf-tasks">
    <div className="sf-trow"><Icon name="caretFill" size={10} /><Box on={done} /><b>修订清单</b><span className={"sf-cnt num" + (done ? " ok" : "")}>{done ? "4/4" : "3/4"}</span></div>
    {["补充访谈样本", "更新图 3-1", "核对参考文献", "统一术语"].map((t, i) => (
      <div key={t} className="sf-trow sub"><Box on={done || i < 3} /><span>{t}</span></div>
    ))}
  </div>
);
const taskList = <Pair la="完成 3 项" lb="全部完成" a={task(false)} b={task(true)} />;

/* 第 13 课 · 引用文献：输入 @ 搜索 .bib，插入后显示为（作者，年份） */
const citeFig = (
  <Pair la="输入 @ 搜索文献" lb="插入后"
    a={<div className="sf-col">
      <div className="sf-line">已有研究多从效率出发 <span className="sf-code">@zhang</span><Caret /></div>
      <div className="sf-pop wide">
        <div className="sf-gh">文献<span>references.bib</span></div>
        <div className="sf-item sel two"><span>写作工具与认知负荷</span><small>张伟　2021</small></div>
        <div className="sf-item two"><span>长篇写作中的注意力分配</span><small>张、李　2019</small></div>
      </div>
    </div>}
    b={<div className="sf-col">
      <div className="sf-line">已有研究多从效率出发<span className="sf-cite">（张伟，2021）</span></div>
      <div className="sf-pop wide sf-card">张伟. 写作工具与认知负荷[J]. 写作研究, 2021, 12(3): 45–58.</div>
    </div>} />
);

/* 第 14 课 · 中文排版整理：补空格、换全角标点；疑似重复字词只标记，不改写 */
const tidyFig = (
  <Pair la="整理前" lb="整理后"
    a={<div className="sf-doc"><p className="sf-p">我们使用了<i className="sf-gap" />HolyMark<i className="sf-gap" />编辑器<span className="sf-bad">,</span>效果很好<span className="sf-bad">.</span></p><p className="sf-p">这是我们<span className="sf-dup">的的</span>结论。</p></div>}
    b={<div className="sf-doc"><p className="sf-p">我们使用了<span className="sf-fix">&nbsp;</span>HolyMark<span className="sf-fix">&nbsp;</span>编辑器<span className="sf-fix">，</span>效果很好<span className="sf-fix">。</span></p><p className="sf-p">这是我们<span className="sf-dup">的的</span>结论。</p></div>} />
);

const FIGS: Record<string, ReactNode> = {
  livePreview, slashMenu, dragBlock, taskList, cite: citeFig, tidy: tidyFig,
};

export function StepFig({ id }: { id: string }) {
  const f = FIGS[id];
  return f ? <figure className="ac-fig" aria-hidden="true">{f}</figure> : null;
}
