"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";

export type NavItem = { href: string; label: string; badge?: number };

export function Nav({ items }: { items: NavItem[] }) {
  const path = usePathname();
  return (
    <nav className="flex flex-col gap-0.5">
      {items.map((i) => {
        const active = i.href === "/" ? path === "/" : path.startsWith(i.href);
        return (
          <Link
            key={i.href}
            href={i.href}
            className={clsx(
              "flex items-center justify-between rounded-lg px-3 py-2 text-sm",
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
