import { Field } from "./ui";

export function DischargeFields({
  machines,
  machineId,
  extinguisherTypes,
}: {
  machines: { id: string; label: string }[];
  machineId?: string;
  extinguisherTypes: string[];
}) {
  const today = new Date().toISOString().slice(0, 10);
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Machine *">
          {machineId ? (
            <>
              <input type="hidden" name="machineId" value={machineId} />
              <input readOnly value={machines.find((m) => m.id === machineId)?.label ?? ""} />
            </>
          ) : (
            <select name="machineId" required defaultValue="">
              <option value="" disabled>Select machine…</option>
              {machines.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
          )}
        </Field>
        <Field label="Date of discharge *">
          <input name="occurredAt" type="date" required max={today} defaultValue={today} />
        </Field>
        <Field label="Extinguisher type">
          <select name="extinguisherType" defaultValue="">
            <option value="">Select type…</option>
            {extinguisherTypes.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Units used">
          <input name="unitsUsed" type="number" min={1} defaultValue={1} />
        </Field>
        <Field label="Where on the machine / site">
          <input name="location" placeholder="e.g. engine bay" />
        </Field>
        <Field label="Cause (if known)">
          <input name="cause" placeholder="e.g. hydraulic hose leak" />
        </Field>
      </div>
      <Field label="Notes"><textarea name="notes" rows={2} /></Field>
    </>
  );
}
