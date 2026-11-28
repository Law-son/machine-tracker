import Link from "next/link";
import { notFound } from "next/navigation";
import clsx from "clsx";
import { CYCLES, cycleMeta, type CycleKey } from "@/lib/constants";
import { getMachineRows } from "@/lib/queries";
import { connectDb } from "@/lib/db";
import { Activity } from "@/models";
import { Card, Empty, PageHeader, Table, td, th } from "@/components/ui";
import { DueBadge, fmtDate } from "@/components/cycle";
import { requireUser } from "@/lib/session";

type Row = Awaited<ReturnType<typeof getMachineRows>>[number];

function CycleRows({ list, cycle }: { list: Row[]; cycle: CycleKey }) {
  if (list.length === 0) return <Empty>Nothing here.</Empty>;
  return (
    <Table>
      <thead>
        <tr><th className={th}>Machine</th><th className={th}>Last done</th><th className={th}>By</th><th className={th}>Next due</th><th className={th}>Length</th><th className={th}>Days left</th></tr>
      </thead>
      <tbody>
        {list.map((m) => {
          const i = m.cycles[cycle];
          return (
            <tr key={m.id}>
              <td className={td}><Link href={`/machines/${m.id}`} className="font-medium text-brand hover:underline">{m.assetTag}</Link><div className="text-xs text-muted">{m.name}</div></td>
              <td className={td}>{fmtDate(i.lastDoneAt)}</td>
              <td className={td}>{i.lastTeamName ?? "—"}</td>
              <td className={td}>{fmtDate(i.nextDueAt)}</td>
              <td className={td}>{i.intervalDays}d{i.customInterval && " *"}</td>
              <td className={td}><DueBadge info={i} /></td>
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}

export default async function CyclePage({ params }: { params: Promise<{ cycle: string }> }) {
  const { cycle } = await params;
  if (!CYCLES.some((c) => c.key === cycle)) notFound();
  await requireUser();
  await connectDb();
  const key = cycle as CycleKey;
  const meta = cycleMeta(key);
  const rows = (await getMachineRows({ retired: false })).sort(
    (a, b) => (a.cycles[key].daysLeft ?? 9999) - (b.cycles[key].daysLeft ?? 9999),
  );
  const running = await Activity.find({ cycle: key, status: "in_progress" })
    .populate<{ machine: { _id: unknown; assetTag: string; name: string }; team: { name: string } }>("machine team", "assetTag name")
    .lean();

  const overdue = rows.filter((r) => r.cycles[key].state === "overdue" && !r.cycles[key].active);
  const soon = rows.filter((r) => r.cycles[key].state === "due_soon" && !r.cycles[key].active);

  return (
    <>
      <PageHeader title="Cycles" subtitle="Every machine moves through two recurring cycles: service and check. * = custom cycle length for that machine." />
      <div className="mb-6 flex gap-1 border-b border-border">
        {CYCLES.map((c) => (
          <Link
            key={c.key}
            href={`/cycles/${c.key}`}
            className={clsx("-mb-px border-b-2 px-4 py-2 text-sm", c.key === key ? "border-brand font-medium text-brand" : "border-transparent text-muted hover:text-foreground")}
          >
            {c.label}
          </Link>
        ))}
      </div>

      <div className="grid gap-4">
        <Card title={`Currently under ${meta.label.toLowerCase()} (${running.length})`} className="!p-0">
          {running.length === 0 ? <Empty>No machine is under {meta.label.toLowerCase()} right now.</Empty> : (
            <Table>
              <thead><tr><th className={th}>Machine</th><th className={th}>Team</th><th className={th}>Started</th></tr></thead>
              <tbody>
                {running.map((a) => (
                  <tr key={String(a._id)}>
                    <td className={td}><Link href={`/machines/${a.machine?._id}`} className="font-medium text-brand hover:underline">{a.machine?.assetTag}</Link> <span className="text-muted">{a.machine?.name}</span></td>
                    <td className={td}>{a.team?.name}</td>
                    <td className={td}>{fmtDate(a.startedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
        <Card title={`Overdue (${overdue.length})`} className="!p-0"><CycleRows list={overdue} cycle={key} /></Card>
        <Card title={`Due soon (${soon.length})`} className="!p-0"><CycleRows list={soon} cycle={key} /></Card>
        <Card title={`All machines (${rows.length})`} className="!p-0"><CycleRows list={rows} cycle={key} /></Card>
      </div>
    </>
  );
}
