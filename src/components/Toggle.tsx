/**
 * 开关与复选框。平时是 HolyMark 自己的 .switch 和原生复选框；主题换成液态玻璃（kit: glass）时
 * 开关改画组件库的玻璃开关（见 features/glass/controls.tsx），复选框不换：一列列表里每行一颗玻璃太吵，
 * 扁平的勾选框更安静。调用的地方只管 on / onChange / label。
 */
import { useGlassEffects } from "../features/glass/kit";
import { GlassToggle } from "../features/glass/controls";

export function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  if (useGlassEffects()) return <GlassToggle on={on} onChange={onChange} label={label} disabled={disabled} />;
  return <button type="button" className={"switch" + (on ? " on" : "")} role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)} />;
}

/** mixed：部分选中（画成横杠） */
export function Check({ checked, onChange, label, mixed }: { checked: boolean; onChange: (v: boolean) => void; label: string; mixed?: boolean }) {
  return <input type="checkbox" checked={checked} aria-label={label} ref={(el) => { if (el) el.indeterminate = !!mixed; }} onChange={(e) => onChange(e.target.checked)} />;
}
