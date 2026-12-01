/**
 * 课程正文里的步骤图示：画在那一步说明的下方，用界面小样演示「做了这一步会看到什么」。
 * 和题图不同，图示在正文里，按写作界面的规矩来：--surface 浅底、细线框、浮起的小样用 --float，
 * 颜色取主题 token，深色模式直接可用。窄于 480px 时「之前 → 之后」改成上下排。
 * 动效：每张一个 6 秒的慢循环，只演示这一步的那个动作（菜单高亮下移、卡片拖到落点、单元格随 Tab 前进……），
 * 位移小、不回弹；滚出视口就暂停，系统要求减弱动效时完全静止（见 academy.css）。
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Icon } from "../../components/Icons";

/** 光标 */
const Caret = () => <i className="sf-caret" />;
/** 鼠标指针（演示点击、拖动） */
const Ptr = ({ className }: { className: string }) => <i className={"sf-ptr " + className}><Icon name="pointerFill" size={16} /></i>;
/** Markdown 符号（光标所在块里才显示） */
const Mk = ({ children }: { children: ReactNode }) => <span className="sf-mk">{children}</span>;
/** 灰色占位行，宽度用百分比 */
const Bar = ({ w }: { w: number }) => <i className="sf-bar" style={{ width: `${w}%` }} />;
const Bars = ({ ws }: { ws: number[] }) => <div className="sf-bars">{ws.map((w, i) => <Bar key={i} w={w} />)}</div>;
const Box = ({ on, className = "" }: { on?: boolean; className?: string }) => <i className={"sf-box " + className + (on ? " on" : "")}><Icon name="check" size={10} /></i>;
/** 动画错峰：第 i 个延后 i 档 */
const d = (i: number): CSSProperties => ({ "--i": i } as CSSProperties);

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

/** 迷你窗口：标题栏 + 内容 */
const Win = ({ title, children, className = "" }: { title: ReactNode; children: ReactNode; className?: string }) => (
  <div className={"sf-win " + className}><div className="sf-wt">{title}</div><div className="sf-wb">{children}</div></div>
);

/* ---------------- 第一章 ---------------- */

/* 第 1 课 · 切换与关闭工作区：点文件夹名称，菜单里换到最近的文件夹 */
const folderMenu = (
  <div className="sf-stage">
    <div className="sf-col sf-fm">
      <div className="sf-folder"><Icon name="folderOpen" size={14} /><b>毕业论文</b><Icon name="chev" size={12} /></div>
      <div className="sf-pop">
        <div className="sf-gh">最近打开</div>
        <div className="sf-list">
          <i className="sf-hi a-menu" />
          <div className="sf-item"><Icon name="folder" size={14} />毕业论文<span className="sf-ok"><Icon name="check" size={13} /></span></div>
          <div className="sf-item"><Icon name="folder" size={14} />书稿</div>
          <div className="sf-item"><Icon name="folder" size={14} />项目文档</div>
        </div>
        <div className="sf-sep" />
        <div className="sf-item"><Icon name="folderOpen" size={14} />打开文件夹…</div>
        <div className="sf-item"><Icon name="close" size={14} />关闭文件夹</div>
      </div>
    </div>
  </div>
);

/* 第 2 课 · 打开所在文件夹：单独打开的文件 → 左栏出现整个目录 */
const openFolder = (
  <Pair la="单独打开一个文件" lb="打开所在文件夹后"
    a={<Win title={<><span className="sf-crumb">访谈提纲.md</span><span className="sf-tag">阅读模式</span></>}>
      <div className="sf-wside thin"><span className="sf-link a-press">打开所在文件夹</span><Ptr className="a-ptr-open" /></div>
      <div className="sf-wdoc"><div className="sf-h sm">访谈提纲</div><Bars ws={[90, 72, 84]} /></div>
    </Win>}
    b={<Win title={<span className="sf-crumb">访谈资料 / 访谈提纲.md</span>}>
      <div className="sf-wside">
        <div className="sf-ti b">访谈资料</div>
        <div className="sf-ti sel"><Icon name="doc" size={12} />访谈提纲</div>
        <div className="sf-ti"><Icon name="doc" size={12} />访谈记录 01</div>
        <div className="sf-ti"><Icon name="doc" size={12} />访谈记录 02</div>
      </div>
      <div className="sf-wdoc"><div className="sf-h sm">访谈提纲</div><Bars ws={[90, 72, 84]} /></div>
    </Win>} />
);

