import { notFound } from "next/navigation";
import { isValidObjectId } from "mongoose";
import { connectDb } from "@/lib/db";
import { Activity } from "@/models";
import { cycleMeta } from "@/lib/constants";
import { canWrite, requireUser } from "@/lib/session";
import { submitReportAction } from "@/app/actions";
import { ActionForm } from "@/components/ActionForm";
import { Card, Field, PageHeader } from "@/components/ui";

export default async function NewReport({ searchParams }: { searchParams: Promise<{ activity?: string }> }) {
  const { activity: id } = await searchParams;
  const user = await requireUser();
  if (!canWrite(user.role) || !id || !isValidObjectId(id)) notFound();
  await connectDb();
  const a = await Activity.findById(id)
    .populate<{ machine: { assetTag: string; name: string }; team: { name: string } }>("machine team", "assetTag name")
    .lean();
  if (!a) notFound();

  return (
    <>
      <PageHeader title="Write report" subtitle={`${a.machine?.assetTag} · ${cycleMeta(a.cycle).label} (${a.kind}) by ${a.team?.name}`} />
      <Card className="max-w-3xl">
        <ActionForm action={submitReportAction} submitLabel="Submit report">
          <input type="hidden" name="activityId" value={id} />
          <Field label="Summary *"><textarea name="summary" rows={3} required /></Field>
          <Field label="Findings / condition"><textarea name="findings" rows={4} /></Field>
          <Field label="Parts used / work done"><textarea name="partsUsed" rows={3} /></Field>
          <Field label="Recommendations / follow-up"><textarea name="recommendations" rows={3} /></Field>
        </ActionForm>
      </Card>
    </>
  );
}
