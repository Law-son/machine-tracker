"use client";
import { useLayoutEffect, useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import clsx from "clsx";

type Theme = "light" | "dark";

const EVENT = "themechange";

// The theme lives on <html data-theme> (set before paint by ThemeScript). Treat it as an
// external store so React state never has to be synced from an effect.
function subscribe(callback: () => void) {
  window.addEventListener(EVENT, callback);
  return () => window.removeEventListener(EVENT, callback);
}
const getSnapshot = (): Theme =>
  document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
const getServerSnapshot = (): Theme => "light";

function applyTheme(next: Theme) {
  document.documentElement.setAttribute("data-theme", next);
  window.dispatchEvent(new Event(EVENT));
}

/** Light/dark switch. The saved choice is applied before paint by ThemeScript. */
export function ThemeToggle({ className }: { className?: string }) {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  // In dev, React Strict Mode remounts the root and resets <html> attributes to what the JSX
  // declares (data-theme="light"), clearing the one the head script set. Re-apply the saved
  // choice before paint. No-op in production.
  useLayoutEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem("theme");
    } catch {
      /* storage unavailable: stay on the default */
    }
    if ((saved === "dark" || saved === "light") && saved !== getSnapshot()) applyTheme(saved);
  }, []);

  function choose(next: Theme) {
    applyTheme(next);
    try {
      localStorage.setItem("theme", next);
    } catch {
      /* private mode: the choice just won't persist */
    }
  }

  const options: { value: Theme; label: string; Icon: typeof Sun }[] = [
    { value: "light", label: "Light", Icon: Sun },
    { value: "dark", label: "Dark", Icon: Moon },
  ];

  return (
    <div
      role="radiogroup"
      aria-label="Colour theme"
      className={clsx("inline-flex rounded-lg border border-border bg-background p-0.5", className)}
    >
      {options.map(({ value, label, Icon }) => {
        const active = theme === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => choose(value)}
            className={clsx(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
              active ? "bg-surface text-foreground shadow-sm" : "text-muted hover:text-foreground",
            )}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden />
            {label}
          </button>
        );
      })}
    </div>
  );
}
