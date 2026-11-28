import { notFound } from "next/navigation";
import { saveMachine } from "@/app/actions";
import { ActionForm } from "@/components/ActionForm";
import { MachineFields } from "@/components/MachineFields";
import { Card, PageHeader } from "@/components/ui";
import { canWrite, requireUser } from "@/lib/session";
import { getLookupNames, getSettings } from "@/lib/services";

export default async function NewMachinePage() {
  const user = await requireUser();
  if (!canWrite(user.role)) notFound();
  const [category, make, site, department, settings] = await Promise.all([
    getLookupNames("category"), getLookupNames("make"), getLookupNames("site"), getLookupNames("department"), getSettings(),
  ]);
  return (
    <>
      <PageHeader title="Add machine" />
      <Card className="max-w-3xl">
        <ActionForm action={saveMachine} submitLabel="Add machine">
          <MachineFields machine={null} lookups={{ category, make, site, department }} defaults={settings.defaultIntervals} />
        </ActionForm>
      </Card>
    </>
  );
}
