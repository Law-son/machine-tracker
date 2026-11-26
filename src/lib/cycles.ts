import { CYCLE_KEYS, DEFAULT_SETTINGS, type CycleKey } from "./constants";

export type SettingsLike = {
  defaultIntervals: Record<CycleKey, number>;
  reportThresholdDays: number;
  guardWindowDays: number;
  dueSoonDays: number;
};

export const DAY_MS = 86_400_000;

export function daysBetween(a: Date, b: Date) {
  return Math.floor((a.getTime() - b.getTime()) / DAY_MS);
}

export function effectiveInterval(
  machineInterval: number | null | undefined,
  cycle: CycleKey,
  settings: SettingsLike,
) {
  return machineInterval && machineInterval > 0
    ? machineInterval
    : (settings.defaultIntervals?.[cycle] ?? DEFAULT_SETTINGS.defaultIntervals[cycle]);
}

/** next due = last done (or commissioning/creation date if never done) + interval */
export function computeNextDue(
  baseline: { lastDoneAt?: Date | null; commissionedAt?: Date | null; createdAt?: Date | null },
  intervalDays: number,
) {
  const start = baseline.lastDoneAt ?? baseline.commissionedAt ?? baseline.createdAt ?? new Date();
  return new Date(start.getTime() + intervalDays * DAY_MS);
}

export type DueState = "overdue" | "due_soon" | "ok";

export function daysLeft(nextDueAt: Date | null | undefined, now = new Date()) {
  if (!nextDueAt) return null;
  return Math.ceil((nextDueAt.getTime() - now.getTime()) / DAY_MS);
}

export function dueState(days: number | null, dueSoonDays: number): DueState {
  if (days === null) return "ok";
  if (days < 0) return "overdue";
  if (days <= dueSoonDays) return "due_soon";
  return "ok";
}

/** A report is needed when the gap since the last same-cycle activity exceeds the threshold. */
export function isReportRequired(
  lastDoneAt: Date | null | undefined,
  now: Date,
  thresholdDays: number,
  forceMajor = false,
  kind: "minor" | "major" = "minor",
) {
  if (forceMajor && kind === "major") return true;
  if (!lastDoneAt) return true; // first ever record always gets a report
  return daysBetween(now, lastDoneAt) > thresholdDays;
}

export const ALL_CYCLES = CYCLE_KEYS;
