import { Badge } from "./ui";
import type { CycleInfo } from "@/lib/queries";

export function fmtDate(d?: Date | string | null) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export function DueBadge({ info }: { info: CycleInfo }) {
  if (info.active) return <Badge tone="info">In progress</Badge>;
  if (info.daysLeft === null) return <Badge>—</Badge>;
  if (info.state === "overdue") return <Badge tone="bad">{Math.abs(info.daysLeft)}d overdue</Badge>;
  if (info.state === "due_soon") return <Badge tone="warn">{info.daysLeft}d left</Badge>;
  return <Badge tone="ok">{info.daysLeft}d left</Badge>;
}

export function StateBadge({ state }: { state: "overdue" | "due_soon" | "ok" }) {
  return state === "overdue" ? <Badge tone="bad">Overdue</Badge> : state === "due_soon" ? <Badge tone="warn">Due soon</Badge> : <Badge tone="ok">On track</Badge>;
}
