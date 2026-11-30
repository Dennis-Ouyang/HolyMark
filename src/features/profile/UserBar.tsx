/**
 * 左栏底部的用户栏（macOS 和 Windows 一样）：
 * 左边是自己的圆形头像和昵称，点开是从按钮上方长出来的浮窗，在里面换头像、改昵称；
 * 右边从左到右：有新版本时的圆形更新按钮、学院、设置。
 *
 * 昵称就是批注署名（设置 → 通用里的同一项），会写进文件；头像只存在这台电脑上，
 * 只在自己的批注旁边显示，别人打开文件看不到。
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "../../components/Icons";
import { Presence } from "../../components/Presence";
import { UpdateDot } from "../updater/UpdateUI";
import { tipOf } from "../../lib/commandRegistry";
import { notify } from "../../editor/notice";
import { getAvatar, imageToAvatar, initialOf, setAvatar, useAvatar } from "./avatar";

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

interface Props {
  /** 昵称（批注署名），空着时显示「我」 */
  name: string;
  onName: (name: string) => void;
  onAcademy: () => void;
  onSettings: () => void;
  /** 左栏看不见的时候（收起、窄窗口抽屉关着），更新按钮交给标题栏 */
  sideVisible: boolean;
}

export function UserBar({ name, onName, onAcademy, onSettings, sideVisible }: Props) {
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
      <button ref={btn} className={"ub-me" + (open ? " on" : "")} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((o) => !o)} title="头像和昵称">
        <Avatar name={name} size={22} />
        <span ref={nm} className={"ub-nm" + (clip ? " clip" : "")}>{name || "我"}</span>
      </button>
      <div className="ub-acts">
        <UpdateDot hidden={!sideVisible} />
        <button className="ib" title="HolyMark 学院" aria-label="HolyMark 学院" onClick={onAcademy}><Icon name="school" /></button>
        <button className="ib" title={tipOf("settings", "设置")} aria-label="设置" onClick={onSettings}><Icon name="gear" /></button>
      </div>
      <Presence ms={110}>{open && <ProfilePop anchor={btn} name={name} onName={onName} onClose={() => setOpen(false)} />}</Presence>
    </div>
  );
}

const W = 280;
function ProfilePop({ anchor, name, onName, onClose }: { anchor: React.RefObject<HTMLButtonElement>; name: string; onName: (n: string) => void; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const src = useAvatar();
  const [pos, setPos] = useState({ left: 8, bottom: 48 });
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
    const down = (e: MouseEvent) => {
      const t = e.target as Node;
      if (box.current?.contains(t) || anchor.current?.contains(t)) return;
      onClose();
    };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); anchor.current?.focus(); } };
    addEventListener("mousedown", down, true);
    addEventListener("keydown", key, true);
    return () => { removeEventListener("mousedown", down, true); removeEventListener("keydown", key, true); };
  }, [anchor, onClose]);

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

  return (
    <div ref={box} className="hm-float up profpop" role="dialog" aria-label="头像和昵称" style={{ left: pos.left, bottom: pos.bottom, width: W, transformOrigin: "bottom left" }}>
      <div className="pp-top">
        <button className="pp-av" onClick={() => file.current?.click()} aria-label={src ? "更换头像" : "设置头像"} title={src ? "更换头像" : "设置头像"}>
          <Avatar name={name} size={52} />
          <span className="pp-cam" aria-hidden="true"><Icon name="camera" size={16} /></span>
        </button>
        <div className="pp-txt">
          <label className="pp-lbl" htmlFor="pp-name">昵称</label>
          <input id="pp-name" className="tin" value={name} placeholder="我" maxLength={40} autoComplete="off" spellCheck={false}
            onChange={(e) => onName(e.target.value.replace(/\s+/g, ""))}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) onClose(); }} />
        </div>
      </div>
      <p className="pp-note">昵称会作为批注署名写进文件；头像只保存在这台电脑上，显示在你自己的批注旁边，别人看不到。</p>
      <div className="pp-f">
        <button className="btn" onClick={() => file.current?.click()}>{src ? "更换头像…" : "选择头像…"}</button>
        {src && <button className="lnk" onClick={remove}>移除头像</button>}
      </div>
      <input ref={file} type="file" accept="image/png,image/jpeg,image/gif,image/webp,image/heic" hidden
        onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
    </div>
  );
}
