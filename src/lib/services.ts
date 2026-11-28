import "server-only";
import { Types } from "mongoose";
import { connectDb } from "./db";
import { Activity, AuditLog, Discharge, Lookup, Machine, Notification, Report, Setting, Team } from "@/models";
import { CYCLE_KEYS, DEFAULT_LOOKUPS, DEFAULT_SETTINGS, cycleMeta, type CycleKey, type LookupKind } from "./constants";
import {
  computeNextDue,
  daysBetween,
  effectiveInterval,
  isReportRequired,
  type SettingsLike,
} from "./cycles";

/* ----------------------------- settings ----------------------------- */
export async function getSettings(): Promise<SettingsLike> {
  await connectDb();
  const s = await Setting.findOneAndUpdate(
    { key: "global" },
    { $setOnInsert: { key: "global", ...DEFAULT_SETTINGS } },
    { upsert: true, returnDocument: "after" },
  ).lean();
  return {
    defaultIntervals: {
      service: s?.defaultIntervals?.service ?? 90,
      check: s?.defaultIntervals?.check ?? 90,
    },
    reportThresholdDays: s?.reportThresholdDays ?? 14,
    guardWindowDays: s?.guardWindowDays ?? 14,
    dueSoonDays: s?.dueSoonDays ?? 14,
  };
}

/* ------------------------------ lookups ------------------------------ */
export async function ensureDefaultLookups() {
  await connectDb();
  for (const [kind, names] of Object.entries(DEFAULT_LOOKUPS)) {
    const count = await Lookup.countDocuments({ kind });
    if (count === 0) await Lookup.insertMany(names.map((name) => ({ kind, name })));
  }
}

export async function getLookupNames(kind: LookupKind): Promise<string[]> {
  await connectDb();
  const rows = await Lookup.find({ kind, active: true }).sort({ name: 1 }).lean();
  return rows.map((r) => r.name);
}

/* --------------------------- cycle recompute --------------------------- */
/** Recalculates nextDueAt for every cycle on a machine document (not saved). */
export function recomputeMachineCycles(
  machine: InstanceType<typeof Machine>,
  settings: SettingsLike,
  only?: CycleKey,
) {
  for (const c of CYCLE_KEYS) {
    if (only && only !== c) continue;
    const state = machine.cycles![c]!;
    const interval = effectiveInterval(state.intervalDays, c, settings);
    state.nextDueAt = computeNextDue(
      {
        lastDoneAt: state.lastDoneAt,
        commissionedAt: machine.commissionedAt,
        createdAt: (machine as unknown as { createdAt?: Date }).createdAt ?? new Date(),
      },
      interval,
    );
  }
}

export async function recomputeAllMachines() {
  await connectDb();
  const settings = await getSettings();
  const machines = await Machine.find({});
  for (const m of machines) {
    recomputeMachineCycles(m, settings);
    await m.save();
  }
}

/* ------------------------------- guard ------------------------------- */
export type GuardWarning =
  | { type: "in_progress"; message: string; activityId: string }
  | { type: "recent"; message: string; activityId: string; daysAgo: number; reportId?: string };

export async function checkGuard(machineId: string, cycle: CycleKey): Promise<GuardWarning[]> {
  await connectDb();
  const settings = await getSettings();
  const warnings: GuardWarning[] = [];
  const label = cycleMeta(cycle).label.toLowerCase();

  const running = await Activity.findOne({
    machine: machineId,
    cycle,
    status: "in_progress",
  })
    .populate<{ team: { name: string } }>("team", "name")
    .lean();
  if (running) {
    warnings.push({
      type: "in_progress",
      activityId: String(running._id),
      message: `A ${label} is already in progress on this machine by ${running.team?.name ?? "another team"}.`,
    });
  }

  const last = await Activity.findOne({ machine: machineId, cycle, status: "completed" })
    .sort({ completedAt: -1 })
    .populate<{ team: { name: string } }>("team", "name")
    .lean();
  if (last?.completedAt) {
    const daysAgo = daysBetween(new Date(), last.completedAt);
    if (daysAgo <= settings.guardWindowDays) {
      const report = await Report.findOne({ activity: last._id }).select("_id").lean();
      warnings.push({
        type: "recent",
        activityId: String(last._id),
        daysAgo,
        reportId: report ? String(report._id) : undefined,
        message: `A ${label} was completed ${daysAgo === 0 ? "today" : `${daysAgo} day${daysAgo === 1 ? "" : "s"} ago`} by ${last.team?.name ?? "another team"}${report ? " (report available)" : ""}.`,
      });
    }
  }
  return warnings;
}

