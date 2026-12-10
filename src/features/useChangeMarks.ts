/**
 * 改动痕迹的基准：这篇文稿最近一次手动存档（⌘S、保存一个版本）的内容；
 * 还没存过档时，用这次打开时的内容。存档以后线条清空，从新的存档点重新算。
 */
import { useEffect } from "react";
import type { EditorView } from "@codemirror/view";
import type { Backend, VersionMeta } from "../lib/backend";
import { setChangeBase } from "../editor/changeMarks";
import { fmtTime } from "../components/SidePanel";
import { normalizeEol } from "../lib/markdown";

export function useChangeMarks({ be, path, enabled, versions, opened, view, openVersion }: {
  be: Backend | null; path: string; enabled: boolean; versions: VersionMeta[];
  /** 这次打开时的内容 */
  opened: () => string;
  view: () => EditorView | null;
  openVersion: (id: string) => void;
}) {
  const saved = versions.filter((v) => v.source === "saved").reduce<VersionMeta | null>((a, v) => (!a || v.at > a.at ? v : a), null);
  const savedId = saved?.id ?? "";
  useEffect(() => {
    const send = (b: Parameters<typeof setChangeBase.of>[0]) => view()?.dispatch({ effects: setChangeBase.of(b) });
    if (!enabled || !path) { send(null); return; }
    let dead = false;
    const fallback = () => { if (!dead) send({ text: opened(), label: "这次打开" }); };
    if (saved && be) {
      const { day, hm } = fmtTime(saved.at);
      be.readVersion(path, saved.id)
        .then((t) => { if (!dead) send({ text: normalizeEol(t), label: `上次存档（${day} ${hm}）`, open: () => openVersion(saved.id) }); })
        .catch(fallback);
    } else fallback();
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, path, savedId, be]);
}
