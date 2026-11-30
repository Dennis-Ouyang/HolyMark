/**
 * 应用内检查更新和自动更新。
 *
 * 更新从 GitHub Releases 取（每个平台一份 latest-<系统>-<芯片>.json，CI 发布时生成），
 * 安装包用 Tauri 自己的更新签名校验，下载不经过浏览器，所以不会被 macOS 拦成「无法验证」。
 *
 * 流程：检查 → 有新版本（available）→ 下载（downloading）→ 准备好（ready）→ 重新启动并安装（installing）。
 * 自动更新打开时，启动后和每隔几小时在后台检查，有新版本就悄悄下好，下好了才在标题栏出现「重启以更新」；
 * 下载过程不打扰。手动检查（⌘K、设置 → 关于）时每一步都看得见。
 *
 * 这里只有状态和流程，不碰界面；真正和系统打交道的是 driver（桌面版用 Tauri 插件，浏览器预览可以用演示版）。
 */

export type Phase = "idle" | "checking" | "latest" | "available" | "downloading" | "ready" | "installing";

export interface UpdateState {
  phase: Phase;
  /** 新版本号 */
  version?: string;
  /** 更新内容（CHANGELOG 里这一版的 Markdown） */
  notes?: string;
  /** 下载进度 0–1；服务器没给大小时是 null */
  progress: number | null;
  /** 最近一次出错的说明（检查、下载、安装都算），下一步开始时清掉 */
  error?: string;
  /** 上次检查完成的时间（毫秒） */
  checkedAt?: number;
  /** 这一轮是不是用户自己点的（决定要不要把过程露出来） */
  manual: boolean;
  /** 标题栏的更新浮窗是否打开 */
  open: boolean;
}

export interface FoundUpdate {
  version: string;
  notes: string;
  download(onProgress: (p: number | null) => void): Promise<void>;
  /** 安装并重新启动；正常情况下不会返回（程序已经重启） */
  install(): Promise<void>;
}

export interface UpdateDriver {
  check(): Promise<FoundUpdate | null>;
}

type Listener = () => void;

/** 把出错原因翻成人话：网络问题最常见 */
export function updateError(e: unknown): string {
  const m = String((e as { message?: string })?.message ?? e ?? "");
  if (/network|connect|dns|timed? ?out|request|fetch|offline|error sending/i.test(m)) return "连不上更新服务器，请检查网络后再试";
  if (/signature/i.test(m)) return "下载的安装包校验没有通过，已丢弃，请稍后再试";
  if (/permission|denied|read-only|EACCES/i.test(m)) return "没有权限替换 HolyMark，请把它放在「应用程序」文件夹里再试";
  return m ? `更新没有成功：${m}` : "更新没有成功，请稍后再试";
}

export function createUpdater(driver: UpdateDriver | null, opts: { beforeInstall?: () => Promise<void>; now?: () => number } = {}) {
  let state: UpdateState = { phase: "idle", progress: null, manual: false, open: false };
  let found: FoundUpdate | null = null;
  let beforeInstall = opts.beforeInstall ?? (async () => {});
  const now = opts.now ?? (() => Date.now());
  const ls = new Set<Listener>();
  const set = (p: Partial<UpdateState>) => { state = { ...state, ...p }; ls.forEach((f) => f()); };

  const busy = () => state.phase === "checking" || state.phase === "downloading" || state.phase === "installing";

  /** 正在进行的那一次检查（只含检查本身，不含下载） */
  let inflight: Promise<void> | null = null;

  async function check(manual: boolean, autoDownload = true, openPop = manual): Promise<void> {
    if (!driver) return;
    // 后台正好在检查：等它出结果，不另起一次，也不能什么都不说就返回
    if (inflight) {
      if (manual) set({ manual: true });
      await inflight;
      if (!found) return; // 已是最新，或出错（原因已经记在 error 里）
    }
    // 已经找到、下好或正在处理：手动检查就把浮窗打开给他看，不重复检查
    if (found && state.phase !== "latest") { if (manual) set({ open: openPop, manual: true }); return; }
    if (busy()) return;
    const before = state.phase;
    set({ phase: "checking", manual, error: undefined });
    let f: FoundUpdate | null = null;
    const run = (async () => {
      try {
        f = await driver.check();
        if (!f) { set({ phase: "latest", checkedAt: now() }); return; }
        found = f;
        set({ phase: "available", version: f.version, notes: f.notes, checkedAt: now(), open: openPop });
      } catch (e) {
        // 后台检查失败不打扰，留着下次再试；中途有人手动点了，就把原因告诉他
        const show = manual || state.manual;
        set({ phase: show ? "idle" : before, error: show ? updateError(e) : undefined });
      }
    })();
    inflight = run;
    try { await run; } finally { inflight = null; }
    if (f && !manual && !state.manual && autoDownload) await download(false);
  }

  async function download(manual = true, thenInstall = false): Promise<void> {
    if (!found || state.phase === "downloading" || state.phase === "installing") return;
    if (state.phase === "ready") { if (thenInstall) await install(); return; }
    set({ phase: "downloading", progress: 0, error: undefined, manual: manual || state.manual });
    try {
      await found.download((p) => set({ progress: p }));
      set({ phase: "ready", progress: 1 });
      if (thenInstall) await install();
    } catch (e) {
      set({ phase: "available", progress: null, error: state.manual ? updateError(e) : undefined });
    }
  }

  async function install(): Promise<void> {
    if (!found) return;
    if (state.phase !== "ready") { await download(true, true); return; }
    set({ phase: "installing", error: undefined });
    try {
      await beforeInstall();
      await found.install();
    } catch (e) {
      set({ phase: "ready", error: updateError(e), open: true });
    }
  }

  return {
    get: () => state,
    subscribe: (f: Listener) => { ls.add(f); return () => { ls.delete(f); }; },
    supported: !!driver,
    check,
    download,
    install,
    setOpen: (open: boolean) => set({ open }),
    configure: (o: { beforeInstall?: () => Promise<void> }) => { if (o.beforeInstall) beforeInstall = o.beforeInstall; },
  };
}
export type Updater = ReturnType<typeof createUpdater>;

