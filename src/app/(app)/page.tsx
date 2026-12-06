import Link from "next/link";
import { connectDb } from "@/lib/db";
import { Activity, AuditLog, Discharge, Report } from "@/models";
import { CYCLES, CYCLE_KEYS, DISCHARGE } from "@/lib/constants";
import { getMachineRows } from "@/lib/queries";
import { requireUser } from "@/lib/session";
import { Card, Empty, PageHeader, Table, td, th } from "@/components/ui";
import { DueBadge, fmtDate } from "@/components/cycle";
import { MonthlyChart, StatusChart, TeamChart } from "@/components/DashboardCharts";

function Kpi({ label, value, tone, href, hint }: { label: string; value: string | number; tone?: string; href?: string; hint?: string }) {
  const body = (
    <div className="rounded-xl border border-border bg-surface p-4 hover:border-brand/50">
      <div className="text-xs font-medium uppercase tracking-wide text-muted">{label}</div>
      <div className={`mt-1 text-3xl font-semibold tabular-nums ${tone ?? ""}`}>{value}</div>
      {hint && <div className="mt-0.5 text-xs text-muted">{hint}</div>}
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export default async function Dashboard() {
  await requireUser();
  await connectDb();
  const rows = await getMachineRows({ retired: false });
  const now = Date.now();
  const day = 86_400_000;

  // ---- per-cycle status counts
  const status = CYCLES.map((c) => {
    const r = { cycle: c.label, "On track": 0, "Due soon": 0, Overdue: 0, "In progress": 0 };
    for (const m of rows) {
      const i = m.cycles[c.key];
      if (i.active) r["In progress"]++;
      else if (i.state === "overdue") r.Overdue++;
      else if (i.state === "due_soon") r["Due soon"]++;
      else r["On track"]++;
    }
    return r;
  });
  const total = rows.length;
  const overdueCount = status.reduce((n, s) => n + s.Overdue, 0);
  const dueSoonCount = status.reduce((n, s) => n + s["Due soon"], 0);
  const inProgress = status.reduce((n, s) => n + s["In progress"], 0);
  const compliance = total ? Math.round((1 - status.reduce((n, s) => n + s.Overdue, 0) / (total * CYCLE_KEYS.length)) * 100) : 100;

  // ---- activity history
  const since6m = new Date(now - 183 * day);
  const [completed, pendingReports, guard, reports] = await Promise.all([
    Activity.find({ status: "completed", completedAt: { $gte: since6m } }).select("cycle completedAt team").populate<{ team: { name: string } }>("team", "name").lean(),
    Activity.countDocuments({ reportRequired: true, reportStatus: "pending", status: "completed" }),
    AuditLog.aggregate([{ $match: { action: "guard_warning" } }, { $count: "n" }]),
    Report.find().sort({ createdAt: -1 }).limit(100).populate<{ activity: { completedAt?: Date } }>("activity", "completedAt").lean(),
  ]);
  const since12m = new Date(now - 365 * day);
  const [dischargesYear, lastDischarge] = await Promise.all([
    Discharge.countDocuments({ occurredAt: { $gte: since12m } }),
    Discharge.findOne().sort({ occurredAt: -1 }).select("occurredAt").lean(),
  ]);
  const dischargedOpen = rows.filter((r) => r.discharge.open).length;
  const overrides = await (await import("@/models")).Notification.countDocuments({ type: "guard_override" });
  const warnings = (guard[0]?.n as number | undefined) ?? 0;

  const months = Array.from({ length: 6 }, (_, k) => {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - (5 - k));
    return { key: `${d.getFullYear()}-${d.getMonth()}`, month: d.toLocaleString("en-GB", { month: "short" }), Service: 0, Check: 0 };
  });
  for (const a of completed) {
    const d = a.completedAt!;
    const m = months.find((x) => x.key === `${d.getFullYear()}-${d.getMonth()}`);
    if (m) m[CYCLES.find((c) => c.key === a.cycle)!.label as "Service" | "Check"]++;
  }
  const teamMap = new Map<string, number>();
  for (const a of completed) if (a.completedAt!.getTime() > now - 90 * day) teamMap.set(a.team?.name ?? "Unknown", (teamMap.get(a.team?.name ?? "Unknown") ?? 0) + 1);
  const teamData = [...teamMap].map(([team, completed]) => ({ team, completed })).sort((a, b) => b.completed - a.completed).slice(0, 8);

  const gaps = reports.map((r) => (r.activity?.completedAt ? (r.createdAt.getTime() - r.activity.completedAt.getTime()) / day : null)).filter((x): x is number => x !== null);
  const turnaround = gaps.length ? (gaps.reduce((a, b) => a + b, 0) / gaps.length).toFixed(1) : "—";

  // ---- upcoming
  const upcoming = rows
    .flatMap((m) => CYCLES.map((c) => ({ m, c, i: m.cycles[c.key] })))
    .filter((x) => !x.i.active && x.i.daysLeft !== null && x.i.daysLeft >= 0 && x.i.daysLeft <= 30)
    .sort((a, b) => a.i.daysLeft! - b.i.daysLeft!)
    .slice(0, 10);

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Where every machine stands across servicing and checks, plus discharge incidents." />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
        <Kpi label="Machines" value={total} href="/machines" />
        <Kpi label="Overdue cycles" value={overdueCount} tone={overdueCount ? "text-bad" : ""} href="/machines?status=overdue" />
        <Kpi label="Due soon" value={dueSoonCount} tone={dueSoonCount ? "text-warn" : ""} href="/machines?status=due_soon" />
        <Kpi label="In progress now" value={inProgress} href="/activities" />
        <Kpi label="Reports to write" value={pendingReports} tone={pendingReports ? "text-warn" : ""} href="/reports" />
        <Kpi label={`${DISCHARGE.tag} tags`} value={dischargedOpen} tone={dischargedOpen ? "text-bad" : ""} href="/discharges" hint="awaiting clearance" />
        <Kpi label="On-time rate" value={`${compliance}%`} hint="cycles not overdue" />
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <Card title="Machines by cycle status"><StatusChart data={status} /></Card>
        <Card title="Completed per month"><MonthlyChart data={months} /></Card>
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <Card title="Team workload (last 90 days)" className="lg:col-span-2">
          {teamData.length ? <TeamChart data={teamData} /> : <Empty>No completed activities yet.</Empty>}
        </Card>
        <Card title="Discharge incidents">
          <dl className="mb-6 space-y-3 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Last 12 months</dt><dd className="font-semibold tabular-nums">{dischargesYear}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Currently tagged</dt><dd className="font-semibold tabular-nums">{dischargedOpen}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Most recent</dt><dd className="font-semibold">{lastDischarge ? fmtDate(lastDischarge.occurredAt) : "—"}</dd></div>
          </dl>
          <h3 className="mb-2 border-t border-border pt-3 text-sm font-semibold">Duplicate-work guard</h3>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Warnings shown</dt><dd className="font-semibold tabular-nums">{warnings}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Proceeded anyway</dt><dd className="font-semibold tabular-nums">{overrides}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Avg. report turnaround</dt><dd className="font-semibold tabular-nums">{turnaround}{turnaround !== "—" && " days"}</dd></div>
          </dl>
        </Card>
      </div>

      <Card title="Coming up in the next 30 days" className="!p-0">
        {upcoming.length === 0 ? <Empty>Nothing due in the next 30 days.</Empty> : (
          <Table>
            <thead><tr><th className={th}>Machine</th><th className={th}>Cycle</th><th className={th}>Due in</th></tr></thead>
            <tbody>
              {upcoming.map((u) => (
                <tr key={u.m.id + u.c.key}>
                  <td className={td}><Link href={`/machines/${u.m.id}`} className="font-medium text-brand hover:underline">{u.m.assetTag}</Link> <span className="text-muted">{u.m.name}</span></td>
                  <td className={td}>{u.c.label}</td>
                  <td className={td}><DueBadge info={u.i} /></td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
