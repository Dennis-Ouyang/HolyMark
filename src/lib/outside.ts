/**
 * 「点外面关闭」的统一判断。首次使用提示（`.hm-ftip`）贴在它讲解的浮层旁边，
 * 点提示本身、「知道了」「关闭提示」不算点外面，否则关提示会连讲解的浮层一起关掉；
 * 「查看教程」（`.lnk`）要打开学院，仍算点外面，浮层照常收起。
 */
export function clickedOutside(box: Element | null | undefined, target: EventTarget | null): boolean {
  const t = target instanceof Element ? target : null;
  if (t && box?.contains(t)) return false;
  return !t?.closest(".hm-ftip") || !!t.closest(".hm-ftip .lnk");
}
