"use client";

/**
 * Light and dark for the console. The choice lives in this browser (local-store) and is
 * applied as `html.console-dark`; app.css redefines the console tokens under it, so every
 * screen, menu and sheet follows. The marketing site never sees the class: it is set only
 * while the console is mounted, and an inline script sets it before first paint so a dark
 * reload does not flash white.
 */
import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { flushSync } from "react-dom";
import { useConsoleTheme } from "./local-store";

export function ThemeSync() {
  const [theme] = useConsoleTheme();
  React.useEffect(() => {
    document.documentElement.classList.toggle("console-dark", theme === "dark");
  }, [theme]);
  // Leaving the console (to the marketing site) drops the class.
  React.useEffect(() => () => document.documentElement.classList.remove("console-dark"), []);
  return null;
}

type ViewTransitionDoc = Document & { startViewTransition?: (cb: () => void) => unknown };

export function ThemeToggle({ className }: { className?: string }) {
  const [theme, setTheme] = useConsoleTheme();
  const dark = theme === "dark";
  const flip = () => {
    const next = dark ? "light" : "dark";
    const doc = document as ViewTransitionDoc;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const apply = () => {
      document.documentElement.classList.toggle("console-dark", next === "dark");
      setTheme(next);
    };
    // A soft cross-fade between the two themes where the browser supports it.
    if (doc.startViewTransition && !reduce) doc.startViewTransition(() => flushSync(apply));
    else apply();
  };
  return (
    <button
      type="button"
      onClick={flip}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      aria-pressed={dark}
      className={className}
    >
      {dark ? <Sun className="size-4" aria-hidden /> : <Moon className="size-4" aria-hidden />}
    </button>
  );
}
