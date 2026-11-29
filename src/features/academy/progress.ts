/**
 * 学习进度与教学引导的状态：读过哪几课、看过哪些首次使用提示、提示开关、欢迎和导览是否已经走过。
 * 存在本机（localStorage），和工作区文件分开（附录 C）。React 里用 useAcademyState() 订阅。
 */
import { useSyncExternalStore } from "react";
import { LESSONS, tipOfId, type TipId } from "./content";

export interface AcademyState {
  /** 已读课程的课号 */
  read: number[];
  /** 已查看（点过「知道了」、关闭、或「查看教程」）的提示 */
  seen: TipId[];
  /** 「首次使用提示」开关 */
  tipsOn: boolean;
  /** 开始页的欢迎介绍已经走过（打开过文件夹或示例文稿） */
  welcomed: boolean;
  /** 四步导览已经走完或跳过 */
  toured: boolean;
}

const KEY = "hm-academy";
const EMPTY: AcademyState = { read: [], seen: [], tipsOn: true, welcomed: false, toured: false };

function load(): AcademyState {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null");
    if (raw && typeof raw === "object") return { ...EMPTY, ...raw };
  } catch { /* 读不到就从头开始 */ }
  return { ...EMPTY };
}

let state: AcademyState = load();
const listeners = new Set<() => void>();

function set(p: Partial<AcademyState>) {
  state = { ...state, ...p };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* 存不了就只在这次运行里记着 */ }
  listeners.forEach((f) => f());
}

export const academy = {
  get: () => state,
  subscribe(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; },
  markRead(n: number) { if (!state.read.includes(n) && LESSONS.some((l) => l.n === n)) set({ read: [...state.read, n] }); },
  markSeen(id: TipId) { if (!state.seen.includes(id)) set({ seen: [...state.seen, id] }); },
  setTipsOn(on: boolean) { set({ tipsOn: on }); },
  setWelcomed() { if (!state.welcomed) set({ welcomed: true }); },
  setToured() { if (!state.toured) set({ toured: true }); },
  /** 重置提示：已读课程不受影响。返回撤销用的函数 */
  resetTips(): () => void {
    const before = state.seen;
    set({ seen: [] });
    return () => set({ seen: before });
  },
  /** 这条提示现在该不该自动出现 */
  tipWanted(id: TipId): boolean {
    if (!state.tipsOn || state.seen.includes(id)) return false;
    const t = tipOfId(id);
    return !!t && !state.read.includes(t.lesson);
  },
  /** 测试用：回到初始状态 */
  _reset(p: Partial<AcademyState> = {}) { state = { ...EMPTY, ...p }; listeners.forEach((f) => f()); },
};

export function useAcademyState(): AcademyState {
  return useSyncExternalStore(academy.subscribe, academy.get, academy.get);
}