/* 第 3 课 · 按块实时预览：光标所在段落显示符号，标题不受影响；移开后全部恢复预览 */
const livePreview = (
  <Pair la="光标在段落里" lb="光标移开后"
    a={<div className="sf-doc"><div className="sf-h">研究背景</div><p className="sf-p sf-act">这是 <Mk>**</Mk><b>粗体</b><Mk>**</Mk> 与 <Mk>==</Mk><span className="sf-hl">高亮</span><Mk>==</Mk> 文字<Caret /></p></div>}
    b={<div className="sf-doc"><div className="sf-h">研究背景</div><p className="sf-p">这是 <b>粗体</b> 与 <span className="sf-hl">高亮</span> 文字</p></div>} />
);

/* ---------------- 第二章 ---------------- */

/* 第 4 课 · 斜杠菜单：输入 /bg 筛出表格，再选行列数（格子逐个亮起） */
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
      <div className="sf-grid">{Array.from({ length: 24 }, (_, i) => {
        const r = Math.floor(i / 6), c = i % 6, on = r < 2 && c < 3;
        return <i key={i} className={on ? "on a-cell" : ""} style={on ? d(r + c) : undefined} />;
      })}</div>
      <div className="sf-gl num">2 × 3</div>
    </div>
  </div>
);

/* 第 5 课 · 拖动排序：拖标题时整节一起走，蓝线是落点 */
const dragBlock = (
  <div className="sf-stage">
    <div className="sf-doc sf-drag-doc">
      <div className="sf-drop a-drop" />
      <div className="sf-h sm">2.1　研究对象</div>
      <Bars ws={[92, 70]} />
      <div className="sf-ghost" />
      <div className="sf-dragged a-drag">
        <span className="sf-grip"><Icon name="grip" size={14} /></span>
        <div className="sf-h sm">2.2　研究方法</div>
        <Bars ws={[88, 60]} />
      </div>
    </div>
  </div>
);

/* 第 6 课 · 任务列表：父项显示子项进度，最后一项勾上时父项跟着勾上 */
const task = (after: boolean) => (
  <div className="sf-doc sf-tasks">
    <div className="sf-trow"><Icon name="caretFill" size={10} /><Box on={after} className={after ? "a-pop2" : ""} /><b>修订清单</b>
      <span className="sf-cnt num">{after ? <><span className="a-swap1">3/4</span><span className="a-swap2 ok">4/4</span></> : "3/4"}</span></div>
    {["补充访谈样本", "更新图 3-1", "核对参考文献", "统一术语"].map((t, i) => (
      <div key={t} className="sf-trow sub"><Box on={after || i < 3} className={after && i === 3 ? "a-pop1" : ""} /><span>{t}</span></div>
    ))}
  </div>
);
const taskList = <Pair la="完成 3 项" lb="勾上最后一项" a={task(false)} b={task(true)} />;

/* 第 7 课 · 三线表：按 Tab 一格一格往后走 */
const tableTab = (
  <div className="sf-stage">
    <div className="sf-doc sf-tbl-doc">
      <div className="sf-tbl">
        <i className="sf-cellhi a-tab" />
        <span className="th">来源</span><span className="th r">人数</span><span className="th r">占比</span>
        <span>硕士</span><span className="r num">14</span><span className="r num">58%</span>
        <span>博士</span><span className="r num">6</span><span className="r num">25%</span>
      </div>
      <div className="sf-keys"><span className="sf-key a-key">Tab</span>下一格<span className="sf-key">⇧Tab</span>上一格<span className="sf-key">Esc</span>离开表格</div>
    </div>
  </div>
);

