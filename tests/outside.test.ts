// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { clickedOutside } from "../src/lib/outside";

describe("点外面关闭", () => {
  document.body.innerHTML = `
    <div class="menu"><button id="item">新建</button></div>
    <div class="hm-float hm-ftip one"><span id="txt">说明</span><button class="lnk" id="lesson">查看教程</button><button class="ib x" id="x">×</button></div>
    <main id="main">正文</main>`;
  const menu = document.querySelector(".menu")!;
  const $ = (id: string) => document.getElementById(id);

  it("点浮层里面不算外面，点正文算外面", () => {
    expect(clickedOutside(menu, $("item"))).toBe(false);
    expect(clickedOutside(menu, $("main"))).toBe(true);
  });
  it("点旁边的首次使用提示、关闭提示不算外面", () => {
    expect(clickedOutside(menu, $("txt"))).toBe(false);
    expect(clickedOutside(menu, $("x"))).toBe(false);
    expect(clickedOutside(null, $("x"))).toBe(false);
  });
  it("「查看教程」要打开学院，仍算外面", () => {
    expect(clickedOutside(menu, $("lesson"))).toBe(true);
  });
});
