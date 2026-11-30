import { describe, expect, it, vi } from "vitest";
import { chipVisible, createUpdater, parseNotes, updateError, type FoundUpdate, type UpdateDriver } from "../src/features/updater/updater";

function fake(opts: { none?: boolean; failCheck?: boolean; failDownload?: boolean } = {}) {
  const calls: string[] = [];
  const found: FoundUpdate = {
    version: "1.2.3",
    notes: "### 新增\n\n- **甲**：一\n- 乙",
    async download(p) { calls.push("download"); if (opts.failDownload) throw new Error("error sending request"); p(0.5); p(1); },
    async install() { calls.push("install"); },
  };
  const driver: UpdateDriver = {
    async check() { calls.push("check"); if (opts.failCheck) throw new Error("network down"); return opts.none ? null : found; },
  };
  return { driver, calls };
}

describe("应用内更新", () => {
  it("没有新版本：latest，记下检查时间", async () => {
    const { driver } = fake({ none: true });
    const u = createUpdater(driver, { now: () => 42 });
    await u.check(true);
    expect(u.get()).toMatchObject({ phase: "latest", checkedAt: 42 });
  });

  it("后台检查到新版本：悄悄下好，标题栏不打扰直到下好", async () => {
    const { driver, calls } = fake();
    const u = createUpdater(driver);
    const seen: boolean[] = [];
    u.subscribe(() => { if (u.get().phase === "downloading") seen.push(chipVisible(u.get())); });
    await u.check(false);
    expect(calls).toEqual(["check", "download"]);
    expect(seen.every((v) => !v)).toBe(true);
    expect(u.get()).toMatchObject({ phase: "ready", version: "1.2.3", open: false });
    expect(chipVisible(u.get())).toBe(true);
  });

  it("自动下载关掉时只提示有新版本", async () => {
    const { driver, calls } = fake();
    const u = createUpdater(driver);
    await u.check(false, false);
    expect(calls).toEqual(["check"]);
    expect(u.get().phase).toBe("available");
  });

  it("手动检查到新版本：打开浮窗；点更新会先下载再保存、安装", async () => {
    const { driver, calls } = fake();
    const before = vi.fn(async () => { calls.push("save"); });
    const u = createUpdater(driver, { beforeInstall: before });
    await u.check(true);
    expect(u.get()).toMatchObject({ phase: "available", open: true });
    await u.install();
    expect(calls).toEqual(["check", "download", "save", "install"]);
    expect(u.get().phase).toBe("installing");
  });

  it("后台检查失败不出声；手动检查失败给出人话", async () => {
    const u1 = createUpdater(fake({ failCheck: true }).driver);
    await u1.check(false);
    expect(u1.get()).toMatchObject({ phase: "idle", error: undefined });
    const u2 = createUpdater(fake({ failCheck: true }).driver);
    await u2.check(true);
    expect(u2.get().error).toBe("连不上更新服务器，请检查网络后再试");
  });

  it("下载失败回到可更新，手动时说明原因", async () => {
    const u = createUpdater(fake({ failDownload: true }).driver);
    await u.check(true);
    await u.download(true);
    expect(u.get().phase).toBe("available");
    expect(u.get().error).toMatch(/连不上/);
  });

  it("已经找到新版本后再手动检查，不重复请求，只打开浮窗", async () => {
    const { driver, calls } = fake();
    const u = createUpdater(driver);
    await u.check(false);
    await u.check(true);
    expect(calls.filter((c) => c === "check")).toHaveLength(1);
    expect(u.get().open).toBe(true);
  });

  it("后台正在检查时手动点检查：等它出结果，不另起一次，结果算手动的", async () => {
    let release!: (v: FoundUpdate | null) => void;
    const calls: string[] = [];
    const driver: UpdateDriver = { check: () => { calls.push("check"); return new Promise((r) => { release = r; }); } };
    const u = createUpdater(driver);
    const bg = u.check(false);
    const manual = u.check(true);
    release(null);
    await Promise.all([bg, manual]);
    expect(calls).toEqual(["check"]);
    expect(u.get()).toMatchObject({ phase: "latest", manual: true });
  });

  it("后台检查失败时有人手动点过：把原因说出来", async () => {
    let fail!: (e: Error) => void;
    const driver: UpdateDriver = { check: () => new Promise((_, j) => { fail = j; }) };
    const u = createUpdater(driver);
    const bg = u.check(false);
    const manual = u.check(true);
    fail(new Error("network down"));
    await Promise.all([bg, manual]);
    expect(u.get().error).toMatch(/连不上/);
  });

  it("没有驱动（浏览器预览）时什么都不做", async () => {
    const u = createUpdater(null);
    await u.check(true);
    expect(u.supported).toBe(false);
    expect(u.get().phase).toBe("idle");
  });

  it("更新说明按小标题分组", () => {
    expect(parseNotes("### 新增\n\n- 甲\n- 乙\n\n### 修复\n\n- 丙")).toEqual([
      { title: "新增", items: ["甲", "乙"] }, { title: "修复", items: ["丙"] },
    ]);
    expect(parseNotes("")).toEqual([]);
    expect(updateError(new Error("signature mismatch"))).toMatch(/校验/);
  });
});
