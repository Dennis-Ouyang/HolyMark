/**
 * 自己的头像：只存在这台电脑上（localStorage），不写进任何文件。
 * 左下角的用户栏、自己写的批注旁边显示它；别人的批注、导出的文件里只有名字。
 * 没设头像时显示名字的第一个字。
 */
import { useSyncExternalStore } from "react";

const KEY = "holymark-avatar";
/** 存的尺寸：显示最大 56px，留够 2 倍屏的清晰度 */
const SIZE = 160;

let cur: string = (() => { try { return localStorage.getItem(KEY) || ""; } catch { return ""; } })();
const ls = new Set<() => void>();

export const getAvatar = () => cur;
export function setAvatar(dataUrl: string) {
  cur = dataUrl;
  try { if (dataUrl) localStorage.setItem(KEY, dataUrl); else localStorage.removeItem(KEY); } catch { /* 存不了就只在这次打开时有效 */ }
  ls.forEach((f) => f());
}
export function onAvatarChange(f: () => void) { ls.add(f); return () => { ls.delete(f); }; }
export function useAvatar() { return useSyncExternalStore(onAvatarChange, getAvatar); }

/** 名字的第一个字（中文取第一个字，英文取首字母大写）；没有名字时是「我」 */
export function initialOf(name: string) {
  const ch = [...(name || "").trim()][0];
  return ch ? ch.toUpperCase() : "我";
}

/** 把选来的图片居中裁成正方形、缩到 160px，存成 JPEG（几 KB） */
export async function imageToAvatar(file: Blob): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, bad) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => bad(new Error("图片读不出来"));
      i.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    if (!side) throw new Error("图片读不出来");
    const c = document.createElement("canvas");
    c.width = c.height = SIZE;
    const g = c.getContext("2d")!;
    // 透明的 PNG 铺白底，存成 JPEG 才不会变黑
    g.fillStyle = "#fff";
    g.fillRect(0, 0, SIZE, SIZE);
    g.imageSmoothingQuality = "high";
    g.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, SIZE, SIZE);
    return c.toDataURL("image/jpeg", 0.88);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** 编辑器里（不是 React）用的头像：mine 为真且设了头像时显示图片，否则显示名字的第一个字 */
export function avatarEl(name: string, mine: boolean, size = 18): HTMLElement {
  const el = document.createElement("span");
  el.className = "hm-avatar" + (mine ? " mine" : "");
  el.style.setProperty("--av", size + "px");
  el.setAttribute("aria-hidden", "true");
  const src = mine ? getAvatar() : "";
  if (src) {
    const img = document.createElement("img");
    img.src = src;
    img.alt = "";
    el.append(img);
  } else el.textContent = initialOf(name);
  return el;
}
