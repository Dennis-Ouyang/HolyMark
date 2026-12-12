/**
 * 液态玻璃套件下的标签栏、段落样式：和分段（<Segmented>，「并排 / 合并」）用同一颗玻璃透镜——
 * 一条浅灰的轨道，选中的一格是白色小块；换选项时白块鼓成清透的玻璃滑过去，按住还能拖。
 * 透镜是组件库的 GlassLens：它把选中项里 [data-glass-highlight] 的底色当成自己的颜色，并且丢掉透明度，
 * 所以高亮块一定要是不透明的颜色（浅色纯白，深色 #404040，和 GlassSegmented 一致，见 glass.css 的 .lg-hl）。
 *
 * 用法：
 *   <div role="tablist" {...lensHost(glass)}>     ← 轨道（套件开着时画浅灰底）
 *     <TabLens value={选中的值} />                 ← 第一个子元素
 *     <button role="tab" aria-selected={…}>        ← 选项要带 role="tab" 或 role="radio"
 *       <LensHl on={选中} />文字
 *     </button>
 *   </div>
 * 套件关着时三者都不输出东西，界面是 HolyMark 自己的样子。
 */
import { GlassLens } from "../../vendor/liquid-glass/glass-lens";
import { useGlass, useGlassEffects } from "./kit";

export function TabLens({ value }: { value: string | null }) {
  const glass = useGlassEffects();
  return glass ? <GlassLens value={value} /> : null;
}

/** 选中项里的高亮块：透镜停下来时就是它，滑动时透镜接手 */
export function LensHl({ on }: { on: boolean }) {
  const glass = useGlass();
  return glass && on ? <span className="lg-hl" data-glass-highlight="" aria-hidden="true" /> : null;
}

export const lensHost = (on: boolean): Record<string, string> => (on ? { "data-lens": "", "data-glass-host": "", "data-glass-own": "" } : {});
