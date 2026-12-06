"use client";
import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import clsx from "clsx";
import { ScrollToTop } from "./ScrollToTop";

/**
 * Responsive app frame.
 * - lg and up (>= 1024px): fixed sidebar beside the content.
 * - below lg (phones, tablets): a top bar with a menu button; the sidebar becomes a slide-out drawer.
 */
export function AppShell({
  brand,
  nav,
  footer,
  badge = 0,
  children,
}: {
  brand: ReactNode;
  nav: ReactNode;
  footer: ReactNode;
  badge?: number;
  children: ReactNode;
}) {
  const pathname = usePathname();
  // The drawer is "open for" the page it was opened on, so navigating closes it without an effect.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  const close = () => setOpenAt(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenAt(null);
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden"; // don't scroll the page behind the drawer
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <div className="min-h-screen lg:flex">
      {/* Top bar: phones and tablets only */}
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-surface px-4 lg:hidden">
        <button
          type="button"
          aria-label="Open menu"
          aria-expanded={open}
          aria-controls="app-sidebar"
          onClick={() => setOpenAt(pathname)}
          className="relative -ml-2 inline-flex h-10 w-10 items-center justify-center rounded-lg text-foreground hover:bg-background"
        >
          <Menu className="h-5 w-5" aria-hidden />
          {badge > 0 && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-bad ring-2 ring-surface" aria-label={`${badge} unread notifications`} />}
        </button>
        <div className="text-base font-semibold text-brand">{brand}</div>
      </header>

      {/* Backdrop behind the drawer */}
      {open && <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={close} aria-hidden />}

      <aside
        id="app-sidebar"
        // Click on any link inside closes the drawer (also when it points at the current page)
        onClick={(e) => (e.target as HTMLElement).closest("a") && close()}
        className={clsx(
          "fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-border bg-surface p-4 transition-[transform,visibility] duration-200",
          "lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:w-60 lg:max-w-none lg:shrink-0 lg:translate-x-0 lg:visible",
          open ? "translate-x-0 visible" : "-translate-x-full invisible",
        )}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="text-base font-semibold text-brand">{brand}</div>
          <button
            type="button"
            aria-label="Close menu"
            onClick={close}
            className="-mr-2 inline-flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-background hover:text-foreground lg:hidden"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{nav}</div>
        <div className="mt-4 border-t border-border pt-3 text-xs text-muted">{footer}</div>
      </aside>

      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      <ScrollToTop />
    </div>
  );
}
