/**
 * 左栏底部的个人栏（macOS 和 Windows 一样）：
 * 左边是自己的圆形头像和昵称，点开是从按钮上方长出来的个人菜单；
 * 右边从左到右：有新版本时的圆形更新按钮、学院、设置。
 *
 * 个人菜单放「和我自己有关、偶尔用一下」的东西：今天写了多少字、外观、个人资料、快捷键、检查更新、反馈、关于。
 * 换头像、改昵称在「设置 → 通用 → 个人资料」里（ProfileRows），菜单里只给一个入口。
 *
 * 昵称就是批注署名，会写进文件；头像只存在这台电脑上，只在自己的批注旁边显示。
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "../../components/Icons";
import { Presence } from "../../components/Presence";
import { Segmented } from "../../components/Segmented";
import { UpdateDot } from "../updater/UpdateUI";
import { tipOf } from "../../lib/commandRegistry";
import { notify } from "../../editor/notice";
import { dayKey, loadLog, netOn } from "../../lib/writingLog";
import type { Settings } from "../../lib/settings";
import { getAvatar, imageToAvatar, initialOf, setAvatar, useAvatar } from "./avatar";

/** 反馈问题：GitHub 上的问题列表 */
export const FEEDBACK_URL = "https://github.com/Dennis-Ouyang/HolyMark/issues";

/** 圆形头像。mine 为假（别人的批注）时只显示名字的第一个字 */
export function Avatar({ name, size, mine = true }: { name: string; size: number; mine?: boolean }) {
  const own = useAvatar();
  const src = mine ? own : "";
  return (
    <span className={"hm-avatar" + (mine ? " mine" : "")} style={{ "--av": size + "px" } as React.CSSProperties} aria-hidden="true">
      {src ? <img src={src} alt="" /> : initialOf(name)}
    </span>
  );
}

/** 外观三档：跟随系统、浅色、深色，用图标胶囊（设置里也用这一份） */
export const THEMES: [Settings["theme"], string][] = [["system", "跟随系统"], ["light", "浅色"], ["dark", "深色"]];
export const THEME_ICONS = ["desktop", "sun", "moon"];

export type UserMenuAction = "profile" | "keys" | "update" | "feedback" | "about";

interface Props {
  /** 昵称（批注署名），空着时显示「我」 */
  name: string;
  theme: Settings["theme"];
  onTheme: (t: Settings["theme"]) => void;
  /** 当前主题固定了外观（只有一种外观，或选项固定了）：外观切换变灰，悬停说明原因 */
  themeLock?: string;
  /** 今天的字数算不算标点（跟设置走） */
  withPunct: boolean;
  onAction: (a: UserMenuAction) => void;
  onAcademy: () => void;
  onSettings: () => void;
  /** 左栏看不见的时候（收起、窄窗口抽屉关着），更新按钮交给标题栏 */
  sideVisible: boolean;
}

export function UserBar({ name, theme, onTheme, themeLock, withPunct, onAction, onAcademy, onSettings, sideVisible }: Props) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const nm = useRef<HTMLSpanElement>(null);
  const [clip, setClip] = useState(false);
  // 昵称被挤掉时才在右端渐隐，放得下就不加，免得把完整的字也淡掉
  useLayoutEffect(() => {
    const el = nm.current;
    if (!el) return;
    const measure = () => setClip(el.scrollWidth > el.clientWidth + 1);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [name]);
  useEffect(() => { if (!sideVisible) setOpen(false); }, [sideVisible]);

  return (
    <div className="side-foot userbar">
      <button ref={btn} className={"ub-me" + (open ? " on" : "")} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Avatar name={name} size={22} />
        <span ref={nm} className={"ub-nm" + (clip ? " clip" : "")}>{name || "我"}</span>
      </button>
      <div className="ub-acts">
        <UpdateDot hidden={!sideVisible} />
        <button className="ib" title="HolyMark 学院" aria-label="HolyMark 学院" onClick={onAcademy}><Icon name="school" /></button>
        <button className="ib" title={tipOf("settings", "设置")} aria-label="设置" onClick={onSettings}><Icon name="gear" /></button>
      </div>
      {/* 挂到 body 上：左栏是 overflow: hidden，带毛玻璃的主题里它还会成为 fixed 元素的定位容器，菜单右边会被裁掉 */}
      {createPortal(<Presence ms={110}>{open && <UserMenu anchor={btn} name={name} theme={theme} onTheme={onTheme} themeLock={themeLock} withPunct={withPunct}
        onAction={(a) => { setOpen(false); onAction(a); }} onClose={() => setOpen(false)} />}</Presence>, document.body)}
    </div>
  );
}

const W = 248;
const ITEMS: [UserMenuAction, string, string][] = [
  ["profile", "userCog", "个人资料…"],
  ["keys", "keyboard", "快捷键"],
  ["update", "update", "检查更新…"],
  ["feedback", "feedback", "反馈问题"],
  ["about", "info", "关于 HolyMark"],
];

