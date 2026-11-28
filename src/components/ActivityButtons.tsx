"use client";
import { useTransition } from "react";
import { cancelActivityAction, completeActivityAction } from "@/app/actions";
import { btn } from "./ui";

export function ActivityButtons({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex gap-2">
      <button className={btn.primary} disabled={pending} onClick={() => start(() => completeActivityAction(id))}>
        Mark complete
      </button>
      <button
        className={btn.secondary}
        disabled={pending}
        onClick={() => confirm("Cancel this activity?") && start(() => cancelActivityAction(id))}
      >
        Cancel
      </button>
    </div>
  );
}
