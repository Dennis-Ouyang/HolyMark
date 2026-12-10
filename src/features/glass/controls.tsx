/**
 * 液态玻璃套件里换掉的基础控件。HolyMark 自己的 <Segmented>、<Toggle>、<Range>、<Check> 在套件开着时改画这些，
 * 接口和原来的一样，调用的地方不用改。里面全是 Liquid Glass UI 的组件，只通过 props 和类名定制：
 * - 分段（几个选一个）→ GlassTabs：选中的一格是一颗透镜，切换时鼓起来滑过去；
 * - 开关 → Switch：拨过去时旋钮鼓成清透的玻璃，落定后变白；
 * - 滑块 → RangeSlider：按住时旋钮张开成一块宽透镜，弯折下面的轨道；
 * - 复选框 → Checkbox：勾在玻璃帽下面画出来，按下时帽子鼓起。
 * 这个目录在 Tailwind 的扫描范围里（glass.css 的 @source），这里写的工具类才会生成。
 */
import { useEffect, useRef } from "react";
import { GlassTabs } from "../../vendor/liquid-glass/glass-tabs";
import { Switch } from "../../vendor/liquid-glass/controls/Switch";
import { RangeSlider } from "../../vendor/liquid-glass/controls/RangeSlider";
import { Checkbox } from "../../vendor/liquid-glass/controls/Checkbox";
import { Icon } from "../../components/Icons";
import { useKitState } from "./kit";

export function GlassSegmented<T extends string | boolean>({ value, options, onChange, label, full, disabled, icons }: {
  value: T; options: [T, string][]; onChange: (v: T) => void; label: string; full?: boolean; disabled?: boolean; icons?: string[];
}) {
  // GlassTabs 的值只能是字符串：用下标当值
  const idx = options.findIndex(([v]) => v === value);
  return (
    <div className={`lg-segm ${full ? "flex w-full" : "inline-flex"} ${disabled ? "pointer-events-none opacity-40" : ""}`} aria-disabled={disabled || undefined}>
      <GlassTabs
        aria-label={label}
        size="sm"
        value={idx < 0 ? null : String(idx)}
        onValueChange={(i) => onChange(options[+i][0])}
        className={full ? "w-full [&>[role=radio]]:flex-1" : ""}
        highlightClassName="bg-white dark:bg-neutral-700"
        options={options.map(([, l], i) => icons
          ? { value: String(i), label: "", icon: <Icon name={icons[i]} size={16} />, "aria-label": l }
          : { value: String(i), label: l })}
      />
    </div>
  );
}

/** 给组件库控件里真正的那个可聚焦元素补上无障碍名称（它们的 label 是可见文字，HolyMark 的文字在控件外面） */
function useAriaName<E extends HTMLElement = HTMLSpanElement>(label: string, selector: string) {
  const box = useRef<E>(null);
  useEffect(() => { box.current?.querySelector(selector)?.setAttribute("aria-label", label); });
  return box;
}

export function GlassToggle({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  const { mode, accent } = useKitState();
  const box = useAriaName(label, '[role="switch"]');
  return (
    <span ref={box} className="lg-switch inline-flex" onClick={(e) => e.stopPropagation()}>
      <Switch checked={on} onChange={onChange} label="" size="sm" theme={mode} color={accent} disabled={disabled} />
    </span>
  );
}

export function GlassRange({ value, onChange, min, max, step, label }: { value: number; onChange: (v: number) => void; min: number; max: number; step?: number; label: string }) {
  const { mode, accent } = useKitState();
  const box = useAriaName<HTMLDivElement>(label, 'input[type="range"]');
  return (
    <div ref={box} className="lg-range w-full">
      <RangeSlider value={value} onChange={onChange} min={min} max={max} step={step} label="" size="sm" theme={mode} color={accent} startIcon="none" endIcon="none" showValue={false} />
    </div>
  );
}

export function GlassCheck({ checked, onChange, label, mixed }: { checked: boolean; onChange: (v: boolean) => void; label: string; mixed?: boolean }) {
  const { mode, accent } = useKitState();
  const box = useAriaName(label, 'button, [role="checkbox"]');
  return (
    <span ref={box} className={`lg-check inline-flex ${mixed ? "opacity-70" : ""}`} onClick={(e) => e.stopPropagation()}>
      <Checkbox checked={checked} onChange={onChange} label="" size="sm" theme={mode} color={accent} />
    </span>
  );
}