/** 标题栏要不要显示更新按钮：后台悄悄下载时不显示，下好了、或者用户自己在等时才显示 */
export function chipVisible(s: UpdateState): boolean {
  if (s.phase === "available" || s.phase === "ready" || s.phase === "installing") return true;
  return s.phase === "downloading" && s.manual;
}

/** 更新内容：CHANGELOG 的一节，拆成「小标题 + 条目」，只认 ### 和 - 开头的行 */
export function parseNotes(md: string): { title: string; items: string[] }[] {
  const out: { title: string; items: string[] }[] = [];
  for (const raw of md.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const h = /^#{2,4}\s+(.*)$/.exec(line);
    if (h) { out.push({ title: h[1], items: [] }); continue; }
    const li = /^[-*]\s+(.*)$/.exec(line);
    const text = li ? li[1] : line;
    if (!out.length) out.push({ title: "", items: [] });
    if (li || !out[out.length - 1].items.length) out[out.length - 1].items.push(text);
    else out[out.length - 1].items[out[out.length - 1].items.length - 1] += text;
  }
  return out.filter((g) => g.items.length);
}

/* ---------------- 驱动 ---------------- */

/** 桌面版：Tauri 的 updater 和 process 插件（用到时才加载，浏览器预览里不会加载） */
export function tauriDriver(): UpdateDriver {
  return {
    async check() {
      const { check } = await import("@tauri-apps/plugin-updater");
      const u = await check({ timeout: 20000 });
      if (!u) return null;
      let total: number | null = null, got = 0;
      return {
        version: u.version,
        notes: u.body ?? "",
        download: (onProgress) => u.download((ev) => {
          if (ev.event === "Started") { total = ev.data.contentLength ?? null; got = 0; onProgress(total ? 0 : null); }
          else if (ev.event === "Progress") { got += ev.data.chunkLength; onProgress(total ? Math.min(1, got / total) : null); }
          else onProgress(1);
        }),
        async install() {
          await u.install();
          // macOS 换好了程序包，要自己重启；Windows 的安装程序会接手，程序已经退出了
          const { relaunch } = await import("@tauri-apps/plugin-process");
          await relaunch();
        },
      };
    },
  };
}

/** 浏览器预览里看界面用（地址加 ?update=demo）：假装有个新版本，下载 2 秒 */
export function demoDriver(onInstall: () => void): UpdateDriver {
  return {
    async check() {
      await new Promise((r) => setTimeout(r, 700));
      return {
        version: "9.9.9",
        notes: "### 新增\n\n- **示例功能**：这是浏览器预览里的演示更新，用来看界面。\n- 第二条更新内容，说明一个可以感知的变化。\n\n### 修复\n\n- 修好了一个小问题。",
        async download(onProgress) {
          for (let i = 1; i <= 20; i++) { await new Promise((r) => setTimeout(r, 100)); onProgress(i / 20); }
        },
        async install() { await new Promise((r) => setTimeout(r, 900)); onInstall(); },
      };
    },
  };
}

/** 版本发布页（「更新内容」链接用） */
export const RELEASES_URL = "https://github.com/Dennis-Ouyang/HolyMark/releases";
export const releaseUrl = (v: string) => `${RELEASES_URL}/tag/v${v}`;