/* ----------------------------- activities ----------------------------- */
type Actor = { id: string; name: string };

export async function audit(actor: Actor, action: string, entity: string, entityId?: string, detail = "") {
  await connectDb();
  await AuditLog.create({ actor: actor.id, actorName: actor.name, action, entity, entityId, detail });
}

export async function notify(
  type: string,
  title: string,
  body = "",
  link = "",
  dedupeKey?: string,
) {
  await connectDb();
  if (dedupeKey) {
    const exists = await Notification.exists({ dedupeKey });
    if (exists) return;
  }
  await Notification.create({ type, title, body, link, dedupeKey });
}

export async function startActivity(
  input: {
    machineId: string;
    cycle: CycleKey;
    kind: "minor" | "major";
    teamId: string;
    notes?: string;
    overrideReason?: string;
  },
  actor: Actor,
) {
  await connectDb();
  const warnings = await checkGuard(input.machineId, input.cycle);
  const override = input.overrideReason?.trim();
  if (warnings.length && !override) {
    await audit(actor, "guard_warning", "machine", input.machineId, `${input.cycle}: ${warnings.map((w) => w.type).join(",")}`);
    return { ok: false as const, needsOverride: true as const, warnings };
  }
  const settings = await getSettings();
  const machine = await Machine.findById(input.machineId);
  if (!machine) return { ok: false as const, error: "Machine not found" };
  const now = new Date();
  const lastDone = machine.cycles?.[input.cycle]?.lastDoneAt ?? null;
  const reportRequired = isReportRequired(lastDone, now, settings.reportThresholdDays);

  const activity = await Activity.create({
    machine: machine._id,
    cycle: input.cycle,
    kind: input.kind,
    team: new Types.ObjectId(input.teamId),
    status: "in_progress",
    startedAt: now,
    notes: input.notes ?? "",
    reportRequired,
    reportStatus: reportRequired ? "pending" : "none",
    overrideReason: override ?? "",
    createdBy: actor.id,
  });

  if (warnings.length) {
    await notify(
      "guard_override",
      `Guard overridden on ${machine.assetTag}`,
      `${actor.name} started a ${cycleMeta(input.cycle).label.toLowerCase()} despite: ${warnings.map((w) => w.message).join(" ")} Reason: ${override}`,
      `/machines/${machine._id}`,
    );
  }
  await audit(actor, "start", "activity", String(activity._id), `${input.cycle} on ${machine.assetTag}`);
  return { ok: true as const, activityId: String(activity._id) };
}

export async function completeActivity(activityId: string, actor: Actor) {
  await connectDb();
  const settings = await getSettings();
  const activity = await Activity.findById(activityId);
  if (!activity) return { ok: false as const, error: "Activity not found" };
  if (activity.status === "completed") return { ok: false as const, error: "Already completed" };
  const machine = await Machine.findById(activity.machine);
  if (!machine) return { ok: false as const, error: "Machine not found" };

  const now = new Date();
  activity.status = "completed";
  activity.completedAt = now;
  await activity.save();

  const state = machine.cycles![activity.cycle as CycleKey]!;
  state.lastDoneAt = now;
  state.lastTeam = activity.team;
  recomputeMachineCycles(machine, settings, activity.cycle as CycleKey);
  await machine.save();

  if (activity.reportRequired && activity.reportStatus === "pending") {
    await notify(
      "report_missing",
      `Report required for ${machine.assetTag}`,
      `The ${cycleMeta(activity.cycle).label.toLowerCase()} is complete. A report is required.`,
      `/reports/new?activity=${activity._id}`,
      `report-missing:${activity._id}`,
    );
  }
  await audit(actor, "complete", "activity", activityId);
  return { ok: true as const };
}

