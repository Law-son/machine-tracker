import { CRITICALITY, CYCLES } from "@/lib/constants";
import { Field } from "./ui";

type Machine = Record<string, any> | null; // eslint-disable-line @typescript-eslint/no-explicit-any

function Select({ name, options, value, placeholder }: { name: string; options: string[]; value?: string; placeholder: string }) {
  // keep a legacy value selectable even if an admin later removed it from the list
  const opts = value && !options.includes(value) ? [value, ...options] : options;
  return (
    <select name={name} defaultValue={value ?? ""}>
      <option value="">{placeholder}</option>
      {opts.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}

const d = (v?: Date | string | null) => (v ? new Date(v).toISOString().slice(0, 10) : "");

export function MachineFields({
  machine,
  lookups,
  defaults,
}: {
  machine: Machine;
  lookups: { category: string[]; make: string[]; site: string[]; department: string[] };
  defaults: Record<string, number>;
}) {
  return (
    <>
      {machine && <input type="hidden" name="id" value={String(machine._id)} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Asset tag *" hint="Unique ID painted/tagged on the machine">
          <input name="assetTag" required defaultValue={machine?.assetTag} />
        </Field>
        <Field label="Name *">
          <input name="name" required defaultValue={machine?.name} />
        </Field>
        <Field label="Category"><Select name="category" options={lookups.category} value={machine?.category} placeholder="Select category…" /></Field>
        <Field label="Make"><Select name="make" options={lookups.make} value={machine?.make} placeholder="Select make…" /></Field>
        <Field label="Model"><input name="model" defaultValue={machine?.model} /></Field>
        <Field label="Serial number"><input name="serialNumber" defaultValue={machine?.serialNumber} /></Field>
        <Field label="Year"><input name="year" type="number" min={1950} max={2100} defaultValue={machine?.year} /></Field>
        <Field label="Commissioned on" hint="Used as the starting point for the first due dates">
          <input name="commissionedAt" type="date" defaultValue={d(machine?.commissionedAt)} />
        </Field>
        <Field label="Site / location"><Select name="site" options={lookups.site} value={machine?.site} placeholder="Select site…" /></Field>
        <Field label="Department"><Select name="department" options={lookups.department} value={machine?.department} placeholder="Select department…" /></Field>
        <Field label="Criticality">
          <select name="criticality" defaultValue={machine?.criticality ?? "medium"}>
            {CRITICALITY.map((c) => <option key={c} value={c} className="capitalize">{c}</option>)}
          </select>
        </Field>
        <Field label="Meter reading (hours/km)"><input name="meterReading" type="number" min={0} defaultValue={machine?.meterReading} /></Field>
      </div>

      <fieldset className="rounded-lg border border-border p-3">
        <legend className="px-1 text-sm font-medium">Cycle length (days)</legend>
        <p className="mb-3 text-xs text-muted">Leave blank to use the global default. Set a number to override it for this machine only.</p>
        <div className="grid gap-3 sm:grid-cols-3">
          {CYCLES.map((c) => (
            <Field key={c.key} label={c.label}>
              <input
                name={`interval_${c.key}`}
                type="number"
                min={1}
                placeholder={`Default: ${defaults[c.key]}`}
                defaultValue={machine?.cycles?.[c.key]?.intervalDays ?? ""}
              />
            </Field>
          ))}
        </div>
      </fieldset>

      <Field label="Notes"><textarea name="notes" rows={3} defaultValue={machine?.notes} /></Field>
      {machine && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="retired" defaultChecked={machine.retired} className="!w-auto" />
          Retired (excluded from due lists and notifications)
        </label>
      )}
    </>
  );
}