/* 第 8 课 · 行内公式：光标在公式里时，下方实时预览 */
const mathPreview = (
  <div className="sf-stage">
    <div className="sf-col sf-math">
      <div className="sf-doc"><p className="sf-p">质能方程 <span className="sf-code">$E=mc^2$</span><Caret /> 揭示了质量与能量的关系。</p></div>
      <div className="sf-pop sf-mathtip a-tip"><span className="sf-tex"><i>E</i> = <i>m</i><i>c</i><sup>2</sup></span></div>
    </div>
  </div>
);

/* ---------------- 第三章 ---------------- */

/* 第 9 课 · 显示所有文件：打开开关，PDF、Word、Excel 等资料一起列出来 */
const showAll = (
  <div className="sf-stage">
    <div className="sf-side sf-tree">
      <div className="sf-folder"><Icon name="folderOpen" size={14} /><b>毕业论文</b></div>
      <div className="sf-swrow">显示所有文件<i className="sf-switch a-switch" /></div>
      <div className="sf-ti"><Icon name="markdown" size={14} />01 绪论.md</div>
      <div className="sf-ti"><Icon name="markdown" size={14} />02 文献综述.md</div>
      <div className="sf-ti a-show" style={d(0)}><Icon name="pdf" size={14} />访谈提纲.pdf</div>
      <div className="sf-ti a-show" style={d(1)}><Icon name="word" size={14} />导师意见.docx</div>
      <div className="sf-ti a-show" style={d(2)}><Icon name="excel" size={14} />受访者编码表.xlsx</div>
      <div className="sf-ti a-show" style={d(3)}><Icon name="bib" size={14} />references.bib</div>
    </div>
  </div>
);

/* 第 10 课 · 并排参考：正文在左、参考在右，拖分隔线调宽度 */
const refPane = (
  <div className="sf-stage">
    <Win className="wide" title={<span className="sf-crumb">03 研究设计.md</span>}>
      <div className="sf-wdoc"><div className="sf-h sm">3.2　样本与数据</div><Bars ws={[94, 80, 88, 60]} /></div>
      <div className="sf-ref a-ref">
        <i className="sf-divider" /><Ptr className="a-ptr-ref" />
        <div className="sf-refh"><Icon name="pdf" size={13} /><span>访谈提纲.pdf</span><span className="sf-tag">参考</span></div>
        <div className="sf-page"><Bars ws={[70, 92, 84, 90, 50]} /></div>
      </div>
    </Win>
  </div>
);

/* 第 11 课 · 文稿对比：逐段对齐，红删绿增 */
const diff = (
  <div className="sf-stage">
    <div className="sf-doc sf-diff">
      <div className="sf-dh"><span>原稿</span><span>修改稿</span></div>
      <div className="sf-dr"><p className="sf-p">样本量为 <del className="a-mark" style={d(0)}>20</del> 人，覆盖<del className="a-mark" style={d(1)}>两</del>个专业。</p>
        <p className="sf-p">样本量为 <ins className="a-mark" style={d(0)}>24</ins> 人，覆盖<ins className="a-mark" style={d(1)}>三</ins>个专业。</p></div>
      <div className="sf-dr"><Bars ws={[90, 64]} /><Bars ws={[90, 64]} /></div>
      <div className="sf-dr"><p className="sf-p"><del className="a-mark" style={d(2)}>访谈时长约 40 分钟。</del></p><p className="sf-p" /></div>
    </div>
  </div>
);

/* 第 12 课 · 查看与解决批注：光标进原文，弹出批注浮层 */
const noteBubble = (
  <div className="sf-stage">
    <div className="sf-col sf-note">
      <div className="sf-doc"><p className="sf-p">本研究的样本量为 <span className="sf-noted">24 人<Caret /></span><i className="sf-dot" />，覆盖三个专业。</p></div>
      <div className="sf-pop sf-bub a-bub">
        <div className="sf-who"><span className="sf-av">王</span><b>王老师</b><span className="num">12-01</span></div>
        <div className="sf-bt">样本偏小，补充抽样依据。</div>
        <div className="sf-bf"><span className="sf-btn">编辑</span><span className="sf-btn acc a-press2">解决</span><Ptr className="a-ptr-note" /></div>
      </div>
    </div>
  </div>
);

