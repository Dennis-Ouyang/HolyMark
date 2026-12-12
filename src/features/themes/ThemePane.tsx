/**
 * 设置 → 主题：外观、主题色，已装的主题（点一下换上），和主题市场（装、更新）。
 * - 换主题直接生效，不弹确认；卸载先做后撤销（提示条带「撤销」）；
 * - 只有深色（或浅色）的主题：换上时外观跟着切过去；之后切到另一种外观时用默认配色，「外观」一行写明；
 * - 主题市场先取 GitHub 上最新的目录，连不上用随应用附带的那份，在标题旁边用一行小字说明；
 * - 已安装的主题：悬停小样时盖一层遮罩，浮出两个圆形图标按钮「应用」「设置」（没有选项的主题只有「应用」）；
 *   「设置」从按钮下方弹出这套主题的选项（几选一用分段控件，开关用开关），改了立刻存下，正在用的主题立刻生效；
 * - 选项固定了外观时，「外观」一行变灰并写明原因；背景选了「我的图片」时设置里多一行选图，去掉图片先做后撤销。
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Presence } from "../../components/Presence";
import { Icon } from "../../components/Icons";
import { Segmented } from "../../components/Segmented";
import { notify } from "../../editor/notice";
import { getBackend } from "../../lib/backend";
import { ACCENTS, type AccentName, type Settings } from "../../lib/settings";
import { BACKDROP_OPT, modesOf, newerVersion, optionsOf, parseThemeFile, previewLayers, supports, swatchOf, type Layers, type MarketEntry, type Mode, type Swatch, type ThemeOption, type ThemePack } from "../../lib/themes";
import { THEMES, THEME_ICONS } from "../profile/UserBar";
import { fetchTheme, loadMarket, THEME_DOCS, type MarketResult } from "./market";
import { findTheme, installTheme, isBuiltin, removeTheme, restoreTheme, useThemes } from "./store";
import { NATIVE_GLASS, setCustomBackdrop, shrinkImage, useCustomBackdrop } from "./backdrop";
import { choosePatch, lockText, lookOf, modeOf, useSystemDark } from "./useTheme";
import { Toggle } from "../../components/Toggle";
import { useGlassEffects } from "../glass/kit";
import { GlassRange } from "../glass/controls";

type RowT = (p: { label: string; hint?: string; children: React.ReactNode }) => React.JSX.Element;
interface Props { s: Settings; onChange: (p: Partial<Settings>) => void; Row: RowT }

const MODE_NAME: Record<Mode, string> = { light: "浅色", dark: "深色" };

/** 主题市场的目录只在这次打开应用时取一次；点「刷新」再取 */
let marketCache: Promise<MarketResult> | null = null;

