"use client";
import { useTransition } from "react";
import { clearDischargeAction } from "@/app/actions";
import { btn } from "./ui";

export function ClearDischargeButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      className={btn.secondary}
      disabled={pending}
      onClick={() => {
        const note = prompt("Clear the Discharged tag. What was done? (e.g. post-incident inspection passed)");
        if (note === null) return;
        start(() => clearDischargeAction(id, note));
      }}
    >
      Clear tag
    </button>
  );
}
