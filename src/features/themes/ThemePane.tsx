/**
 * 设置 → 主题：外观、主题色，已装的主题（点一下换上），和主题市场（装、更新）。
 * - 换主题直接生效，不弹确认；卸载先做后撤销（提示条带「撤销」）；
 * - 只有深色（或浅色）的主题：换上时外观跟着切过去；之后切到另一种外观时用默认配色，「外观」一行写明；
 * - 主题市场先取 GitHub 上最新的目录，连不上用随应用附带的那份，在标题旁边用一行小字说明。
 */
import { useEffect, useRef, useState } from "react";
import { Icon } from "../../components/Icons";
import { Segmented } from "../../components/Segmented";
import { notify } from "../../editor/notice";
import { getBackend } from "../../lib/backend";
import { ACCENTS, type AccentName, type Settings } from "../../lib/settings";
import { modesOf, newerVersion, parseThemeFile, supports, swatchOf, type MarketEntry, type Mode, type Swatch, type ThemePack } from "../../lib/themes";
import { THEMES, THEME_ICONS } from "../profile/UserBar";
import { fetchTheme, loadMarket, THEME_DOCS, type MarketResult } from "./market";
import { findTheme, installTheme, isBuiltin, removeTheme, restoreTheme, useThemes } from "./store";
import { choosePatch, modeOf, useSystemDark } from "./useTheme";

type RowT = (p: { label: string; hint?: string; children: React.ReactNode }) => JSX.Element;
interface Props { s: Settings; onChange: (p: Partial<Settings>) => void; Row: RowT }

const MODE_NAME: Record<Mode, string> = { light: "浅色", dark: "深色" };

/** 主题市场的目录只在这次打开应用时取一次；点「刷新」再取 */
let marketCache: Promise<MarketResult> | null = null;

export function ThemePane({ s, onChange, Row }: Props) {
  const themes = useThemes();
  const sysDark = useSystemDark();
  const mode = modeOf(s.theme, sysDark);
  const cur = themes.find((t) => t.id === s.themeId) ?? themes[0];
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

  const modeHint = !supports(cur, mode) ? `「${cur.name}」只有${MODE_NAME[modesOf(cur)[0]]}外观，${MODE_NAME[mode]}时用默认配色` : undefined;

  return <>
    <Row label="外观" hint={modeHint}><Segmented label="外观" value={s.theme} options={THEMES} icons={THEME_ICONS} onChange={(v) => onChange({ theme: v })} /></Row>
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
    <div className="thgrid" role="radiogroup" aria-label="主题">
      {themes.map((t) => {
        const on = t.id === cur.id;
        const m = supports(t, mode) ? mode : modesOf(t)[0];
        return <div key={t.id} className={"thc" + (on ? " on" : "")}>
          <button className="thpick" role="radio" aria-checked={on} onClick={() => choose(t)}>
            <Preview sw={swatchOf(t, m, fallbackAccent(m))} on={on} />
            <ThemeMeta name={t.name} modes={modesOf(t)} sub={t.description || (t.author ? `作者：${t.author}` : "")} />
          </button>
          {!isBuiltin(t.id) && <button className="ib thdel" aria-label={`卸载「${t.name}」`} title="卸载" onClick={() => remove(t)}><Icon name="trash" size={14} /></button>}
        </div>;
      })}
    </div>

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
    <p className="thfoot">主题只改变 HolyMark 界面和正文的颜色，不影响导出的文档。<button className="lnk" onClick={() => getBackend().then((b) => b.openUrl(THEME_DOCS))}>怎样制作自己的主题</button></p>
  </>;
}

function ThemeMeta({ name, modes, sub, by }: { name: string; modes: Mode[]; sub: string; by?: string }) {
  return <span className="thmeta">
    <span className="thn"><b>{name}</b>{modes.length === 1 && <span className="tag">仅{MODE_NAME[modes[0]]}</span>}</span>
    {sub && <small>{sub}</small>}
    {by && <small className="by">{by}</small>}
  </span>;
}

/** 主题的界面小样：左边侧栏、右边一段标题和正文，右下角一个主题色按钮 */
function Preview({ sw, on }: { sw: Swatch; on?: boolean }) {
  const v = { "--b": sw.bg, "--s": sw.surface, "--l": sw.line, "--f": sw.fg, "--f2": sw.fg2, "--f3": sw.fg3, "--h": sw.h, "--a": sw.accent } as React.CSSProperties;
  return <span className="thv" style={v} aria-hidden="true">
    <span className="v-side"><i /><i className="a" /><i /><i /></span>
    <span className="v-main"><i className="v-h" /><i className="v-t" /><i className="v-t" /><i className="v-t s" /><i className="v-btn" /></span>
    {on && <span className="v-on"><Icon name="check" size={12} /></span>}
  </span>;
}
