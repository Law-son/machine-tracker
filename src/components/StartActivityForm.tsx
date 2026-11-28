"use client";
import { startTransition, useActionState, useState } from "react";
import { startActivityAction, type StartState } from "@/app/actions";
import { CYCLES } from "@/lib/constants";
import { btn, Field } from "./ui";
import { useHydrated } from "@/lib/use-hydrated";

type Opt = { id: string; label: string };

export function StartActivityForm({
  machines,
  teams,
  machineId,
  cycle,
}: {
  machines: Opt[];
  teams: Opt[];
  machineId?: string;
  cycle?: string;
}) {
  const [state, action, pending] = useActionState<StartState, FormData>(startActivityAction, {});
  // Controlled values: React resets uncontrolled fields after a form action, which would
  // silently change the cycle/team between the warning and the "Start anyway" resubmit.
  const [machine, setMachine] = useState(machineId ?? "");
  const [cyc, setCyc] = useState(cycle ?? "check");
  const [team, setTeam] = useState("");
  const [kind, setKind] = useState("minor");
  const [notes, setNotes] = useState("");
  const [reason, setReason] = useState("");
  const ready = useHydrated(); // submit stays disabled until the page is interactive
  const warnings = state.needsOverride ? state.warnings ?? [] : [];

  // After a successful start, clear the form for the next entry. Done while rendering (React's
  // "adjust state when something changes" pattern) rather than in an effect.
  const [handled, setHandled] = useState<StartState | null>(null);
  if (state.ok && state !== handled) {
    setHandled(state);
    setTeam("");
    setKind("minor");
    setNotes("");
    setReason("");
    if (!machineId) setMachine("");
  }

  return (
    <form
      method="post"
      className="space-y-3"
      // Manual submit: a form `action` makes React reset the DOM fields afterwards, which would
      // change the cycle/team between the warning and the "Start anyway" resubmit.
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(async () => {
          action(fd);
        });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Machine">
          {machineId ? (
            <>
              <input type="hidden" name="machineId" value={machineId} />
              <input value={machines.find((m) => m.id === machineId)?.label ?? ""} readOnly />
            </>
          ) : (
            <select name="machineId" required value={machine} onChange={(e) => setMachine(e.target.value)}>
              <option value="" disabled>Select machine…</option>
              {machines.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
          )}
        </Field>
        <Field label="Cycle">
          <select name="cycle" required value={cyc} onChange={(e) => setCyc(e.target.value)}>
            {CYCLES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
          </select>
        </Field>
        <Field label="Team doing the work">
          <select name="teamId" required value={team} onChange={(e) => setTeam(e.target.value)}>
            <option value="" disabled>Select team…</option>
            {teams.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </Field>
        <Field label="Type">
          <select name="kind" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="minor">Minor</option>
            <option value="major">Major</option>
          </select>
        </Field>
      </div>
      <Field label="Notes (optional)">
        <textarea name="notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>

      {warnings.length > 0 && (
        <div className="space-y-2 rounded-lg border border-warn/40 bg-warn/10 p-3" role="alert">
          <p className="text-sm font-medium text-warn">Heads up — this may be duplicate work</p>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {warnings.map((w) => <li key={w.activityId + w.type}>{w.message}</li>)}
          </ul>
          <Field label="Reason for proceeding anyway" hint="Logged and sent to admins as a notification.">
            <textarea name="overrideReason" rows={2} required value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
        </div>
      )}

      {state.error && <p className="text-sm text-bad" role="alert">{state.error}</p>}
      {state.ok && <p className="text-sm text-ok">{state.message}</p>}
      <button className={btn.primary} disabled={pending || !ready}>
        {pending ? "Checking…" : warnings.length ? "Start anyway" : "Start activity"}
      </button>
    </form>
  );
}
