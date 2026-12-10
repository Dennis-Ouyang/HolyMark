/**
 * 液态玻璃套件下标签栏（功能区、右栏）的选中块：一枚平的小胶囊，垫在选中的标签下面，换标签时用 --spring 滑过去。
 * 浅色下比底色深一点，深色下亮一点（颜色见 glass.css 的 --lg-tab）。
 *
 * 不用组件库的 GlassLens：它把选中高亮的底色当成透镜自己的颜色，而且丢掉透明度——
 * 半透明的浅灰会落成一块纯黑，白色又会变成一颗带厚投影的白玻璃，都不是「选中」该有的样子。
 *
 * 用法：标签栏的根上加 {...lensHost(on)}，第一个子元素放 <TabLens value={选中的值} />；
 * 选中的标签要带 role="tab" 和 aria-selected="true"。
 */
import { useLayoutEffect, useRef } from "react";
import { useGlass } from "./kit";

export function TabLens({ value }: { value: string }) {
  const glass = useGlass();
  const ref = useRef<HTMLSpanElement>(null);
  const placed = useRef(false);
  useLayoutEffect(() => {
    const pill = ref.current, host = pill?.parentElement;
    if (!pill || !host) { placed.current = false; return; }
    const place = () => {
      const t = host.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
      if (!t || !t.offsetWidth) { pill.style.opacity = "0"; return; }
      pill.style.opacity = "";
      pill.style.transform = `translate(${t.offsetLeft}px, ${t.offsetTop}px)`;
      pill.style.width = `${t.offsetWidth}px`;
      pill.style.height = `${t.offsetHeight}px`;
    };
    // 第一次直接落位，不从左上角滑进来
    if (!placed.current) { pill.style.transition = "none"; place(); void pill.offsetWidth; pill.style.transition = ""; placed.current = true; }
    else place();
    // 标签宽度会变（批注数、字体载入、窄窗口），跟着重新量
    const ro = new ResizeObserver(place);
    ro.observe(host);
    for (const c of host.children) ro.observe(c);
    return () => ro.disconnect();
  }, [value, glass]);
  return glass ? <span ref={ref} className="lg-pill" aria-hidden="true" /> : null;
}

export const lensHost = (on: boolean) => (on ? { "data-lens": "", "data-glass-own": "" } : {});
