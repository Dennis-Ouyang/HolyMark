/**
 * 浏览器预览里的演示写作记录：内置演示文件夹没有真实的写作历史，案头会是一片空白，
 * 所以按固定的随机种子编一份近半年的记录，叠在真实记录下面（真实记录有的那天以真实为准，今天两者相加）。
 * 桌面版不会用到。
 */
import { DEMO_ROOT } from "../../lib/demo";
import { dayKey, type DayEntry, type WritingLog } from "../../lib/writingLog";

function rng(seed: number) {
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
}

const F = (n: string) => `${DEMO_ROOT}/${n}`;
const PHASES: [number, string[]][] = [
  // 从多少天前开始，主要在写哪几篇
  [190, ["正文/01 绪论.md", "README.md"]],
  [140, ["正文/02 文献综述.md", "正文/01 绪论.md"]],
  [70, ["正文/03 研究设计.md", "正文/02 文献综述.md"]],
  [22, ["正文/03 研究设计.md", "资料/导师意见-1118.md", "正文/04 结果与讨论.md"]],
];
/** 一天里什么时候写：上午、午后、夜里三段，夜里最多 */
const HOUR_W = [0, 0, 0, 0, 0, 0, 0, .2, .6, 1.4, 1.6, .9, .2, .3, 1.1, 1.3, .8, .4, .2, .5, 1.2, 2.2, 2.4, .9];

export function demoLog(real: WritingLog, today = new Date()): WritingLog {
  const r = rng(20261209);
  const days: WritingLog["days"] = {};
  const hours: Record<string, number[]> = {};
  for (let back = 190; back >= 0; back--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - back);
    const wd = d.getDay();
    const p = back === 0 ? 1 : wd === 0 || wd === 6 ? .38 : .62;
    if (r() > p) continue;
    const files = PHASES.find(([from], i) => back <= from && (i === PHASES.length - 1 || back > PHASES[i + 1][0]))![1];
    const entry: Record<string, DayEntry> = {};
    const h = new Array(24).fill(0);
    let total = 0;
    for (const f of files) {
      if (r() < .45 && Object.keys(entry).length) continue;
      // 偶尔是删改多于新写的一天
      const net = back === 0 ? 568 : r() < .08 ? -Math.round(80 + r() * 300) : Math.round(60 + Math.pow(r(), 1.7) * 1400);
      entry[F(f)] = [10000, 10000 + net, 11000, 11000 + Math.round(net * 1.12)];
      total += Math.max(0, net);
      if (back === 0) break;
    }
    days[dayKey(d)] = entry;
    const w = HOUR_W.map((x) => x * (.4 + r()));
    const sum = w.reduce((a, b) => a + b, 0);
    w.forEach((x, i) => { h[i] = Math.round((total * x) / sum); });
    hours[dayKey(d)] = h;
  }
  // 真实记录优先；今天两份相加，在预览里打字也看得到变化
  const tk = dayKey(today);
  for (const [k, v] of Object.entries(real.days)) days[k] = k === tk ? { ...days[k], ...addToday(days[k], v) } : v;
  for (const [k, v] of Object.entries(real.hours || {})) hours[k] = k === tk && hours[k] ? hours[k].map((n, i) => n + v[i]) : v;
  return { v: 1, days, hours };
}

function addToday(demo: Record<string, DayEntry> | undefined, real: Record<string, DayEntry>): Record<string, DayEntry> {
  const out: Record<string, DayEntry> = { ...(demo || {}) };
  for (const [f, e] of Object.entries(real)) {
    const d = out[f];
    out[f] = d ? [d[0], d[1] + e[1] - e[0], d[2], d[3] + e[3] - e[2]] : e;
  }
  return out;
}