/* 第 13 课 · 引用文献：输入 @ 搜索 .bib，插入后显示为（作者，年份） */
const citeFig = (
  <Pair la="输入 @ 搜索文献" lb="插入后"
    a={<div className="sf-col">
      <div className="sf-line">已有研究多从效率出发 <span className="sf-code">@zhang</span><Caret /></div>
      <div className="sf-pop wide">
        <div className="sf-gh">文献<span>references.bib</span></div>
        <div className="sf-item sel two"><span>写作工具与认知负荷</span><small>张伟　2021</small></div>
        <div className="sf-item two"><span>长篇写作中的注意力分配</span><small>李明、王芳　2019</small></div>
      </div>
    </div>}
    b={<div className="sf-col">
      <div className="sf-line">已有研究多从效率出发<span className="sf-cite">（张伟，2021）</span></div>
      <div className="sf-pop wide sf-card a-bub">张伟. 写作工具与认知负荷[J]. 写作研究, 2021, 12(3): 45–58.</div>
    </div>} />
);

/* 第 14 课 · 中文排版整理：补空格、换全角标点；疑似重复字词只标记，不改写 */
const tidyFig = (
  <Pair la="整理前" lb="整理后"
    a={<div className="sf-doc"><p className="sf-p">访谈共进行了<i className="sf-gap" /><i className="sf-gap" />24 次<span className="sf-bad">,</span>效果很好<span className="sf-bad">.</span></p><p className="sf-p">这是我们<span className="sf-dup">的的</span>结论<span className="sf-bad">...</span></p></div>}
    b={<div className="sf-doc"><p className="sf-p">访谈共进行了 24 次<span className="sf-fix a-fix" style={d(0)}>，</span>效果很好<span className="sf-fix a-fix" style={d(1)}>。</span></p><p className="sf-p">这是我们<span className="sf-dup">的的</span>结论<span className="sf-fix a-fix" style={d(2)}>……</span></p></div>} />
);

/* ---------------- 第四章 ---------------- */

/* 第 15 课 · 版本列表：存档后新版本出现在最上面；三种记号区分来源 */
const versions = (
  <div className="sf-stage">
    <div className="sf-side sf-vers">
      <div className="sf-vh"><b>版本</b><label><Box />只看手动保存</label></div>
      <div className="sf-vr a-newver"><i className="vm man" /><span className="t">定稿前</span><span className="num">14:20</span></div>
      <div className="sf-vr"><i className="vm ext" /><span className="t">外部修改</span><span className="num">13:05</span></div>
      <div className="sf-vr"><i className="vm auto" /><span className="t s">自动</span><span className="num">12:40</span></div>
      <div className="sf-vr"><i className="vm man" /><span className="t">初稿</span><span className="num">昨天</span></div>
      <div className="sf-vr"><i className="vm auto" /><span className="t s">自动</span><span className="num">昨天</span></div>
    </div>
  </div>
);

/* 第 16 课 · 逐段恢复：悬停改动的段落，点「恢复这一段」 */
const restore = (
  <div className="sf-stage">
    <div className="sf-doc sf-diff">
      <div className="sf-dh"><span>历史版本　11-28 14:20</span><span>现在</span></div>
      <div className="sf-dr"><Bars ws={[90, 70]} /><Bars ws={[90, 70]} /></div>
      <div className="sf-dr hov">
        <p className="sf-p"><del>研究采用目的抽样，兼顾专业与年级分布。</del></p>
        <p className="sf-p sf-empty-p">（这一段已删除）</p>
        <span className="sf-chip a-press3"><Icon name="reset" size={13} />恢复这一段</span><Ptr className="a-ptr-restore" />
      </div>
      <div className="sf-dr"><Bars ws={[84]} /><Bars ws={[84]} /></div>
    </div>
  </div>
);

