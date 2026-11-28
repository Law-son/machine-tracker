"use client";
import { startTransition, useActionState, type ReactNode } from "react";
import { btn } from "./ui";
import { useHydrated } from "@/lib/use-hydrated";
import type { ActionState } from "@/app/actions";

export function ActionForm({
  action,
  children,
  submitLabel = "Save",
  className = "space-y-4",
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  children: ReactNode;
  submitLabel?: string;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(
    async (prev: ActionState, fd: FormData) => action(prev, fd),
    {} as ActionState,
  );
  const ready = useHydrated(); // submit stays disabled until the page is interactive
  return (
    <form
      method="post"
      className={className}
      // Submitted manually (not via the `action` prop) so React doesn't wipe what the user
      // typed when the server returns a validation error.
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(async () => {
          formAction(fd);
        });
      }}
    >
      {children}
      {state.error && <p className="text-sm text-bad" role="alert">{state.error}</p>}
      {state.ok && state.message && <p className="text-sm text-ok">{state.message}</p>}
      <button className={btn.primary} disabled={pending || !ready}>{pending ? "Saving…" : submitLabel}</button>
    </form>
  );
}
