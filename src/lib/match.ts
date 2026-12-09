/**
 * ⌘K、选文件浮层这类列表的筛选。
 * 输入按空格拆成几段，中文和英文数字挨着的地方也拆开（「导出pdf」＝「导出 pdf」），
 * 每一段都要在名字、说明或别名里出现，不分大小写、不分先后。
 * 整串能匹配的一定也能匹配，所以只会比原来的「整串包含」多找到，不会少。
 */
const CJK = "\\u3400-\\u9fff\\uf900-\\ufaff";
const SPLIT_A = new RegExp(`([${CJK}])([a-z0-9])`, "gi");
const SPLIT_B = new RegExp(`([a-z0-9])([${CJK}])`, "gi");

export function queryWords(q: string): string[] {
  return q.toLowerCase().replace(SPLIT_A, "$1 $2").replace(SPLIT_B, "$1 $2").split(/\s+/).filter(Boolean);
}

export function matchesQuery(q: string, ...fields: (string | undefined)[]): boolean {
  const words = queryWords(q);
  if (!words.length) return true;
  const hay = fields.filter(Boolean).join(" ").toLowerCase();
  return words.every((w) => hay.includes(w));
}
