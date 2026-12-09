/**
 * 案头（写作看板）用到的纯计算：稿纸排版、落墨周历、落笔时辰、还没收尾的事、书脊尺寸。
 * 不碰界面，方便测试。数据都来自 writingLog（应用自己的存储）和文件夹里的文稿本身。
 */
import { dayKey, netOn, type WritingLog } from "../../lib/writingLog";
import { parseNotes, plainText } from "../../lib/markdown";

/* ---------------- 稿纸 ---------------- */

/** 300 格稿纸：每行 20 格，15 行 */
export const COLS = 20;
export const ROWS = 15;
export const SHEET = COLS * ROWS;

/** 一格：一个字（或两个半角字母、数字）；行首避开的标点挤进上一行末格，记在 tail */
export interface PaperCell { ch: string; tail?: string }

/** 不能放在行首的标点：照稿纸的写法挤进上一行最后一格 */
const NO_LEAD = /^[，。、；：？！）》」』”’…—,.;:?!)]$/;
const HALF = /[A-Za-z0-9.%+\-'’/]/;

/** 一段文字拆成一格一格：中文字和标点各占一格，连着的半角字母数字两个一格，空白不占格 */
function cellsOf(par: string): string[] {
  const out: string[] = [];
  let run = "";
  const flush = () => { for (let i = 0; i < run.length; i += 2) out.push(run.slice(i, i + 2)); run = ""; };
  for (const ch of par) {
    if (/\s/.test(ch)) { flush(); continue; }
    if (HALF.test(ch) && ch.charCodeAt(0) < 128) { run += ch; continue; }
    flush();
    out.push(ch);
  }
  flush();
  return out;
}

/**
 * 照稿纸的规矩排版：每段另起一行、开头空两格；行首遇到句号逗号这类标点，挤进上一行最后一格。
 * 返回一行一行的格子（最后一行可能不满）。
 */
export function paperRows(text: string, cols = COLS): PaperCell[][] {
  const rows: PaperCell[][] = [];
  let row: PaperCell[] = [];
  for (const par of text.split(/\n+/).map((s) => s.trim()).filter(Boolean)) {
    if (row.length) { rows.push(row); row = []; }
    row.push({ ch: "" }, { ch: "" });
    for (const c of cellsOf(par)) {
      if (row.length === cols) {
        if (NO_LEAD.test(c)) { const last = row[cols - 1]; last.tail = (last.tail ?? "") + c; continue; }
        rows.push(row); row = [];
      }
      row.push({ ch: c });
    }
  }
  if (row.length) rows.push(row);
  return rows;
}

/**
 * 今天这张稿纸：写了 n 字，前面写满了几张、这一张写到第几格、该显示哪几行。
 * 稿纸上的字取自今天写得最多的那篇的末尾（大多数时候是接着往下写的），所以取排版后的最后几行。
 */
export function todaySheet(rows: PaperCell[][], n: number) {
  if (n <= 0) return { full: 0, filled: 0, rows: [] as PaperCell[][] };
  const full = Math.floor((n - 1) / SHEET);
  const filled = n - full * SHEET;
  const need = Math.min(ROWS, Math.ceil(filled / COLS));
  return { full, filled, rows: rows.slice(Math.max(0, rows.length - need)) };
}

/** 稿纸上用的文字：Markdown 去掉语法，批注只留原文 */
export function paperText(md: string): string {
  return plainText(md.replace(/\{==([\s\S]+?)==\}\{>>[\s\S]*?<<\}/g, "$1"));
}

/* ---------------- 落墨周历 ---------------- */

export interface InkDay {
  key: string;
  date: Date;
  net: number;
  /** 这天动过的文稿和各自净增（多的在前） */
  files: [string, number][];
  future: boolean;
}

/** 以周一开头的若干周，一周一列；最后一列是今天所在的这一周 */
export function inkWeeks(log: WritingLog, today: Date, weeks: number, withPunct: boolean): InkDay[][] {
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const dow = (t.getDay() + 6) % 7; // 周一 = 0
  const start = new Date(t.getFullYear(), t.getMonth(), t.getDate() - dow - (weeks - 1) * 7);
  const out: InkDay[][] = [];
  for (let w = 0; w < weeks; w++) {
    const col: InkDay[] = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + d);
      const key = dayKey(date);
      const files = Object.entries(log.days[key] || {})
        .map(([f, e]) => [f, withPunct ? e[3] - e[2] : e[1] - e[0]] as [string, number])
        .filter(([, n]) => n !== 0)
        .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
      col.push({ key, date, net: netOn(log, key, withPunct), files, future: date > t });
    }
    out.push(col);
  }
  return out;
}

