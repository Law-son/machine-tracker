"use client";
import { useTransition } from "react";
import { toggleTeam } from "@/app/actions";
import { btn } from "./ui";

export function TeamToggle({ id, active }: { id: string; active: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button className={btn.secondary} disabled={pending} onClick={() => start(() => toggleTeam(id))}>
      {active ? "Deactivate" : "Activate"}
    </button>
  );
}
