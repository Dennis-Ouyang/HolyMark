import React from "react";
import ReactDOM from "react-dom/client";
import "katex/dist/katex.min.css";
import "./styles/app.css";
import "./styles/features.css";
import "./styles/academy.css";
import "./features/glass/glass.css";
import App from "./App";
import { isWindows } from "./lib/platform";
import { loadSettings } from "./lib/settings";
import { findTheme } from "./features/themes/store";
import { BUILTIN } from "./features/themes/builtin";
import { lookOf, paintTheme } from "./features/themes/useTheme";

// Windows 专属的样式（细滚动条等）挂在 <html class="win"> 上
if (isWindows) document.documentElement.classList.add("win");

// 主题在 React 渲染之前先画上，启动时不会先闪一下默认配色
{
  const s = loadSettings();
  paintTheme(lookOf(findTheme(s.themeId) ?? BUILTIN[0], s, matchMedia("(prefers-color-scheme: dark)").matches), s.theme, s.accent);
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
