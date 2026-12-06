import { requireUser, canWrite } from "@/lib/session";
import { connectDb } from "@/lib/db";
import { Notification } from "@/models";
import { syncDueNotificationsThrottled } from "@/lib/services";
import { APP_NAME } from "@/lib/constants";
import { AppShell } from "@/components/AppShell";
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
    { href: "/cycles/service", label: "Cycles", match: "/cycles" },
    { href: "/activities", label: "Activities" },
    { href: "/discharges", label: "Discharges" },
    { href: "/reports", label: "Reports" },
    { href: "/teams", label: "Teams" },
    { href: "/notifications", label: "Notifications", badge: unread },
  ];
  if (canWrite(user.role)) items.push({ href: "/settings", label: "Settings" });
  if (user.role === "superadmin") items.push({ href: "/users", label: "Users" });

  return (
    <AppShell
      brand={APP_NAME}
      badge={unread}
      nav={<Nav items={items} />}
      footer={
        <>
          <ThemeToggle className="mb-3" />
          <div className="truncate font-medium text-foreground">{user.name}</div>
          <div className="mb-1 capitalize">{user.role}</div>
          <SignOutButton />
        </>
      }
    >
      {children}
    </AppShell>
  );
}