function UserMenu({ anchor, name, theme, onTheme, themeLock, withPunct, onAction, onClose }: {
  anchor: React.RefObject<HTMLButtonElement | null>; name: string; theme: Settings["theme"]; onTheme: (t: Settings["theme"]) => void; themeLock?: string;
  withPunct: boolean; onAction: (a: UserMenuAction) => void; onClose: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: 8, bottom: 48 });
  const [today] = useState(() => netOn(loadLog(), dayKey(), withPunct));
  useLayoutEffect(() => {
    const place = () => {
      const r = anchor.current?.getBoundingClientRect();
      if (r) setPos({ left: Math.max(8, Math.round(r.left)), bottom: Math.round(innerHeight - r.top + 6) });
    };
    place();
    addEventListener("resize", place);
    return () => removeEventListener("resize", place);
  }, [anchor]);
  useEffect(() => {
    // 打开后焦点放在第一项上，方向键上下移动
    box.current?.querySelector<HTMLButtonElement>(".um-item")?.focus({ preventScroll: true });
    const down = (e: MouseEvent) => {
      const t = e.target as Node;
      if (box.current?.contains(t) || anchor.current?.contains(t)) return;
      onClose();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); anchor.current?.focus(); return; }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      const list = [...(box.current?.querySelectorAll<HTMLButtonElement>(".um-item") ?? [])];
      if (!list.length) return;
      e.preventDefault();
      const i = list.indexOf(document.activeElement as HTMLButtonElement);
      list[(i + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length].focus();
    };
    addEventListener("mousedown", down, true);
    addEventListener("keydown", key, true);
    return () => { removeEventListener("mousedown", down, true); removeEventListener("keydown", key, true); };
  }, [anchor, onClose]);

  const sign = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n).toLocaleString();
  return (
    <div ref={box} className="hm-float up usermenu" role="menu" aria-label="个人菜单" style={{ left: pos.left, bottom: pos.bottom, width: W, transformOrigin: "bottom left" }}>
      <div className="um-head">
        <Avatar name={name} size={32} />
        <div className="um-who">
          <b>{name || "我"}</b>
          <small>今天写了 <span className="num">{sign(today)}</span> 字</small>
        </div>
      </div>
      <div className="um-theme" title={themeLock}>
        <span><Icon name="sunMoon" size={14} />外观</span>
        <Segmented label="外观" value={theme} options={THEMES} icons={THEME_ICONS} disabled={!!themeLock} onChange={onTheme} />
      </div>
      <div className="um-list">
        {ITEMS.map(([id, icon, label]) => (
          <button key={id} className="um-item" role="menuitem" onClick={() => onAction(id)}>
            <Icon name={icon} size={15} /><span>{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** 设置 → 通用 → 个人资料：头像和昵称 */
export function ProfileRows({ name, onName, Row }: { name: string; onName: (n: string) => void; Row: (p: { label: string; hint?: string; children: React.ReactNode }) => React.JSX.Element }) {
  const file = useRef<HTMLInputElement>(null);
  const src = useAvatar();
  const pick = async (f: File | undefined) => {
    if (!f) return;
    try { setAvatar(await imageToAvatar(f)); }
    catch { notify("这张图片读不出来，换一张试试", "error"); }
  };
  // 先做后撤销：直接移除，提示条带「撤销」
  const remove = () => {
    const before = getAvatar();
    setAvatar("");
    notify("已移除头像", "success", { label: "撤销", run: () => setAvatar(before) });
  };
  return <>
    <Row label="头像" hint="只保存在这台电脑上，显示在左下角和你自己的批注旁边，别人看不到">
      <div className="pf-av">
        <button className="pp-av" onClick={() => file.current?.click()} aria-label={src ? "更换头像" : "选择头像"} title={src ? "更换头像" : "选择头像"}>
          <Avatar name={name} size={40} />
          <span className="pp-cam" aria-hidden="true"><Icon name="camera" size={14} /></span>
        </button>
        <button className="btn" onClick={() => file.current?.click()}>{src ? "更换…" : "选择图片…"}</button>
        {src && <button className="ib danger" onClick={remove} title="移除头像" aria-label="移除头像"><Icon name="trash" /></button>}
        <input ref={file} type="file" accept="image/png,image/jpeg,image/gif,image/webp,image/heic" hidden
          onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
      </div>
    </Row>
    <Row label="昵称" hint="也是批注署名：加批注时写在作者处，导出到 Word 后对方看到的就是这个名字">
      <input className="tin" style={{ width: 200 }} value={name} placeholder="我" aria-label="昵称" maxLength={40}
        onChange={(e) => onName(e.target.value.replace(/\s+/g, ""))} />
    </Row>
  </>;
}