/** 墨点半径：按字数开平方，面积和字数成正比；max 是这段时间里写得最多的一天 */
export function inkRadius(net: number, max: number, rMin = 2.2, rMax = 8): number {
  if (net <= 0 || max <= 0) return 0;
  return rMin + (rMax - rMin) * Math.sqrt(Math.min(net, max) / max);
}

/* ---------------- 落笔时辰 ---------------- */

export const SHICHEN = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
/** 某个钟点属于哪个时辰：子时是 23–1 点 */
export const shichenOf = (hour: number) => Math.floor(((hour + 1) % 24) / 2);
/** 时辰的钟点范围，如「21–23 点」 */
export const shichenRange = (i: number) => `${(i * 2 + 23) % 24}–${(i * 2 + 1) % 24} 点`;

/** 最近 days 天（含今天）每个时辰新写了多少字 */
export function shichenTotals(log: WritingLog, today: Date, days = 30): number[] {
  const out = new Array(12).fill(0);
  for (let i = 0; i < days; i++) {
    const h = log.hours?.[dayKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - i))];
    if (!h) continue;
    h.forEach((n, hour) => { out[shichenOf(hour)] += n; });
  }
  return out;
}

/* ---------------- 还没收尾的事 ---------------- */

export interface LooseEnd { kind: "note" | "task"; path: string; pos: number; len: number; text: string; quote?: string; who?: string }

/** 一篇文稿里还开着的批注和任务列表里没勾的项 */
export function looseEnds(path: string, md: string): LooseEnd[] {
  const out: LooseEnd[] = parseNotes(md).map((n) => ({ kind: "note", path, pos: n.at, len: n.length, text: n.text.trim(), quote: n.quote, who: n.who }));
  const re = /^[ \t]*(?:[-*+]|\d+\.) \[ \] +(.+)$/gm;
  let m: RegExpExecArray | null;
  while ((m = re.exec(md))) out.push({ kind: "task", path, pos: m.index + m[0].length - m[1].length, len: m[1].length, text: m[1].trim() });
  return out.sort((a, b) => a.pos - b.pos);
}

/* ---------------- 书架 ---------------- */

/** 字符串散列成 0–1 之间的数：书高、书脊深浅每次都一样，不会刷新一下就变 */
export function hash01(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 1000) / 1000;
}

/** 书脊宽度：按字数开平方，薄的也留得下一行竖排的字 */
export const spineWidth = (words: number) => Math.round(Math.min(64, Math.max(26, 14 + Math.sqrt(Math.max(0, words)) * 0.55)));

/** 书脊上的书名：去掉 .md；开头的编号单独拿出来，竖排时横着放（纵中横） */
export function spineTitle(name: string): { num: string; title: string } {
  const base = name.replace(/\.(md|markdown)$/i, "");
  const m = base.match(/^(\d{1,3})[\s._-]*(.+)$/);
  return m ? { num: m[1], title: m[2] } : { num: "", title: base };
}

/**
 * 书脊上竖排的字：中文一字一格往下排，连着的半角字母数字算一段（侧过来排）。
 * 放不下就截断，最后一格换成竖排省略号。不靠字体的竖排度量，换什么字体都不会叠字。
 */
export function spineGlyphs(title: string, max: number): string[] {
  const out = title.match(/[\x21-\x7e]+|\S/g) ?? [];
  if (out.length <= max) return out;
  return [...out.slice(0, Math.max(0, max - 1)), "︙"];
}

/** 中文日期：12 月 9 日 · 星期三 */
export function cnDate(d: Date): string {
  return `${d.getMonth() + 1} 月 ${d.getDate()} 日 · 星期${"日一二三四五六"[d.getDay()]}`;
}
