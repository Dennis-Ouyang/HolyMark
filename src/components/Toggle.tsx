/**
 * 开关与复选框。平时是 HolyMark 自己的 .switch 和原生复选框；主题换成液态玻璃（kit: glass）时
 * 改画组件库的玻璃开关、玻璃复选框（见 features/glass/controls.tsx）。调用的地方只管 on / onChange / label。
 */
import { useGlass } from "../features/glass/kit";
import { GlassCheck, GlassToggle } from "../features/glass/controls";

export function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  if (useGlass()) return <GlassToggle on={on} onChange={onChange} label={label} disabled={disabled} />;
  return <button type="button" className={"switch" + (on ? " on" : "")} role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)} />;
}

/** mixed：部分选中（原生复选框画成横杠；玻璃复选框淡一些） */
export function Check({ checked, onChange, label, mixed }: { checked: boolean; onChange: (v: boolean) => void; label: string; mixed?: boolean }) {
  if (useGlass()) return <GlassCheck checked={checked} onChange={onChange} label={label} mixed={mixed} />;
  return <input type="checkbox" checked={checked} aria-label={label} ref={(el) => { if (el) el.indeterminate = !!mixed; }} onChange={(e) => onChange(e.target.checked)} />;
}
