import { notFound } from "next/navigation";
import { connectDb } from "@/lib/db";
import { Lookup } from "@/models";
import { CYCLES, LOOKUP_KINDS } from "@/lib/constants";
import { getSettings } from "@/lib/services";
import { canWrite, requireUser } from "@/lib/session";
import { addLookup, saveSettings } from "@/app/actions";
import { ActionForm } from "@/components/ActionForm";
import { RemoveLookup } from "@/components/RemoveLookup";
import { Card, Field, PageHeader } from "@/components/ui";

export default async function SettingsPage() {
  const user = await requireUser();
  if (!canWrite(user.role)) notFound();
  await connectDb();
  const [s, lookups] = await Promise.all([getSettings(), Lookup.find({ active: true }).sort({ name: 1 }).lean()]);

  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Cycle lengths & rules" className="h-fit">
          <ActionForm action={saveSettings}>
            <div className="grid gap-3 sm:grid-cols-3">
              {CYCLES.map((c) => (
                <Field key={c.key} label={`${c.label} (days)`} hint="Default for all machines">
                  <input name={`interval_${c.key}`} type="number" min={1} required defaultValue={s.defaultIntervals[c.key]} />
                </Field>
              ))}
            </div>
            <Field label="Report required after (days)" hint="If the gap since the last activity of the same cycle is longer than this, a report is required.">
              <input name="reportThresholdDays" type="number" min={1} required defaultValue={s.reportThresholdDays} />
            </Field>
            <Field label="Duplicate-work warning window (days)" hint="Starting an activity within this many days of the last completed one shows a warning.">
              <input name="guardWindowDays" type="number" min={1} required defaultValue={s.guardWindowDays} />
            </Field>
            <Field label="“Due soon” window (days)" hint="Machines due within this many days are flagged and notified.">
              <input name="dueSoonDays" type="number" min={1} required defaultValue={s.dueSoonDays} />
            </Field>
          </ActionForm>
          <p className="mt-3 text-xs text-muted">Individual machines can override the cycle lengths on their own page.</p>
        </Card>

        <div className="space-y-4">
          {LOOKUP_KINDS.map((k) => (
            <Card key={k.key} title={k.label}>
              <div className="mb-3 flex flex-wrap gap-2">
                {lookups.filter((l) => l.kind === k.key).map((l) => <RemoveLookup key={String(l._id)} id={String(l._id)} name={l.name} />)}
              </div>
              <ActionForm action={addLookup} submitLabel="Add" className="flex items-end gap-2">
                <input type="hidden" name="kind" value={k.key} />
                <input name="name" placeholder="Add new…" required />
              </ActionForm>
            </Card>
          ))}
        </div>
      </div>
    </>
  );
}
