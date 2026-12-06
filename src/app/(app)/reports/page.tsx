import Link from "next/link";
import { connectDb } from "@/lib/db";
import { Activity, Report } from "@/models";
import { cycleMeta } from "@/lib/constants";
import { canWrite, requireUser } from "@/lib/session";
import { Card, Empty, PageHeader, Table, td, th } from "@/components/ui";
import { fmtDate } from "@/components/cycle";

export default async function ReportsPage() {
  const user = await requireUser();
  await connectDb();
  const [pending, reports] = await Promise.all([
    Activity.find({ reportRequired: true, reportStatus: "pending", status: "completed" })
      .sort({ completedAt: 1 })
      .populate<{ machine: { _id: unknown; assetTag: string; name: string }; team: { name: string } }>("machine team", "assetTag name").lean(),
    Report.find().sort({ createdAt: -1 }).limit(100)
      .populate<{ machine: { _id: unknown; assetTag: string; name: string } }>("machine", "assetTag name").lean(),
  ]);
  const write = canWrite(user.role);

  return (
    <>
      <PageHeader title="Reports" subtitle="A report is required when the gap since the last activity of the same cycle is more than the threshold set in Settings." />
      <Card title={`Reports still to write (${pending.length})`} className="mb-6 !p-0">
        {pending.length === 0 ? <Empty>All required reports are in. 🎉</Empty> : (
          <Table>
            <thead><tr><th className={th}>Machine</th><th className={th}>Cycle</th><th className={th}>Team</th><th className={th}>Completed</th><th className={th} /></tr></thead>
            <tbody>
              {pending.map((a) => (
                <tr key={String(a._id)}>
                  <td className={td}><Link href={`/machines/${a.machine?._id}`} className="font-medium text-brand hover:underline">{a.machine?.assetTag}</Link> <span className="text-muted">{a.machine?.name}</span></td>
                  <td className={td}>{cycleMeta(a.cycle).label}</td>
                  <td className={td}>{a.team?.name}</td>
                  <td className={td}>{fmtDate(a.completedAt)}</td>
                  <td className={td}>{write && <Link href={`/reports/new?activity=${a._id}`} className="text-brand hover:underline">Write report</Link>}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      <Card title="Submitted reports" className="!p-0">
        {reports.length === 0 ? <Empty>No reports yet.</Empty> : (
          <Table>
            <thead><tr><th className={th}>Machine</th><th className={th}>Cycle</th><th className={th}>Summary</th><th className={th}>Author</th><th className={th}>Date</th></tr></thead>
            <tbody>
              {reports.map((r) => (
                <tr key={String(r._id)}>
                  <td className={td}>{r.machine?.assetTag}</td>
                  <td className={td}>{cycleMeta(r.cycle).label}</td>
                  <td className={td + " min-w-[14rem]"}><Link href={`/reports/${r._id}`} className="text-brand hover:underline">{r.summary.slice(0, 80)}{r.summary.length > 80 && "…"}</Link></td>
                  <td className={td}>{r.authorName || "—"}</td>
                  <td className={td}>{fmtDate(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
