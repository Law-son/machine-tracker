import Link from "next/link";
import { notFound } from "next/navigation";
import { isValidObjectId } from "mongoose";
import { connectDb } from "@/lib/db";
import { Activity, Discharge, Machine, Report } from "@/models";
import { getMachineRows } from "@/lib/queries";
import { getLookupNames, getSettings, listTeams } from "@/lib/services";
import { CYCLES, DISCHARGE, cycleMeta } from "@/lib/constants";
import { canWrite, requireUser } from "@/lib/session";
import { Badge, Card, Empty, PageHeader, Table, td, th } from "@/components/ui";
import { DueBadge, fmtDate } from "@/components/cycle";
import { StartActivityForm } from "@/components/StartActivityForm";
import { ActivityButtons } from "@/components/ActivityButtons";
import { ActionForm } from "@/components/ActionForm";
import { MachineFields } from "@/components/MachineFields";
import { recordDischargeAction, saveMachine } from "@/app/actions";
import { DischargeFields } from "@/components/DischargeFields";
import { ClearDischargeButton } from "@/components/ClearDischargeButton";

export default async function MachineDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isValidObjectId(id)) notFound();
  const user = await requireUser();
  await connectDb();
  const doc = await Machine.findById(id).lean();
  if (!doc) notFound();
  const [row] = await getMachineRows({ _id: doc._id });
  const discharges = await Discharge.find({ machine: id }).sort({ occurredAt: -1 }).limit(20).lean();
  const [activities, teams, settings] = await Promise.all([
    Activity.find({ machine: id, status: { $ne: "cancelled" } }).sort({ createdAt: -1 }).limit(30).populate<{ team: { name: string } }>("team", "name").lean(),
    listTeams(),
    getSettings(),
  ]);
  const reports = await Report.find({ activity: { $in: activities.map((a) => a._id) } }).select("activity").lean();
  const reportByActivity = new Map(reports.map((r) => [String(r.activity), String(r._id)]));
  const write = canWrite(user.role);

  const recent = CYCLES.flatMap((c) => {
    const info = row.cycles[c.key];
    if (!info.lastDoneAt) return [];
    const days = Math.floor((Date.now() - info.lastDoneAt.getTime()) / 86_400_000);
    return days <= settings.guardWindowDays ? [{ c, days, team: info.lastTeamName }] : [];
  });

  const extinguisherTypes = write ? await getLookupNames("extinguisherType") : [];
  let lookups: { category: string[]; make: string[]; site: string[]; department: string[] } | null = null;
  if (write) {
    const [category, make, site, department] = await Promise.all([
      getLookupNames("category"), getLookupNames("make"), getLookupNames("site"), getLookupNames("department"),
    ]);
    lookups = { category, make, site, department };
  }

  return (
    <>
      <PageHeader
        title={`${doc.assetTag} · ${doc.name}`}
        subtitle={[doc.category, doc.make && `${doc.make} ${doc.model ?? ""}`.trim(), doc.site].filter(Boolean).join(" · ")}
        actions={<>{doc.retired && <Badge>Retired</Badge>}{row.discharge.open && <Badge tone="bad">{DISCHARGE.tag}</Badge>}</>}
      />

      {recent.length > 0 && (
        <div className="mb-4 rounded-lg border border-warn/40 bg-warn/10 p-3 text-sm" role="status">
          <strong className="text-warn">Recently handled:</strong>{" "}
          {recent.map((r) => `${r.c.label} done ${r.days === 0 ? "today" : `${r.days}d ago`}${r.team ? ` by ${r.team}` : ""}`).join(" · ")}.
          Check the history below before sending another team.
        </div>
      )}

      {row.discharge.open && (
        <div className="mb-4 rounded-lg border border-bad/40 bg-bad/10 p-3 text-sm" role="status">
          <strong className="text-bad">Tagged {DISCHARGE.tag}:</strong> a fire extinguisher was released on this machine. Clear the tag below once it has been inspected.
        </div>
      )}

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        {CYCLES.map((c) => {
          const i = row.cycles[c.key];
          return (
            <Card key={c.key} title={c.label} action={<DueBadge info={i} />}>
              <dl className="space-y-1.5 text-sm">
                <div className="flex justify-between"><dt className="text-muted">Last done</dt><dd>{fmtDate(i.lastDoneAt)}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">By</dt><dd>{i.lastTeamName ?? "—"}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Next due</dt><dd>{fmtDate(i.nextDueAt)}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Cycle length</dt><dd>{i.intervalDays} days{i.customInterval && " (custom)"}</dd></div>
              </dl>
            </Card>
          );
        })}
        <Card title={DISCHARGE.label} action={row.discharge.open ? <Badge tone="bad">{DISCHARGE.tag}</Badge> : <Badge tone="ok">No open tag</Badge>}>
          <dl className="space-y-1.5 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Times discharged</dt><dd>{row.discharge.count}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Last discharge</dt><dd>{fmtDate(row.discharge.lastAt)}</dd></div>
          </dl>
        </Card>
      </div>

      {write && (
        <Card title="Start an activity" className="mb-6 max-w-3xl">
          <StartActivityForm
            machineId={id}
            machines={[{ id, label: `${doc.assetTag} · ${doc.name}` }]}
            teams={teams.map((t) => ({ id: String(t._id), label: t.name }))}
          />
        </Card>
      )}

      <Card title={`${DISCHARGE.plural} (${discharges.length})`} className="mb-6 !p-0">
        {discharges.length === 0 ? <Empty>No extinguisher discharge has been recorded on this machine.</Empty> : (
          <Table>
            <thead><tr><th className={th}>Date</th><th className={th}>Extinguisher</th><th className={th}>Where</th><th className={th}>Cause</th><th className={th}>Tag</th><th className={th} /></tr></thead>
            <tbody>
              {discharges.map((d) => (
                <tr key={String(d._id)}>
                  <td className={td}>{fmtDate(d.occurredAt)}</td>
                  <td className={td}>{d.extinguisherType || "—"}{d.unitsUsed > 1 && ` × ${d.unitsUsed}`}</td>
                  <td className={td}>{d.location || "—"}</td>
                  <td className={td}>{d.cause || "—"}</td>
                  <td className={td}>{d.clearedAt ? <span className="text-muted">Cleared {fmtDate(d.clearedAt)}{d.clearNote && `: ${d.clearNote}`}</span> : <Badge tone="bad">{DISCHARGE.tag}</Badge>}</td>
                  <td className={td}>{write && !d.clearedAt && <ClearDischargeButton id={String(d._id)} />}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      {write && (
        <details className="mb-6 max-w-3xl rounded-xl border border-border bg-surface">
          <summary className="cursor-pointer px-4 py-3 text-sm font-semibold">Record a discharge on this machine</summary>
          <div className="border-t border-border p-4">
            <ActionForm action={recordDischargeAction} submitLabel="Record discharge">
              <DischargeFields machineId={id} machines={[{ id, label: `${doc.assetTag} · ${doc.name}` }]} extinguisherTypes={extinguisherTypes} />
            </ActionForm>
          </div>
        </details>
      )}

      <Card title="History" className="mb-6 !p-0">
        {activities.length === 0 ? <Empty>No activity recorded yet.</Empty> : (
          <Table>
            <thead>
              <tr>
                <th className={th}>Cycle</th><th className={th}>Type</th><th className={th}>Team</th>
                <th className={th}>Started</th><th className={th}>Completed</th><th className={th}>Report</th><th className={th} />
              </tr>
            </thead>
            <tbody>
              {activities.map((a) => {
                const rid = reportByActivity.get(String(a._id));
                return (
                  <tr key={String(a._id)}>
                    <td className={td}>{cycleMeta(a.cycle).label}</td>
                    <td className={td} style={{ textTransform: "capitalize" }}>{a.kind}</td>
                    <td className={td}>{a.team?.name ?? "—"}</td>
                    <td className={td}>{fmtDate(a.startedAt)}</td>
                    <td className={td}>{a.status === "completed" ? fmtDate(a.completedAt) : <Badge tone="info">In progress</Badge>}</td>
                    <td className={td}>
                      {rid ? <Link className="text-brand hover:underline" href={`/reports/${rid}`}>View</Link>
                        : a.reportRequired && a.status === "completed" ? (write ? <Link className="text-bad hover:underline" href={`/reports/new?activity=${a._id}`}>Write report</Link> : <Badge tone="bad">Missing</Badge>)
                        : a.reportRequired ? <Badge tone="warn">Required</Badge> : <span className="text-muted">Not needed</span>}
                    </td>
                    <td className={td}>{write && a.status === "in_progress" && <ActivityButtons id={String(a._id)} />}</td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>

      {write && lookups && (
        <details className="max-w-3xl rounded-xl border border-border bg-surface">
          <summary className="cursor-pointer px-4 py-3 text-sm font-semibold">Edit machine details &amp; cycle lengths</summary>
          <div className="border-t border-border p-4">
            <ActionForm action={saveMachine}>
              <MachineFields machine={JSON.parse(JSON.stringify(doc))} lookups={lookups} defaults={settings.defaultIntervals} />
            </ActionForm>
          </div>
        </details>
      )}
    </>
  );
}