export function ThemePane({ s, onChange, Row }: Props) {
  const themes = useThemes();
  const sysDark = useSystemDark();
  const mode = modeOf(s.theme, sysDark);
  const cur = themes.find((t) => t.id === s.themeId) ?? themes[0];
  const look = lookOf(cur, s, sysDark);
  /** 正在看哪套主题的设置，和弹出它的那个按钮 */
  const [setting, setSetting] = useState<{ id: string; btn: HTMLElement } | null>(null);
  const setPack = setting ? themes.find((t) => t.id === setting.id) : undefined;
  const closeSetting = useCallback(() => setSetting(null), []);
  const own = cur.accent && typeof cur.accent !== "string" ? cur.accent : null;
  const fallbackAccent = (m: Mode) => (s.accent === "theme" ? ACCENTS.indigo : ACCENTS[s.accent])[m][0];

  const choose = (p: ThemePack) => onChange(choosePatch(p, s, mode));

  const remove = (p: ThemePack) => {
    const before = { themeId: s.themeId, accent: s.accent, theme: s.theme };
    const r = removeTheme(p.id);
    if (!r) return;
    if (s.themeId === p.id) onChange({ themeId: "default", ...(s.accent === "theme" ? { accent: "indigo" as const } : {}) });
    notify(`已卸载「${p.name}」`, "success", { label: "撤销", run: () => { restoreTheme(r); onChange(before); } });
  };

  /* ---- 导入主题文件（.json / .css） ---- */
  const fileInput = useRef<HTMLInputElement>(null);
  const importText = (text: string, name: string) => {
    const p = parseThemeFile(text, name);
    if (typeof p === "string") { notify(p, "error"); return; }
    if (isBuiltin(p.id)) { notify(`「${p.name}」和随应用附带的主题重名了，改一下主题文件里的 id 再导入`, "warn"); return; }
    const prev = findTheme(p.id);
    const before = { themeId: s.themeId, accent: s.accent, theme: s.theme };
    installTheme(p);
    choose(p);
    notify(prev ? `已更新并换上「${p.name}」` : `已导入并换上「${p.name}」`, "success", {
      label: "撤销",
      run: () => { if (prev) installTheme(prev); else removeTheme(p.id); onChange(before); },
    });
  };
  const importFile = async () => {
    const be = await getBackend();
    if (be.isDemo) { fileInput.current?.click(); return; }
    const path = await be.pickFile("导入主题", ["json", "css"]);
    if (!path) return;
    try { importText(await be.readText(path), path); } catch (e) { notify(String(e).replace(/^Error:\s*/, ""), "error"); }
  };

  /* ---- 主题市场 ---- */
  const [market, setMarket] = useState<MarketResult | null>(null);
  const [mErr, setMErr] = useState("");
  const [busy, setBusy] = useState<string>("");
  const refresh = (force = false) => {
    if (force || !marketCache) marketCache = loadMarket();
    setMErr("");
    const p = marketCache;
    p.then((r) => { if (p === marketCache) setMarket(r); }, (e) => { marketCache = null; setMErr(String(e?.message || e)); });
  };
  useEffect(() => { refresh(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const install = async (e: MarketEntry) => {
    if (!market || busy) return;
    setBusy(e.id);
    try {
      const p = await fetchTheme(market.base, e.file);
      const how = installTheme(p);
      if (how === "builtin") throw new Error("和随应用附带的主题重名了");
      notify(how === "updated" ? `已更新「${p.name}」` : `已安装「${p.name}」`, "success", s.themeId === p.id ? undefined : { label: "换上", run: () => choose(findTheme(p.id) ?? p) });
    } catch (err) {
      notify(`没能下载「${e.name}」：${String((err as Error)?.message || err)}`, "error");
    } finally { setBusy(""); }
  };

  const modeHint = lockText(look);

  return <>
    <Row label="外观" hint={modeHint}><Segmented label="外观" value={s.theme} options={THEMES} icons={THEME_ICONS} disabled={!!look.lock} onChange={(v) => onChange({ theme: v })} /></Row>
    <Row label="主题色" hint="按钮、选中和光标的颜色">
      <div className="swatches" role="radiogroup" aria-label="主题色">
        {own && <button role="radio" aria-checked={s.accent === "theme"} aria-label="主题自带" title={`主题自带（${cur.name}）`} className={"sw" + (s.accent === "theme" ? " on" : "")}
          style={{ "--c": own.light[0], "--cd": own.dark[0] } as React.CSSProperties} onClick={() => onChange({ accent: "theme" })}><Icon name="check" size={12} /></button>}
        {own && <i className="swsep" aria-hidden="true" />}
        {(Object.keys(ACCENTS) as AccentName[]).map((k) => (
          <button key={k} role="radio" aria-checked={s.accent === k} aria-label={ACCENTS[k].name} title={ACCENTS[k].name} className={"sw" + (s.accent === k ? " on" : "")}
            style={{ "--c": ACCENTS[k].light[0], "--cd": ACCENTS[k].dark[0] } as React.CSSProperties} onClick={() => onChange({ accent: k })}>
            <Icon name="check" size={12} />
          </button>
        ))}
        <span className="swname">{s.accent === "theme" ? "主题自带" : ACCENTS[s.accent].name}</span>
      </div>
    </Row>

    <div className="thsec">
      <h5 className="psec">已安装</h5>
      <button className="btn sm" onClick={importFile}><Icon name="fileImport" size={14} /><span className="lbl">导入主题…</span></button>
      <input ref={fileInput} type="file" accept=".json,.css" hidden onChange={(e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (f) f.text().then((t) => importText(t, f.name), () => notify("这个文件读不出来", "error"));
      }} />
    </div>
    <div className="thgrid">
      {themes.map((t) => {
        const on = t.id === cur.id;
        const want = on ? look.mode : mode;
        const m = supports(t, want) ? want : modesOf(t)[0];
        const open = setting?.id === t.id;
        return <div key={t.id} className={"thc" + (on ? " on" : "") + (open ? " open" : "")}>
          <div className="thface">
            <Preview sw={swatchOf(t, m, fallbackAccent(m))} lay={previewLayers(t, m)} on={on}>
            <div className="thmask">
              <button className={"thbtn" + (on ? " cur" : "")} aria-pressed={on} aria-label={on ? `「${t.name}」正在使用` : `应用「${t.name}」`} title={on ? "正在使用" : "应用"}
                onClick={() => { if (!on) choose(t); }}><Icon name="check" size={18} /></button>
              {optionsOf(t, NATIVE_GLASS).length > 0 && <button className="thbtn" aria-haspopup="dialog" aria-expanded={open} aria-label={`「${t.name}」的主题设置`} title="主题设置"
                onClick={(e) => { const btn = e.currentTarget; setSetting(open ? null : { id: t.id, btn }); }}><Icon name="adjust" size={18} /></button>}
            </div>
            </Preview>
            {!isBuiltin(t.id) && <button className="ib thdel" aria-label={`卸载「${t.name}」`} title="卸载" onClick={() => remove(t)}><Icon name="trash" size={14} /></button>}
          </div>
          <ThemeMeta name={t.name} modes={modesOf(t)} sub={t.description || (t.author ? `作者：${t.author}` : "")} />
        </div>;
      })}
    </div>
    {createPortal(<Presence>{setPack && setting && <ThemeSettings key={setPack.id} pack={setPack} anchor={setting.btn} s={s} sysDark={sysDark} current={setPack.id === cur.id} Row={Row}
      onChange={onChange} onApply={() => choose(setPack)} onClose={closeSetting} />}</Presence>, document.body)}

    <div className="thsec">
      <h5 className="psec">主题市场</h5>
      {market?.offline && <small className="thnote">连不上主题市场，下面是随应用附带的目录</small>}
      <button className="ib" aria-label="刷新主题市场" title="刷新" onClick={() => refresh(true)}><Icon name="refresh" size={15} /></button>
    </div>
    {mErr ? <p className="thempty">主题市场暂时打不开（{mErr}）。<button className="lnk" onClick={() => refresh(true)}>重试</button></p>
      : !market ? <div className="thgrid" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="thc ghost"><span className="thv" /><span className="thmeta"><i /><i /></span></div>)}</div>
      : <div className="thgrid">
        {market.index.themes.map((e) => {
          const have = themes.find((t) => t.id === e.id);
          const m: Mode = e.modes.includes(mode) ? mode : e.modes[0];
          const sw = e.swatch[m];
          const update = have && !isBuiltin(e.id) && newerVersion(e.version, have.version);
          return <div key={e.id} className="thc market">
            <div className="thpick static">
              {sw && <Preview sw={sw} />}
              <ThemeMeta name={e.name} modes={e.modes} sub={e.description || ""} by={[e.author, e.version && `v${e.version}`].filter(Boolean).join(" · ")} />
            </div>
            <div className="thact">
              {have && !update
                ? (have.id === cur.id ? <span className="tag">正在使用</span> : <button className="btn sm" onClick={() => choose(have)}><span className="lbl">换上</span></button>)
                : <button className={"btn sm" + (busy === e.id ? " loading" : "")} disabled={!!busy} onClick={() => install(e)}><span className="lbl">{update ? "更新" : "安装"}</span></button>}
            </div>
          </div>;
        })}
      </div>}
    <p className="thfoot">主题只改变 HolyMark 界面的颜色、材质和字体，功能和布局不变，也不影响导出的文档。<button className="lnk" onClick={() => getBackend().then((b) => b.openUrl(THEME_DOCS))}>怎样制作自己的主题</button></p>
  </>;
}

function ThemeMeta({ name, modes, sub, by }: { name: string; modes: Mode[]; sub: string; by?: string }) {
  return <span className="thmeta">
    <span className="thn"><b>{name}</b>{modes.length === 1 && <span className="tag">仅{MODE_NAME[modes[0]]}</span>}</span>
    {sub && <small>{sub}</small>}
    {by && <small className="by">{by}</small>}
  </span>;
}

/**
 * 一套主题的设置：从「设置」按钮下方长出来（放不下就朝上），连同退场的 Presence 挂在 body 上用 fixed 定位，不被设置窗口的滚动区裁掉。
 * 点外面、按 Esc 收起；滚动设置页时跟着按钮走，按钮滚出可见区域才收起（滚动事件要到下一帧才派发，
 * 不能一滚就关，否则刚滚完马上点「设置」，浮层一打开就被那次滚动关掉）。改动立刻存下，不是正在用的主题底部给一个「应用」。
 */
function ThemeSettings({ pack, anchor, s, sysDark, current, Row, onChange, onApply, onClose }: {
  pack: ThemePack; anchor: HTMLElement; s: Settings; sysDark: boolean; current: boolean; Row: RowT;
  onChange: (p: Partial<Settings>) => void; onApply: () => void; onClose: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; up: boolean; ox: number } | null>(null);
  const opts = optionsOf(pack, NATIVE_GLASS);
  const look = lookOf(pack, s, sysDark);
  const setOpt = (id: string, v: string) => onChange({ themeOpts: { ...s.themeOpts, [pack.id]: { ...s.themeOpts[pack.id], [id]: v } } });

  const placeRef = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    const place = placeRef.current = () => {
      const el = box.current;
      if (!el) return;
      const r = anchor.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
      const cx = r.left + r.width / 2;
      const left = Math.round(Math.max(8, Math.min(cx - w / 2, innerWidth - w - 8)));
      // 下方放得下就朝下；不然上方放得下就朝上；两边都放不下，朝空间大的一边，再夹在窗口里
      const below = innerHeight - 8 - (r.bottom + 8), above = r.top - 8 - 8;
      const up = h > below && (h <= above || above > below);
      const top = up ? r.top - 8 - h : r.bottom + 8;
      setPos({ left, top: Math.round(Math.max(8, Math.min(top, innerHeight - 8 - h))), up, ox: Math.round(cx - left) });
    };
    place();
    const ro = new ResizeObserver(place);
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, [anchor]);

  useEffect(() => {
    const down = (e: MouseEvent) => { const t = e.target as Node; if (!box.current?.contains(t) && !anchor.contains(t) && !(t as Element).closest?.(".select-pop, .menu")) onClose(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector(".select-pop, .menu")) { e.stopPropagation(); onClose(); } };
    const scroll = (e: Event) => {
      if (box.current?.contains(e.target as Node)) return;
      const view = e.target instanceof Element ? e.target.getBoundingClientRect() : { top: 0, bottom: innerHeight };
      const r = anchor.getBoundingClientRect();
      if (r.bottom < view.top || r.top > view.bottom) onClose(); else placeRef.current();
    };
    addEventListener("mousedown", down, true);
    addEventListener("keydown", key, true);
    addEventListener("scroll", scroll, true);
    addEventListener("resize", onClose);
    return () => { removeEventListener("mousedown", down, true); removeEventListener("keydown", key, true); removeEventListener("scroll", scroll, true); removeEventListener("resize", onClose); };
  }, [anchor, onClose]);

  return (
    <div ref={box} className={"pop thset" + (pos?.up ? " up" : "")} role="dialog" aria-label={`「${pack.name}」的主题设置`}
      style={{ left: pos?.left ?? -9999, top: pos?.top ?? 0, visibility: pos ? "visible" : "hidden", transformOrigin: `${pos?.ox ?? 0}px ${pos?.up ? "100%" : "0"}` }}>
      <div className="thset-h">主题设置</div>
      {opts.map((o) => <Row key={o.id} label={o.label} hint={o.hint}>
        {o.type === "toggle"
          ? <Toggle on={look.opts[o.id] === "on"} label={o.label} onChange={(v) => setOpt(o.id, v ? "on" : "off")} />
          : o.type === "range" ? <RangeField o={o} value={look.opts[o.id]} onChange={(v) => setOpt(o.id, v)} />
          : <Segmented label={o.label} value={look.opts[o.id]} options={o.choices ?? []} full onChange={(v) => setOpt(o.id, v)} />}
      </Row>)}
      {look.opts[BACKDROP_OPT] === "custom" && <MyImage Row={Row} />}
      {!current && <div className="thset-f"><button className="btn sm acc" onClick={() => { onApply(); onClose(); }}><Icon name="check" size={14} /><span className="lbl">应用</span></button></div>}
    </div>
  );
}

