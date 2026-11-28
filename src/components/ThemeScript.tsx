"use client";
import { useRef } from "react";
import { useServerInsertedHTML } from "next/navigation";

// Runs while the browser parses the HTML, before the first paint, so a saved "dark" choice
// never flashes light. Default (no saved choice) stays light.
// Inserted with useServerInsertedHTML rather than a <script> in the layout JSX, because
// React 19 warns in dev about <script> tags rendered inside the component tree
// (see node_modules/next/dist/docs/01-app/02-guides/preventing-flash-before-hydration.md).
const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("theme");if(t==="dark"||t==="light")document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;

export function ThemeScript() {
  const inserted = useRef(false);
  useServerInsertedHTML(() => {
    if (inserted.current) return null;
    inserted.current = true;
    return <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />;
  });
  return null;
}
