/**
 * 首次使用提示的触发点（docs/academy-copy.md 第四节）：状态变化的在这里用 effect 盯着，
 * 编辑器里自己画的浮层（斜杠菜单、块把手菜单、插入浮层……）和功能区页签用一个 DOM 监听统一接住。
 * 该不该出现由 requestTip 统一判断，这里只管「时机到了」和「贴在哪」。
 */
import { useEffect, useRef } from "react";
import { requestTip, type Anchor } from "./tips";
import type { TipId } from "./content";

export interface TriggerState {
  root: string;
  single: string;
  path: string;
  dlg: string | null;
  batch: boolean;
  tab: string;
  showPanel: boolean;
  reading: boolean;
  focus: boolean;
  refPath: string;
  countPop: string | null;
  versionCmp: boolean;
  showAllFiles: boolean;
  manualOrder: boolean;
  folderMenu: boolean;
  treeMenu: boolean;
  /** 学院或导览开着时不触发 */
  busy: boolean;
}

/** 刚变成真时调用一次 */
function useRise(on: boolean, f: () => void) {
  const was = useRef(on);
  useEffect(() => {
    if (on && !was.current) f();
    was.current = on;
  });
}

/** 等下一帧（浮层刚挂上、位置还没算好）再请求 */
/** 等下一帧（浮层刚挂上、位置还没算好）再请求。a 是提示讲的那个东西，提示不压住它；avoid 是另外也不能压住的区域 */
const laterTip = (id: TipId, a: Anchor, prefer?: Parameters<typeof requestTip>[2], avoid?: Anchor[]) => requestAnimationFrame(() => requestAnimationFrame(() => requestTip(id, a, prefer, avoid)));


export function useTipTriggers(st: TriggerState) {
  // 学院、导览开着时不算；时机只看功能本身的状态变化（学院关上时不会补弹）
  const okRef = useRef(!st.busy);
  okRef.current = !st.busy;
  const later = (id: TipId, a: Anchor, prefer?: Parameters<typeof requestTip>[2], avoid?: Anchor[]) => { if (okRef.current) laterTip(id, a, prefer, avoid); };
  // 1 工作区：首次打开文件夹、首次点开文件夹菜单
  useRise(!!st.root, () => later("workspace", ".app .side .folder:not(.none)", ["right", "below"]));
  useRise(st.folderMenu && !!st.root, () => later("workspace", ".menu", ["right", "below"], [".app .side .folder"]));
  // 2 单独打开文件
  useRise(!!st.single && !st.root, () => later("single", ".app .side .single-open", ["right", "below"]));
  // 3 文件树：显示所有文件、手动拖动、右键文件树
  useRise(st.showAllFiles, () => later("tree", ".app .side", ["right"], [".menu"]));
  useRise(st.manualOrder, () => later("tree", ".app .side", ["right"], [".menu"]));
  useRise(st.treeMenu, () => later("tree", ".menu", ["right", "left"]));
  // 4、5 导出
  useRise(st.dlg === "export" && !st.batch, () => later("export", ".xdlg", ["right", "left"]));
  useRise(st.dlg === "export" && st.batch, () => later("batch", ".xdlg", ["right", "left"]));
  // 7 搜索与命令、8 文件夹替换
  useRise(st.dlg === "palette", () => later("palette", ".scrim .search", ["right", "below", "left"]));
  useRise(st.dlg === "replace", () => later("replace", ".frep", ["right", "left"]));
  // 11 批注、12 版本：切到右栏页签
  useRise(st.showPanel && !!st.path && st.tab === "notes", () => later("notes", ".app .panel", ["left"]));
  useRise(st.showPanel && !!st.path && st.tab === "versions", () => later("versions", ".app .panel", ["left"]));
  // 14 并排参考
  useRise(!!st.refPath, () => later("ref", ".refpane", ["left", "below"]));
  // 补充提示：阅读模式、专注模式、字数统计、整篇对照
  // 挂在「按下」的按钮上：退出阅读模式后按钮弹起，提示跟着收起
  useRise(st.reading, () => later("x_reading", '.titlebar [aria-label="阅读模式"][aria-pressed="true"]', ["below", "left"]));
  useRise(st.focus && !!st.path, () => later("x_focus", '.titlebar [aria-label="段落聚焦"]', ["below", "left"]));
  useRise(st.countPop === "全文", () => later("x_count", ".countpop", ["right", "above"]));
  useRise(st.versionCmp, () => later("x_compare", ".app .main .cmp", ["right", "left", "below"]));

  // 编辑器里的浮层、功能区页签：DOM 上出现了才算
  useEffect(() => {
    const seenNode = (el: Element) => {
      if (!okRef.current) return;
      const hit = (sel: string) => (el.matches(sel) ? el : el.querySelector(sel));
      let x: Element | null;
      if ((x = hit(".hm-slash"))) laterTip("slash", () => document.querySelector(".hm-slash"), ["right", "left", "below", "above"]);
      else if ((x = hit(".ins"))) laterTip("insert", () => document.querySelector(".ins"), ["right", "left"]);
      else if ((x = hit(".hm-float.tidy"))) laterTip("tidy", () => document.querySelector(".hm-float.tidy"), ["left", "below"]);
      else if ((x = hit(".hm-notebub"))) laterTip("notes", () => document.querySelector(".hm-notebub"), ["right", "below", "above", "left"]);
      else if ((x = hit(".hm-float.symp"))) laterTip("x_symbols", () => document.querySelector(".hm-float.symp"), ["left", "below", "right"]);
      void x;
    };
    const mo = new MutationObserver((ms) => {
      for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) seenNode(n as Element);
    });
    mo.observe(document.body, { childList: true, subtree: true });
    // 点击：块把手（菜单出来后贴在菜单旁）、功能区「本文显示」页签
    const click = (e: MouseEvent) => {
      if (!okRef.current) return;
      const t = e.target as HTMLElement;
      if (t.closest(".hm-handle")) laterTip("handle", () => document.querySelector(".hm-hmenu"), ["right", "left"], [".hm-handle"]);
      const tab = t.closest(".rtabs [role=tab]");
      // 只在「本文显示」页签选中时挂着：切回「开始」「插入」或折叠功能区，提示就收起
      if (tab?.textContent?.includes("本文显示")) laterTip("layout", () => {
        const r = document.querySelector(".app .ribbon:not(.collapsed)");
        return r?.querySelector('.rtabs [role=tab][aria-selected="true"]')?.textContent?.includes("本文显示") ? r : null;
      }, ["below"]);
    };
    // 第一次在表格单元格里编辑（插入表格后光标就在第一格）
    const focusIn = (e: FocusEvent) => {
      if (!okRef.current) return;
      const t = (e.target as HTMLElement).closest?.(".hm-table");
      if (t) laterTip("x_table", () => (t.isConnected ? t : null), ["below", "above"]);
    };
    addEventListener("click", click, true);
    addEventListener("focusin", focusIn, true);
    return () => { mo.disconnect(); removeEventListener("click", click, true); removeEventListener("focusin", focusIn, true); };
  }, []);
}