/* ---------------- 第五章 ---------------- */

/* 第 17 课 · 外观与主题色：换一种主题色，按钮、链接、选中态一起换 */
const accent = (
  <div className="sf-stage">
    <div className="sf-col sf-acc">
      <div className="sf-sw">{["#5A62DE", "#2F6FEB", "#0F858A", "#2C8A56", "#C46F09"].map((c) => <i key={c} style={{ background: c }} />)}<i className="sf-ring a-ring" /></div>
      <div className="sf-doc">
        <div className="sf-h sm">第三章　研究设计</div>
        <p className="sf-p">详见 <span className="sf-al a-acc-fg">访谈提纲.pdf</span> 与<span className="sf-asel a-acc-bg">附录 B</span>。</p>
        <div className="sf-abtn a-acc-btn">导出…</div>
      </div>
    </div>
  </div>
);

/* 第 18 课 · 套用预设：内置几种场景版式，选一个，页面跟着变 */
const presetMenu = (
  <div className="sf-stage">
    <div className="sf-col">
      <div className="sf-selbtn">套用预设…<Icon name="chev" size={12} /></div>
      <div className="sf-pop">
        <div className="sf-list"><i className="sf-hi a-menu" />
          {["学位论文", "课程论文", "投稿", "打印稿"].map((t) => <div key={t} className="sf-item">{t}</div>)}</div>
      </div>
    </div>
    <div className="sf-sheet"><div className="hd">学位论文　第 3 页</div><div className="sf-h sm c">第三章　研究设计</div><Bars ws={[100, 96, 100, 70, 100, 88]} /><div className="ft num">— 3 —</div></div>
  </div>
);

/* 第 19 课 · 导出整个文件夹：按文件树顺序合并成一个文件 */
const folderMerge = (
  <div className="sf-stage sf-merge">
    <div className="sf-col">
      {["01 绪论.md", "02 文献综述.md", "03 研究设计.md"].map((t, i) => <div key={t} className="sf-file a-out" style={d(i)}><Icon name="markdown" size={14} />{t}</div>)}
    </div>
    <span className="sf-arrow"><Icon name="right" size={16} /></span>
    <div className="sf-file big"><Icon name="word" size={18} /><b>毕业论文.docx</b>
      <div className="sf-secs">{[0, 1, 2].map((i) => <i key={i} className="a-in" style={d(i)} />)}</div>
    </div>
  </div>
);

/* 第 20 课 · 写作统计：最近 7 天每天写了多少 */
const stats = (
  <div className="sf-stage">
    <div className="sf-doc sf-stats">
      <div className="sf-sh"><span>今天 <b className="up num">+1,280</b> 字</span><span className="num">全文 32,416 字</span></div>
      <div className="sf-chart">{[42, 68, 30, 84, 56, 92, 74].map((h, i) => (
        <div key={i} className="c"><i className="a-grow" style={{ height: `${h}%`, ...d(i) }} /><span>{"一二三四五六日"[i]}</span></div>
      ))}</div>
    </div>
  </div>
);

const FIGS: Record<string, ReactNode> = {
  folderMenu, openFolder, livePreview, slashMenu, dragBlock, taskList, tableTab, mathPreview,
  showAll, refPane, diff, noteBubble, cite: citeFig, tidy: tidyFig, versions, restore, accent, presetMenu, folderMerge, stats,
};

/** 滚进视口才播放，滚出去就停 */
export function StepFig({ id }: { id: string }) {
  const ref = useRef<HTMLElement>(null);
  const [play, setPlay] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setPlay(e.isIntersecting), { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const f = FIGS[id];
  return f ? <figure ref={ref} className={"ac-fig" + (play ? " play" : "")} aria-hidden="true">{f}</figure> : null;
}
