"use client";
import { useTransition } from "react";
import { removeLookup } from "@/app/actions";

export function RemoveLookup({ id, name }: { id: string; name: string }) {
  const [pending, start] = useTransition();
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1 text-sm">
      {name}
      <button
        aria-label={`Remove ${name}`}
        disabled={pending}
        className="text-muted hover:text-bad"
        onClick={() => start(() => removeLookup(id))}
      >
        ×
      </button>
    </span>
  );
}