export async function submitReport(
  input: {
    activityId: string;
    summary: string;
    findings?: string;
    partsUsed?: string;
    recommendations?: string;
  },
  actor: Actor,
) {
  await connectDb();
  const activity = await Activity.findById(input.activityId);
  if (!activity) return { ok: false as const, error: "Activity not found" };
  if (activity.status !== "completed") return { ok: false as const, error: "Complete the activity before submitting a report" };
  const existing = await Report.findOne({ activity: activity._id }).select("_id").lean();
  if (existing) return { ok: false as const, error: "A report already exists for this activity" };
  const report = await Report.create({
    activity: activity._id,
    machine: activity.machine,
    cycle: activity.cycle,
    author: actor.id,
    authorName: actor.name,
    summary: input.summary,
    findings: input.findings ?? "",
    partsUsed: input.partsUsed ?? "",
    recommendations: input.recommendations ?? "",
  });
  activity.reportStatus = "submitted";
  await activity.save();
  await audit(actor, "submit", "report", String(report._id));
  return { ok: true as const, reportId: String(report._id) };
}

/* ------------------- notification generation (lazy) ------------------- */
/** Generates overdue / due-soon notifications; de-duplicated per machine+cycle+due date. */
export async function syncDueNotifications() {
  await connectDb();
  const settings = await getSettings();
  const now = new Date();
  const horizon = new Date(now.getTime() + settings.dueSoonDays * 86_400_000);
  const machines = await Machine.find({ retired: false, $or: CYCLE_KEYS.map((c) => ({ [`cycles.${c}.nextDueAt`]: { $lte: horizon } })) }).lean();
  for (const m of machines) {
    for (const c of CYCLE_KEYS) {
      const due = m.cycles?.[c]?.nextDueAt;
      if (!due || due > horizon) continue;
      const overdue = due < now;
      const label = cycleMeta(c).label.toLowerCase();
      await notify(
        overdue ? "overdue" : "due_soon",
        overdue ? `${m.assetTag}: ${label} overdue` : `${m.assetTag}: ${label} due soon`,
        `${m.name} — ${label} ${overdue ? "was due" : "is due"} ${due.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}.`,
        `/machines/${m._id}`,
        `${overdue ? "overdue" : "due_soon"}:${m._id}:${c}:${due.toISOString().slice(0, 10)}`,
      );
    }
  }
}

export async function listTeams() {
  await connectDb();
  return Team.find({ active: true }).sort({ name: 1 }).lean();
}

/* ------------------------------ discharges ------------------------------ */
/** A discharge = an extinguisher was released on a machine. Tags the machine until cleared. */
export async function recordDischarge(
  input: {
    machineId: string;
    occurredAt: Date;
    extinguisherType?: string;
    unitsUsed?: number;
    location?: string;
    cause?: string;
    notes?: string;
  },
  actor: Actor,
) {
  await connectDb();
  const machine = await Machine.findById(input.machineId).select("assetTag name").lean();
  if (!machine) return { ok: false as const, error: "Machine not found" };
  if (input.occurredAt.getTime() > Date.now() + 60_000) return { ok: false as const, error: "The discharge date cannot be in the future." };
  const d = await Discharge.create({
    machine: machine._id,
    occurredAt: input.occurredAt,
    extinguisherType: input.extinguisherType ?? "",
    unitsUsed: input.unitsUsed && input.unitsUsed > 0 ? input.unitsUsed : 1,
    location: input.location ?? "",
    cause: input.cause ?? "",
    notes: input.notes ?? "",
    recordedBy: actor.id,
    recordedByName: actor.name,
  });
  await notify(
    "discharge",
    `${machine.assetTag} discharged`,
    `${actor.name} recorded an extinguisher discharge on ${machine.name}. The machine is tagged "Discharged" until cleared.`,
    `/machines/${machine._id}`,
  );
  await audit(actor, "record", "discharge", String(d._id), machine.assetTag);
  return { ok: true as const, id: String(d._id) };
}

export async function clearDischarge(id: string, note: string, actor: Actor) {
  await connectDb();
  const d = await Discharge.findById(id);
  if (!d) return { ok: false as const, error: "Discharge not found" };
  if (d.clearedAt) return { ok: false as const, error: "Already cleared" };
  d.clearedAt = new Date();
  d.clearedByName = actor.name;
  d.clearNote = note;
  await d.save();
  await audit(actor, "clear", "discharge", id, note);
  return { ok: true as const };
}

let lastDueSync = 0;
/** Generates due/overdue notifications, at most once every 10 minutes per server instance. */
export async function syncDueNotificationsThrottled() {
  const now = Date.now();
  if (now - lastDueSync < 10 * 60_000) return;
  lastDueSync = now;
  await syncDueNotifications();
}
