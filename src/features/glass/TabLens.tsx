/**
 * 标签栏的玻璃透镜（Liquid Glass UI 的 GlassLens）：选中的那一格换了，透镜从旧的一格鼓起来、
 * 弯折着经过的标签滑过去，再落成平的高亮。HolyMark 自己的标签栏（功能区、右栏）照旧，
 * 套件开着时在标签栏里放 <TabLens>、在选中的标签里放 <LensMark>，标签栏的根上加 {...lensHost(on)}。
 * 约定（组件库的）：选项带 role="tab" 或 role="radio"；选中的那一个里有一个 data-glass-highlight 的平面高亮。
 */
import { GlassLens } from "../../vendor/liquid-glass/glass-lens";
import { useGlass } from "./kit";

export function TabLens({ value }: { value: string }) {
  return useGlass() ? <GlassLens value={value} /> : null;
}

export function LensMark() {
  return useGlass() ? <span className="lg-hi" data-glass-highlight="" aria-hidden="true" /> : null;
}

export const lensHost = (on: boolean) => (on ? { "data-glass-host": "", "data-glass-own": "" } : {});
