"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";

/** `match` is the path prefix that marks the item active (defaults to href). */
export type NavItem = { href: string; label: string; badge?: number; match?: string };

export function Nav({ items }: { items: NavItem[] }) {
  const path = usePathname();
  return (
    <nav className="flex flex-col gap-0.5">
      {items.map((i) => {
        const prefix = i.match ?? i.href;
        const active = prefix === "/" ? path === "/" : path.startsWith(prefix);
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={active ? "page" : undefined}
            className={clsx(
              "flex items-center justify-between rounded-lg px-3 py-2.5 text-sm lg:py-2",
              active ? "bg-brand/12 font-medium text-brand" : "text-foreground/80 hover:bg-background",
            )}
          >
            {i.label}
            {!!i.badge && <span className="rounded-full bg-bad px-1.5 text-xs font-medium text-white">{i.badge > 99 ? "99+" : i.badge}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