/** 滑块：拖动时实时生效；右边显示当前值。已走过的一段用主题色（--p 是百分比） */
function RangeField({ o, value, onChange }: { o: ThemeOption; value: string; onChange: (v: string) => void }) {
  const min = o.min ?? 0, max = o.max ?? 100, v = parseFloat(value);
  const glass = useGlassEffects();
  if (glass) return <div className="hm-range"><GlassRange value={v} min={min} max={max} step={o.step ?? 1} label={o.label} onChange={(n) => onChange(String(n))} /><span className="num">{v}{o.unit ?? ""}</span></div>;
  return <div className="hm-range">
    <input type="range" min={min} max={max} step={o.step ?? 1} value={v} aria-label={o.label} aria-valuetext={`${v}${o.unit ?? ""}`}
      style={{ "--p": `${((v - min) / (max - min)) * 100}%` } as React.CSSProperties} onChange={(e) => onChange(e.target.value)} />
    <span className="num">{v}{o.unit ?? ""}</span>
  </div>;
}

/** 背景选了「我的图片」时的一行：选图、换图、去掉（去掉可以撤销） */
function MyImage({ Row }: { Row: RowT }) {
  const mine = useCustomBackdrop();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const pick = async (f: File) => {
    setBusy(true);
    try { setCustomBackdrop(await shrinkImage(f)); } catch (e) { notify(String((e as Error)?.message || e).replace(/^Error:\s*/, "") || "这张图片打不开", "error"); } finally { setBusy(false); }
  };
  const drop = () => {
    const before = mine;
    setCustomBackdrop(null);
    notify("已去掉背景图片", "success", { label: "撤销", run: () => setCustomBackdrop(before) });
  };
  return <Row label="我的图片" hint={mine ? "图片只存在这台电脑上，不会写进主题" : "还没选图片，先用主题壁纸垫着"}>
    <div className="thimg">
      {mine && <span className="thimg-v" style={{ backgroundImage: `url("${mine}")` }} aria-hidden="true" />}
      <button className={"btn sm" + (busy ? " loading" : "")} disabled={busy} onClick={() => input.current?.click()}><Icon name="photo" size={14} /><span className="lbl">{mine ? "更换…" : "选择图片…"}</span></button>
      {mine && <button className="ib danger" aria-label="去掉背景图片" title="去掉" onClick={drop}><Icon name="trash" size={15} /></button>}
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) pick(f); }} />
    </div>
  </Row>;
}

