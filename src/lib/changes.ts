/**
 * 改动痕迹用的比较：现在的哪些行在基准版本里找不到（新写的、改过的）。
 * 和版本库一样按内容认段落：一段原样挪了位置不算改动；空行、只差行末空格不算。
 * 只查集合，长稿也是线性时间，可以边打字边算。
 */
export function changedSince(base: string, now: string): number[] {
  const seen = new Set<string>();
  for (const l of base.split("\n")) { const t = l.trimEnd(); if (t) seen.add(t); }
  const out: number[] = [];
  now.split("\n").forEach((l, i) => { const t = l.trimEnd(); if (t && !seen.has(t)) out.push(i + 1); });
  return out;
}

/** 连续的行号并成一段：[[3, 5], [9, 9]]，画成一条竖线 */
export function runs(lines: number[]): [number, number][] {
  const out: [number, number][] = [];
  for (const n of lines) {
    const last = out[out.length - 1];
    if (last && n === last[1] + 1) last[1] = n; else out.push([n, n]);
  }
  return out;
}
