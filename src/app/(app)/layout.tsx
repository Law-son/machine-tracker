import { requireUser, canWrite } from "@/lib/session";
import { connectDb } from "@/lib/db";
import { Notification } from "@/models";
import { syncDueNotificationsThrottled } from "@/lib/services";
import { APP_NAME } from "@/lib/constants";
import { Nav, type NavItem } from "@/components/Nav";
import { SignOutButton } from "@/components/SignOutButton";
import { ThemeToggle } from "@/components/ThemeToggle";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  await connectDb();
  await syncDueNotificationsThrottled();
  const unread = await Notification.countDocuments({ readBy: { $ne: user.id } });

  const items: NavItem[] = [
    { href: "/", label: "Dashboard" },
    { href: "/machines", label: "Machines" },
    { href: "/cycles/service", label: "Cycles" },
    { href: "/activities", label: "Activities" },
    { href: "/discharges", label: "Discharges" },
    { href: "/reports", label: "Reports" },
    { href: "/teams", label: "Teams" },
    { href: "/notifications", label: "Notifications", badge: unread },
  ];
  if (canWrite(user.role)) items.push({ href: "/settings", label: "Settings" });
  if (user.role === "superadmin") items.push({ href: "/users", label: "Users" });

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="border-b border-border bg-surface p-4 md:sticky md:top-0 md:h-screen md:w-60 md:shrink-0 md:border-b-0 md:border-r">
        <div className="mb-4 text-base font-semibold text-brand">{APP_NAME}</div>
        <Nav items={items} />
        <div className="mt-6 border-t border-border pt-3 text-xs text-muted md:absolute md:bottom-4 md:left-4 md:right-4 md:mt-0">
          <ThemeToggle className="mb-3" />
          <div className="truncate font-medium text-foreground">{user.name}</div>
          <div className="mb-1 capitalize">{user.role}</div>
          <SignOutButton />
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}
