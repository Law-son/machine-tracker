import Link from "next/link";
import { connectDb } from "@/lib/db";
import { Notification } from "@/models";
import { requireUser } from "@/lib/session";
import { markAllRead } from "@/app/actions";
import { Badge, btn, Card, Empty, PageHeader } from "@/components/ui";
import { fmtDate } from "@/components/cycle";

const tone = { overdue: "bad", due_soon: "warn", report_missing: "warn", guard_override: "info", discharge: "bad" } as const;
const label = { overdue: "Overdue", due_soon: "Due soon", report_missing: "Report", guard_override: "Override", discharge: "Discharge" } as const;

export default async function NotificationsPage() {
  const user = await requireUser();
  await connectDb();
  const items = await Notification.find().sort({ createdAt: -1 }).limit(100).lean();
  const unread = items.filter((n) => !n.readBy.includes(user.id)).length;
  return (
    <>
      <PageHeader
        title="Notifications"
        subtitle={`${unread} unread`}
        actions={unread > 0 && <form action={markAllRead}><button className={btn.secondary}>Mark all as read</button></form>}
      />
      <Card className="max-w-3xl !p-0">
        {items.length === 0 ? <Empty>You&apos;re all caught up.</Empty> : (
          <ul className="divide-y divide-border">
            {items.map((n) => {
              const isUnread = !n.readBy.includes(user.id);
              const t = n.type as keyof typeof tone;
              return (
                <li key={String(n._id)} className={isUnread ? "bg-brand/5" : ""}>
                  <Link href={n.link || "#"} className="flex items-start gap-3 px-4 py-3 hover:bg-background/60">
                    <Badge tone={tone[t] ?? "neutral"}>{label[t] ?? n.type}</Badge>
                    <div className="min-w-0 flex-1">
                      <div className={`text-sm ${isUnread ? "font-semibold" : ""}`}>{n.title}</div>
                      <div className="text-sm text-muted">{n.body}</div>
                    </div>
                    <div className="shrink-0 text-xs text-muted">{fmtDate(n.createdAt)}</div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
