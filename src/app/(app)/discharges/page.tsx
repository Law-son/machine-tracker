import Link from "next/link";
import { connectDb } from "@/lib/db";
import { Discharge, Machine } from "@/models";
import { DISCHARGE } from "@/lib/constants";
import { getLookupNames } from "@/lib/services";
import { canWrite, requireUser } from "@/lib/session";
import { recordDischargeAction } from "@/app/actions";
import { ActionForm } from "@/components/ActionForm";
import { ClearDischargeButton } from "@/components/ClearDischargeButton";
import { DischargeFields } from "@/components/DischargeFields";
import { Badge, Card, Empty, PageHeader, Table, td, th } from "@/components/ui";
import { fmtDate } from "@/components/cycle";

type Row = {
  _id: unknown;
  machine: { _id: unknown; assetTag: string; name: string } | null;
  occurredAt: Date;
  extinguisherType: string;
  unitsUsed: number;
  location: string;
  cause: string;
  clearedAt: Date | null;
  clearNote: string;
};

export default async function DischargesPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { show = "open" } = await searchParams;
  const user = await requireUser();
  await connectDb();
  const write = canWrite(user.role);
  const filter = show === "all" ? {} : { clearedAt: null };
  const rows = (await Discharge.find(filter)
    .sort({ occurredAt: -1 })
    .limit(200)
    .populate("machine", "assetTag name")
    .lean()) as unknown as Row[];
  const machines = write ? await Machine.find({ retired: false }).sort({ assetTag: 1 }).select("assetTag name").lean() : [];
  const extinguisherTypes = write ? await getLookupNames("extinguisherType") : [];
  const openCount = await Discharge.countDocuments({ clearedAt: null });

  return (
    <>
      <PageHeader
        title={DISCHARGE.plural}
        subtitle="A discharge is recorded when a fire extinguisher is released on a machine. The machine stays tagged “Discharged” until an admin clears it after inspection."
      />

      {write && (
        <details className="mb-6 max-w-3xl rounded-xl border border-border bg-surface" open={rows.length === 0}>
          <summary className="cursor-pointer px-4 py-3 text-sm font-semibold">Record a discharge</summary>
          <div className="border-t border-border p-4">
            <ActionForm action={recordDischargeAction} submitLabel="Record discharge">
              <DischargeFields
                machines={machines.map((m) => ({ id: String(m._id), label: `${m.assetTag} · ${m.name}` }))}
                extinguisherTypes={extinguisherTypes}
              />
            </ActionForm>
          </div>
        </details>
      )}

      <div className="mb-3 flex gap-2">
        {[["open", `Tagged (${openCount})`], ["all", "All records"]].map(([k, l]) => (
          <Link key={k} href={`/discharges?show=${k}`} className={`rounded-full px-3 py-1 text-sm ${show === k ? "bg-brand text-brand-fg" : "border border-border bg-surface"}`}>{l}</Link>
        ))}
      </div>

      <Card className="!p-0">
        {rows.length === 0 ? <Empty>{show === "all" ? "No discharges recorded." : "No machine is currently tagged Discharged."}</Empty> : (
          <Table>
            <thead>
              <tr>
                <th className={th}>Machine</th><th className={th}>Date</th><th className={th}>Extinguisher</th>
                <th className={th}>Where</th><th className={th}>Cause</th><th className={th}>Tag</th><th className={th} />
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => (
                <tr key={String(d._id)}>
                  <td className={td}>
                    <Link href={`/machines/${d.machine?._id}`} className="font-medium text-brand hover:underline">{d.machine?.assetTag}</Link>
                    <div className="text-xs text-muted">{d.machine?.name}</div>
                  </td>
                  <td className={td}>{fmtDate(d.occurredAt)}</td>
                  <td className={td}>{d.extinguisherType || "—"}{d.unitsUsed > 1 && ` × ${d.unitsUsed}`}</td>
                  <td className={td}>{d.location || "—"}</td>
                  <td className={td}>{d.cause || "—"}</td>
                  <td className={td}>
                    {d.clearedAt ? <span className="text-muted">Cleared {fmtDate(d.clearedAt)}</span> : <Badge tone="bad">{DISCHARGE.tag}</Badge>}
                  </td>
                  <td className={td}>{write && !d.clearedAt && <ClearDischargeButton id={String(d._id)} />}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