/** 主题的界面小样：左边侧栏、右边一段标题和正文，右下角一个主题色按钮。带材质的主题把桌面、侧栏、正文区的纹理也画上 */
function Preview({ sw, lay, on, children }: { sw: Swatch; lay?: Layers | null; on?: boolean; children?: React.ReactNode }) {
  const v = { "--b": sw.bg, "--s": sw.surface, "--l": sw.line, "--f": sw.fg, "--f2": sw.fg2, "--f3": sw.fg3, "--h": sw.h, "--a": sw.accent,
    ...(lay ? { "--dk": lay.desk, "--pn": lay.pane, "--mn": lay.main } : {}) } as React.CSSProperties;
  // 悬停遮罩（children）放在小样里面，和小样共用同一个圆角裁切，边缘不会漏出底下的浅色
  return <span className={"thv" + (lay ? " tex" : "") + (lay?.sheet ? " sheet" : "")} style={v}>
    <span className="v-side" aria-hidden="true"><i /><i className="a" /><i /><i /></span>
    <span className="v-main" aria-hidden="true"><i className="v-h" /><i className="v-t" /><i className="v-t" /><i className="v-t s" /><i className="v-btn" /></span>
    {on && <span className="v-on" aria-hidden="true"><Icon name="check" size={12} /></span>}
    {children}
  </span>;
}
