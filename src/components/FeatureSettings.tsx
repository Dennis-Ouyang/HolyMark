/** 新功能在设置里的几页 / 几行。Dialogs.tsx 里只接线，内容放在这里。 */
import { FONT_PRESETS, Settings } from "../lib/settings";
import type { TidyRules } from "../lib/tidy";
import { Segmented } from "./Segmented";

export function SRow({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return <div className="prow"><div className="pl">{label}{hint && <small>{hint}</small>}</div><div className="pc">{children}</div></div>;
}
export function Switch({ on, label, onChange }: { on: boolean; label: string; onChange: (v: boolean) => void }) {
  return <label className="inline"><button className={"switch" + (on ? " on" : "")} role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} /><span>{label}</span></label>;
}

/** 设置 → 编辑器里的阅读和书写环境（N13）。字体组合放在「标题字体」上方，作为快捷入口 */
export function FontPresets({ s, onChange }: { s: Settings; onChange: (p: Partial<Settings>) => void }) {
  return <SRow label="字体组合" hint="一次填好标题和正文字体，之后还能单独改">
    <div className="presets">{FONT_PRESETS.map((p) => (
      <button key={p.id} type="button" className={"btn sm" + (s.headingFont === p.heading && s.bodyFont === p.body ? " on" : "")} onClick={() => onChange({ headingFont: p.heading, bodyFont: p.body })}>{p.name}</button>
    ))}</div>
  </SRow>;
}

/** 纸张底色、打字机滚动、段落聚焦 */
export function EnvSettings({ s, onChange }: { s: Settings; onChange: (p: Partial<Settings>) => void }) {
  return <>
    <SRow label="纸张底色" hint="只作用于正文区"><Segmented label="纸张底色" value={s.paper} options={[["default", "默认"], ["cream", "米白"], ["gray", "护眼灰"]]} onChange={(v) => onChange({ paper: v })} /></SRow>
    <SRow label="打字机滚动" hint="保持光标在屏幕中央"><Switch on={s.typewriter} label="开启" onChange={(v) => onChange({ typewriter: v })} /></SRow>
    <SRow label="段落聚焦" hint="淡化其余段落"><Switch on={s.paraFocus} label="开启" onChange={(v) => onChange({ paraFocus: v })} /></SRow>
    <SRow label="写作时淡出界面" hint="连续打字时功能区、两侧栏和状态栏淡下去，动一下鼠标就回来"><Switch on={s.hush} label="开启" onChange={(v) => onChange({ hush: v })} /></SRow>
    <SRow label="改动痕迹" hint="正文左侧细线标出上次存档以来改过的段落"><Switch on={s.changeMarks} label="开启" onChange={(v) => onChange({ changeMarks: v })} /></SRow>
    <SRow label="滚动条标记" hint="滚动条旁标出标题、批注和改过的段落在全文里的位置"><Switch on={s.scrollMarks} label="开启" onChange={(v) => onChange({ scrollMarks: v })} /></SRow>
    <SRow label="目录篇幅刻度" hint="目录里每个标题右边一条细线，长短表示这一节在同级里的篇幅"><Switch on={s.outlineMeter} label="开启" onChange={(v) => onChange({ outlineMeter: v })} /></SRow>
    <SRow label="标题栏显示当前章节" hint="路径后面显示正在写的章节，点一下可跳到别的章节"><Switch on={s.sectionCrumb} label="开启" onChange={(v) => onChange({ sectionCrumb: v })} /></SRow>
    <SRow label="标点挤压" hint={trimSupported() ? "连续的全角标点挤紧一点，中西文之间留出间距；只影响显示，不改文字" : "这台电脑的系统组件还不支持，开了暂时看不出变化"}><Switch on={s.cjkTrim} label="开启" onChange={(v) => onChange({ cjkTrim: v })} /></SRow>
  </>;
}

/** 界面内核认不认标点挤压、中西文自动间距（Windows 的 WebView2 认，旧版 Mac 系统的 WebKit 可能不认） */
function trimSupported() {
  return typeof CSS !== "undefined" && (CSS.supports("text-spacing-trim", "trim-start") || CSS.supports("text-autospace", "normal"));
}

/** 设置 → 排版整理：每条规则一行 */
export function TidySettings({ s, onChange }: { s: Settings; onChange: (p: Partial<Settings>) => void }) {
  const t = s.tidy;
  const set = (p: Partial<TidyRules>) => onChange({ tidy: { ...t, ...p } });
  return <>
    <p className="pnote">只在你执行「中文排版整理」时才改，打字时不会自动改。代码、公式、链接地址、文献引用、批注标记和 HTML 永远不动。</p>
    <SRow label="中英文之间的空格"><Segmented label="中英文之间的空格" value={t.space} options={[["off", "不处理"], ["add", "加空格"], ["remove", "去掉"]]} onChange={(v) => set({ space: v })} /></SRow>
    <SRow label="半角标点" hint="只在紧挨着中文时转；英文句子、数字、网址不动"><Switch on={t.punct} label="转成全角" onChange={(v) => set({ punct: v })} /></SRow>
    <SRow label="引号"><Segmented label="引号" value={t.quotes} options={[["off", "不处理"], ["corner", "「」"], ["curly", "“”"]]} onChange={(v) => set({ quotes: v })} /></SRow>
    <SRow label="省略号和破折号" hint="... 和 。。。 转成 ……，-- 转成 ——"><Switch on={t.dash} label="转换" onChange={(v) => set({ dash: v })} /></SRow>
    <SRow label="全角字母、数字"><Switch on={t.fullwidth} label="转成半角" onChange={(v) => set({ fullwidth: v })} /></SRow>
    <SRow label="多余的空格" hint="行首缩进和 Markdown 的硬换行保留"><Switch on={t.spaces} label="清理连续空格、行末空格" onChange={(v) => set({ spaces: v })} /></SRow>
    <SRow label="重复字词" hint="的的、了了这类只标出来，不改"><Switch on={t.repeats} label="提示" onChange={(v) => set({ repeats: v })} /></SRow>
  </>;
}
