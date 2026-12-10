/**
 * ⌘K 空着时列出的「最近打开的文稿」和「最近用过的命令」。
 * 只存在这台电脑上（localStorage）；文稿按工作区分开记，命令按标题记。
 */

const DOCS_KEY = "holymark-recent-docs";
const CMDS_KEY = "holymark-recent-cmds";
export const MAX_DOCS = 6;
export const MAX_CMDS = 5;

function read<T>(k: string, def: T): T {
  try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v ?? def; } catch { return def; }
}
function write(k: string, v: unknown) {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 存不了就只在这次打开时有效 */ }
}

/** 把 x 放到最前面，去重，截到 max 条 */
export function bump(list: string[], x: string, max: number): string[] {
  return [x, ...list.filter((y) => y !== x)].slice(0, max);
}

export function recentDocs(root: string): string[] {
  const all = read<Record<string, string[]>>(DOCS_KEY, {});
  return Array.isArray(all[root]) ? all[root] : [];
}
export function noteDoc(root: string, path: string) {
  if (!root || !path) return;
  const all = read<Record<string, string[]>>(DOCS_KEY, {});
  all[root] = bump(Array.isArray(all[root]) ? all[root] : [], path, MAX_DOCS + 1);
  // 只留最近的 20 个工作区
  const keys = Object.keys(all);
  if (keys.length > 20) for (const k of keys.slice(0, keys.length - 20)) if (k !== root) delete all[k];
  write(DOCS_KEY, all);
}

export function recentCmds(): string[] {
  const v = read<string[]>(CMDS_KEY, []);
  return Array.isArray(v) ? v : [];
}
export function noteCmd(title: string) {
  write(CMDS_KEY, bump(recentCmds(), title, MAX_CMDS));
}
