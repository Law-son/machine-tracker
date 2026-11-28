import Link from "next/link";
import { connectDb } from "@/lib/db";
import { Activity, Machine } from "@/models";
import { listTeams } from "@/lib/services";
import { cycleMeta } from "@/lib/constants";
import { canWrite, requireUser } from "@/lib/session";
import { Badge, Card, Empty, PageHeader, Table, td, th } from "@/components/ui";
import { fmtDate } from "@/components/cycle";
import { StartActivityForm } from "@/components/StartActivityForm";
import { ActivityButtons } from "@/components/ActivityButtons";

export default async function ActivitiesPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status = "in_progress" } = await searchParams;
  const user = await requireUser();
  await connectDb();
  const filter = status === "all" ? { status: { $ne: "cancelled" } } : { status };
  const activities = await Activity.find(filter as never).sort({ createdAt: -1 }).limit(100)
    .populate<{ machine: { _id: unknown; assetTag: string; name: string }; team: { name: string } }>("machine team", "assetTag name").lean();
  const machines = canWrite(user.role)
    ? await Machine.find({ retired: false }).sort({ assetTag: 1 }).select("assetTag name").lean()
    : [];
  const teams = await listTeams();
  const write = canWrite(user.role);
  const tabs = [["in_progress", "In progress"], ["completed", "Completed"], ["all", "All"]];

  return (
    <>
      <PageHeader title="Activities" subtitle="Servicing and checks. Starting one warns you if it looks like duplicate work." />
      {write && (
        <details className="mb-6 max-w-3xl rounded-xl border border-border bg-surface" open={status === "in_progress" && activities.length === 0}>
          <summary className="cursor-pointer px-4 py-3 text-sm font-semibold">Start a new activity</summary>
          <div className="border-t border-border p-4">
            <StartActivityForm
              machines={machines.map((m) => ({ id: String(m._id), label: `${m.assetTag} · ${m.name}` }))}
              teams={teams.map((t) => ({ id: String(t._id), label: t.name }))}
            />
          </div>
        </details>
      )}
      <div className="mb-3 flex gap-2">
        {tabs.map(([k, l]) => (
          <Link key={k} href={`/activities?status=${k}`} className={`rounded-full px-3 py-1 text-sm ${status === k ? "bg-brand text-brand-fg" : "border border-border bg-surface"}`}>{l}</Link>
        ))}
      </div>
      <Card className="!p-0">
        {activities.length === 0 ? <Empty>No activities.</Empty> : (
          <Table>
            <thead><tr><th className={th}>Machine</th><th className={th}>Cycle</th><th className={th}>Type</th><th className={th}>Team</th><th className={th}>Started</th><th className={th}>Completed</th><th className={th}>Report</th><th className={th} /></tr></thead>
            <tbody>
              {activities.map((a) => (
                <tr key={String(a._id)}>
                  <td className={td}><Link href={`/machines/${a.machine?._id}`} className="font-medium text-brand hover:underline">{a.machine?.assetTag}</Link></td>
                  <td className={td}>{cycleMeta(a.cycle).label}</td>
                  <td className={td} style={{ textTransform: "capitalize" }}>{a.kind}</td>
                  <td className={td}>{a.team?.name}</td>
                  <td className={td}>{fmtDate(a.startedAt)}</td>
                  <td className={td}>{a.status === "completed" ? fmtDate(a.completedAt) : <Badge tone="info">In progress</Badge>}</td>
                  <td className={td}>
                    {!a.reportRequired ? <span className="text-muted">Not needed</span>
                      : a.reportStatus === "submitted" ? <Badge tone="ok">Submitted</Badge>
                      : a.status === "completed" && write ? <Link href={`/reports/new?activity=${a._id}`} className="text-bad hover:underline">Write report</Link>
                      : <Badge tone="warn">{a.status === "completed" ? "Missing" : "Required"}</Badge>}
                  </td>
                  <td className={td}>{write && a.status === "in_progress" && <ActivityButtons id={String(a._id)} />}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
