import Link from "next/link";
import { notFound } from "next/navigation";
import { isValidObjectId } from "mongoose";
import { connectDb } from "@/lib/db";
import { Activity, Report } from "@/models";
import { cycleMeta } from "@/lib/constants";
import { requireUser } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { fmtDate } from "@/components/cycle";

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isValidObjectId(id)) notFound();
  await requireUser();
  await connectDb();
  const r = await Report.findById(id).populate<{ machine: { _id: unknown; assetTag: string; name: string } }>("machine", "assetTag name").lean();
  if (!r) notFound();
  const a = await Activity.findById(r.activity).populate<{ team: { name: string } }>("team", "name").lean();
  const sections: [string, string][] = [
    ["Summary", r.summary], ["Findings / condition", r.findings], ["Parts used / work done", r.partsUsed], ["Recommendations", r.recommendations],
  ];
  return (
    <>
      <PageHeader
        title={`${cycleMeta(r.cycle).label} report · ${r.machine?.assetTag}`}
        subtitle={`${r.machine?.name} · ${a?.team?.name ?? ""} · ${fmtDate(a?.completedAt)} · by ${r.authorName || "unknown"}`}
        actions={<Link href={`/machines/${r.machine?._id}`} className="text-sm text-brand hover:underline">View machine</Link>}
      />
      <Card className="max-w-3xl space-y-5">
        {sections.filter(([, v]) => v).map(([h, v]) => (
          <div key={h}><h2 className="mb-1 text-sm font-semibold text-muted">{h}</h2><p className="whitespace-pre-wrap text-sm">{v}</p></div>
        ))}
      </Card>
    </>
  );
}
