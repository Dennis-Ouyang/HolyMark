/**
 * 学院、四步导览、示例文稿和课程操作按钮的接线：App 只需把需要的能力交进来，把 node 放进界面。
 * 课程操作做之前先看条件（有没有打开文稿、是不是阅读模式、是不是浏览器预览），不满足就用提示条说明并给出能做的动作。
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { Backend } from "../../lib/backend";
import type { Pane } from "../../components/Dialogs";
import type { SayFn } from "../../app/appUtils";
import { Presence } from "../../components/Presence";
import { Academy, type AcademyPage } from "./Academy";
import { TOASTS, type TourTarget } from "./content";
import { academy, useAcademyState } from "./progress";
import { PRACTICE_START, practiceFiles } from "./practice";
import { blockTips, TipLayer, useTipsReset } from "./tips";
import { Tour } from "./Tour";

export interface UseAcademyArgs {
  be: Backend | null;
  root: string;
  single: string;
  path: string;
  reading: boolean;
  exitReading: () => void;
  narrow: boolean;
  showSide: () => void;
  openPanel: () => void;
  leaveFocus: () => void;
  /** 执行命令注册表里的命令 */
  menu: (id: string) => void;
  openSettings: (pane?: Pane) => void;
  toggleShowAll: () => void;
  /** 打开文件夹但不记进最近打开（示例文稿用） */
  openSandbox: (dir: string, file: string) => Promise<void>;
  newFile: () => void;
  adoptSingle: () => void;
  /** 有对话框开着时不自动开始导览 */
  dlgOpen: boolean;
  mac: boolean;
  framed: boolean;
  say: SayFn;
}

/** 课程操作：要先打开文稿的、会改正文的、要先有工作区的、只有桌面版能用的 */
const NEED_DOC = new Set(["toggle_ribbon", "panel_outline", "insert_table", "math_symbols", "compare_file", "panel_notes", "cite", "save_version_named", "panel_versions", "export"]);
const EDITS = new Set(["insert_table", "math_symbols", "cite"]);
const NEED_ROOT = new Set(["show_all_files", "ref_open", "import_docx"]);
const DESKTOP = new Set(["import_docx"]);

export function useAcademy(a: UseAcademyArgs) {
  const st = useAcademyState();
  const [page, setPage] = useState<AcademyPage | null>(null);
  const [touring, setTouring] = useState(false);
  const [demoRoot, setDemoRoot] = useState("");
  const inDemo = !!demoRoot && a.root === demoRoot;
  const aRef = useRef(a);
  aRef.current = a;
  useTipsReset();

  // 学院开着时不弹首次使用提示
  useEffect(() => (page !== null ? blockTips() : undefined), [page !== null]); // eslint-disable-line react-hooks/exhaustive-deps
  // 打开过文件夹，开始页的欢迎介绍就算走过了
  useEffect(() => { if (a.root || a.single) academy.setWelcomed(); }, [a.root, a.single]);

  const open = useCallback((p: AcademyPage = "home") => setPage(p), []);
  const close = useCallback(() => setPage(null), []);

  const openDemo = useCallback(async () => {
    const { be, openSandbox, say } = aRef.current;
    if (!be) return;
    try {
      const dir = await be.prepareDemo(practiceFiles());
      setDemoRoot(dir);
      await openSandbox(dir, `${dir}/${PRACTICE_START}`);
      academy.setWelcomed();
      setPage(null);
    } catch (e) {
      say(String((e as Error)?.message ?? e).replace(/^Error:\s*/, "") || "没能打开示例文稿", "error");
    }
  }, []);

  const startTour = useCallback(() => {
    const { path, say } = aRef.current;
    if (!path) { say(TOASTS.needDoc, { label: "打开示例文稿", run: () => { void openDemo(); } }); return; }
    setPage(null);
    aRef.current.leaveFocus();
    setTouring(true);
  }, [openDemo]);

  // 第一次进入打开了文稿的工作区：自动开始导览
  useEffect(() => {
    if (st.toured || touring || page !== null || a.dlgOpen || !a.path) return;
    const t = window.setTimeout(() => { aRef.current.leaveFocus(); setTouring(true); }, 700);
    return () => window.clearTimeout(t);
  }, [st.toured, touring, page, a.dlgOpen, a.path]);

  const endTour = useCallback((skipped: boolean) => {
    setTouring(false);
    academy.setToured();
    if (skipped) aRef.current.say(TOASTS.tourSkipped, { label: "打开学院", run: () => setPage("home") });
  }, []);

  const prepare = useCallback((t: TourTarget) => {
    const x = aRef.current;
    if (t === "side" && !x.narrow) x.showSide();
    if (t === "panel" && !x.narrow) x.openPanel();
  }, []);

  /** 课程操作按钮 */
  const runAction = useCallback((act: string) => {
    const x = aRef.current;
    const say = x.say;
    if (act === "demo") { void openDemo(); return; }
    if (DESKTOP.has(act) && x.be?.isDemo) { say(TOASTS.desktopOnly); return; }
    if (NEED_ROOT.has(act) && !x.root) {
      if (x.single) say(TOASTS.single, { label: "打开所在文件夹", run: () => { setPage(null); x.adoptSingle(); } });
      else say(TOASTS.needDoc, { label: "打开示例文稿", run: () => { void openDemo(); } });
      return;
    }
    if (NEED_DOC.has(act) && !x.path) {
      if (x.root) say(TOASTS.emptyFolder, { label: "新建文稿", run: () => { setPage(null); x.newFile(); } });
      else say(TOASTS.needDoc, { label: "打开示例文稿", run: () => { void openDemo(); } });
      return;
    }
    if (EDITS.has(act) && x.reading) { say(TOASTS.reading, { label: "退出阅读模式", run: x.exitReading }); return; }
    setPage(null);
    // 学院收起后再执行，焦点和面板都回到写作界面
    window.setTimeout(() => {
      switch (act) {
        case "settings_general": x.openSettings("general"); break;
        case "settings_editor": x.openSettings("editor"); break;
        case "settings_keys": x.openSettings("keys"); break;
        case "show_all_files": x.toggleShowAll(); break;
        default: x.menu(act);
      }
    }, 120);
  }, [openDemo]);

  /** 帮助类命令（⌘K、macOS 帮助菜单） */
  const onHelp = useCallback((id: string) => {
    if (id === "help_academy") setPage("home");
    else if (id === "help_syntax") setPage("A");
    else if (id === "help_keys") setPage("B");
    else if (id === "help_tour") startTour();
    else if (id === "help_demo") void openDemo();
  }, [startTour, openDemo]);

  const resetTips = useCallback(() => {
    const undo = academy.resetTips();
    aRef.current.say(TOASTS.reset, "success", { label: "撤销", run: () => { undo(); aRef.current.say(TOASTS.resetUndone); } });
  }, []);

  const node = (
    <>
      <Presence ms={110}>{page !== null && (
        <Academy page={page} onPage={setPage} onClose={close} onAction={runAction} onTour={startTour} onDemo={() => { void openDemo(); }}
          inDemo={inDemo} onResetTips={resetTips} mac={a.mac} framed={a.framed} />
      )}</Presence>
      <Presence ms={110}>{touring && <Tour prepare={prepare} onDone={endTour} />}</Presence>
      <TipLayer onLesson={(n) => setPage(n)} />
    </>
  );

  return { page, open, close, openDemo, startTour, onHelp, inDemo, touring, node, welcomed: st.welcomed };
}
