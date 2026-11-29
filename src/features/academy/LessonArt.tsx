/**
 * 课程题图：学院首页的课程卡片、课程页顶部共用同一张（设计稿 LessonArt）。
 * 画在 300×168 的画布上，按容器大小等比缩放；底色是所在章节主题色的浅底。
 */
import { useLayoutEffect, useRef, useState } from "react";
import { HERO_ART, LESSON_ART } from "./art";
import { chapterOf } from "./content";

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const f = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    f();
    const ro = new ResizeObserver(f);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

export function LessonArt({ n, className = "" }: { n: number; className?: string }) {
  const [ref, { w, h }] = useSize<HTMLDivElement>();
  const scale = w && h ? Math.min(w / 300, h / 168) * 0.9 : 0;
  const color = chapterOf(n).color;
  return (
    <div ref={ref} className={"ac-art " + className} style={{ "--ch": color } as React.CSSProperties} aria-hidden="true">
      {scale > 0 && <div className="ac-art-in" style={{ scale: String(scale) }} dangerouslySetInnerHTML={{ __html: LESSON_ART[n] ?? "" }} />}
    </div>
  );
}

/** 学院首页的题图：深靛蓝底，叠放主题色色块和界面小样，标题压在左下角 */
export function AcademyHero({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="ac-hero">
      <div className="ac-hero-art" aria-hidden="true" dangerouslySetInnerHTML={{ __html: HERO_ART }} />
      <div className="ac-hero-t">
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
    </div>
  );
}
