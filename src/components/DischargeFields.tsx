import { Field } from "./ui";

export function DischargeFields({
  machines,
  machineId,
  systemTypes,
}: {
  machines: { id: string; label: string }[];
  machineId?: string;
  systemTypes: string[];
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
        <Field label="System type">
          <select name="systemType" defaultValue="">
            <option value="">Select system…</option>
            {systemTypes.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Units used" hint="e.g. foam or spray units discharged">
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
