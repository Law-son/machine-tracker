"use server";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ObjectId } from "mongodb";
import mongoose from "mongoose";
import { connectDb } from "@/lib/db";
import { auth } from "@/lib/auth";
import { requireRole, requireUser } from "@/lib/session";
import { Lookup, Machine, Notification, Setting, Team } from "@/models";
import {
  audit,
  clearDischarge,
  completeActivity,
  getSettings,
  recomputeAllMachines,
  recordDischarge,
  recomputeMachineCycles,
  startActivity,
  submitReport,
  type GuardWarning,
} from "@/lib/services";
import { CYCLE_KEYS, CRITICALITY, LOOKUP_KINDS, ROLES, type CycleKey } from "@/lib/constants";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const num = (fd: FormData, k: string) => {
  const v = str(fd, k);
  return v === "" ? null : Number(v);
};
const date = (fd: FormData, k: string) => {
  const v = str(fd, k);
  return v ? new Date(v) : undefined;
};

export type ActionState = { ok?: boolean; error?: string; message?: string };

/* ============================== machines ============================== */
export async function saveMachine(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole("admin");
  await connectDb();
  const id = str(fd, "id");
  const assetTag = str(fd, "assetTag");
  const name = str(fd, "name");
  if (!assetTag || !name) return { error: "Asset tag and name are required." };
  const crit = str(fd, "criticality");

  const machine = id ? await Machine.findById(id) : new Machine();
  if (!machine) return { error: "Machine not found." };
  const dupe = await Machine.findOne({ assetTag, _id: { $ne: machine._id } }).select("_id").lean();
  if (dupe) return { error: `Asset tag "${assetTag}" is already in use.` };

  Object.assign(machine, {
    assetTag,
    name,
    category: str(fd, "category"),
    make: str(fd, "make"),
    model: str(fd, "model"),
    serialNumber: str(fd, "serialNumber"),
    year: num(fd, "year") ?? undefined,
    site: str(fd, "site"),
    department: str(fd, "department"),
    criticality: (CRITICALITY as readonly string[]).includes(crit) ? crit : "medium",
    commissionedAt: date(fd, "commissionedAt"),
    meterReading: num(fd, "meterReading") ?? undefined,
    notes: str(fd, "notes"),
    retired: fd.get("retired") === "on",
  });
  for (const c of CYCLE_KEYS) {
    const v = num(fd, `interval_${c}`);
    if (v !== null && (!Number.isInteger(v) || v < 1)) return { error: "Cycle lengths must be whole days (1 or more)." };
    machine.cycles![c]!.intervalDays = v;
  }
  recomputeMachineCycles(machine, await getSettings());
  await machine.save();
  await audit(user, id ? "update" : "create", "machine", String(machine._id), assetTag);
  revalidatePath("/", "layout");
  if (!id) redirect(`/machines/${machine._id}`);
  return { ok: true, message: "Machine saved." };
}

/* =============================== teams =============================== */
export async function saveTeam(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole("admin");
  await connectDb();
  const id = str(fd, "id");
  const name = str(fd, "name");
  if (!name) return { error: "Team name is required." };
  const members = str(fd, "members").split(/[\n,]/).map((s) => s.trim()).filter(Boolean);
  const data = { name, type: str(fd, "type"), lead: str(fd, "lead"), members };
  try {
    const t = id ? await Team.findByIdAndUpdate(id, data, { returnDocument: "after" }) : await Team.create(data);
    await audit(user, id ? "update" : "create", "team", String(t?._id), name);
  } catch (e: any) {
    return { error: e?.code === 11000 ? "A team with that name already exists." : "Could not save team." };
  }
  revalidatePath("/teams");
  return { ok: true, message: "Team saved." };
}

export async function toggleTeam(id: string) {
  await requireRole("admin");
  await connectDb();
  const t = await Team.findById(id);
  if (t) {
    t.active = !t.active;
    await t.save();
  }
  revalidatePath("/teams");
}

/* ============================= activities ============================= */
export type StartState = ActionState & { needsOverride?: boolean; warnings?: GuardWarning[]; activityId?: string };

export async function startActivityAction(_prev: StartState, fd: FormData): Promise<StartState> {
  const user = await requireRole("admin");
  const cycle = str(fd, "cycle") as CycleKey;
  if (!CYCLE_KEYS.includes(cycle)) return { error: "Choose a cycle." };
  if (!str(fd, "machineId")) return { error: "Choose a machine." };
  if (!str(fd, "teamId")) return { error: "Choose the team doing the work." };
  const res = await startActivity(
    {
      machineId: str(fd, "machineId"),
      cycle,
      kind: str(fd, "kind") === "major" ? "major" : "minor",
      teamId: str(fd, "teamId"),
      notes: str(fd, "notes"),
      overrideReason: str(fd, "overrideReason"),
    },
    user,
  );
  revalidatePath("/", "layout");
  if (!res.ok) return "needsOverride" in res ? { needsOverride: true, warnings: res.warnings } : { error: res.error };
  return { ok: true, activityId: res.activityId, message: "Activity started." };
}

export async function completeActivityAction(activityId: string) {
  const user = await requireRole("admin");
  await completeActivity(activityId, user);
  revalidatePath("/", "layout");
}

export async function cancelActivityAction(activityId: string) {
  const user = await requireRole("admin");
  await connectDb();
  const { Activity } = await import("@/models");
  await Activity.updateOne({ _id: activityId, status: { $ne: "completed" } }, { status: "cancelled" });
  await audit(user, "cancel", "activity", activityId);
  revalidatePath("/", "layout");
}

export async function submitReportAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole("admin");
  const summary = str(fd, "summary");
  if (!summary) return { error: "A summary is required." };
  const res = await submitReport(
    {
      activityId: str(fd, "activityId"),
      summary,
      findings: str(fd, "findings"),
      partsUsed: str(fd, "partsUsed"),
      recommendations: str(fd, "recommendations"),
    },
    user,
  );
  revalidatePath("/", "layout");
  if (!res.ok) return { error: res.error };
  redirect(`/reports/${res.reportId}`);
}

/* ============================= discharges ============================= */
export async function recordDischargeAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole("admin");
  const machineId = str(fd, "machineId");
  const occurredAt = date(fd, "occurredAt");
  if (!machineId) return { error: "Choose the machine." };
  if (!occurredAt || Number.isNaN(occurredAt.getTime())) return { error: "Enter the date of the discharge." };
  const units = num(fd, "unitsUsed");
  if (units !== null && (!Number.isInteger(units) || units < 1)) return { error: "Units used must be a whole number (1 or more)." };
  const res = await recordDischarge(
    {
      machineId,
      occurredAt,
      extinguisherType: str(fd, "extinguisherType"),
      unitsUsed: units ?? 1,
      location: str(fd, "location"),
      cause: str(fd, "cause"),
      notes: str(fd, "notes"),
    },
    user,
  );
  revalidatePath("/", "layout");
  if (!res.ok) return { error: res.error };
  return { ok: true, message: "Discharge recorded. The machine is now tagged Discharged." };
}

export async function clearDischargeAction(id: string, note: string) {
  const user = await requireRole("admin");
  await clearDischarge(id, note.trim(), user);
  revalidatePath("/", "layout");
}

/* ============================== settings ============================== */
export async function saveSettings(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole("admin");
  await connectDb();
  const n = (k: string) => Number(str(fd, k));
  const vals = {
    service: n("interval_service"),
    check: n("interval_check"),
    reportThresholdDays: n("reportThresholdDays"),
    guardWindowDays: n("guardWindowDays"),
    dueSoonDays: n("dueSoonDays"),
  };
  if (Object.values(vals).some((v) => !Number.isInteger(v) || v < 1)) return { error: "All values must be whole days (1 or more)." };
  await Setting.updateOne(
    { key: "global" },
    {
      $set: {
        "defaultIntervals.service": vals.service,
        "defaultIntervals.check": vals.check,
        reportThresholdDays: vals.reportThresholdDays,
        guardWindowDays: vals.guardWindowDays,
        dueSoonDays: vals.dueSoonDays,
      },
    },
    { upsert: true },
  );
  await recomputeAllMachines(); // machines without a custom length follow the new default
  await audit(user, "update", "settings", "global", JSON.stringify(vals));
  revalidatePath("/", "layout");
  return { ok: true, message: "Settings saved. Due dates were recalculated." };
}

export async function addLookup(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole("admin");
  await connectDb();
  const kind = str(fd, "kind");
  const name = str(fd, "name");
  if (!LOOKUP_KINDS.some((k) => k.key === kind) || !name) return { error: "Enter a name." };
  try {
    await Lookup.updateOne({ kind, name }, { $set: { active: true } }, { upsert: true });
  } catch {
    return { error: "Could not add." };
  }
  await audit(user, "add", "lookup", kind, name);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function removeLookup(id: string) {
  const user = await requireRole("admin");
  await connectDb();
  const l = await Lookup.findByIdAndUpdate(id, { active: false });
  await audit(user, "remove", "lookup", id, l?.name);
  revalidatePath("/", "layout");
}

/* ============================== users ============================== */
export async function createUserAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireRole("superadmin");
  const email = str(fd, "email");
  const name = str(fd, "name");
  const password = str(fd, "password");
  const role = str(fd, "role") || "viewer";
  if (!email || !name) return { error: "Name and email are required." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  if (!(ROLES as readonly string[]).includes(role)) return { error: "Invalid role." };
  try {
    await (auth.api as any).createUser({ body: { email, name, password, role } });
  } catch (e: any) {
    return { error: e?.body?.message || "Could not create the user (is the email already used?)." };
  }
  await audit(actor, "create", "user", email, role);
  revalidatePath("/users");
  return { ok: true, message: `Created ${email} as ${role}.` };
}

export async function setUserRole(userId: string, role: string) {
  const actor = await requireRole("superadmin");
  if (!(ROLES as readonly string[]).includes(role)) throw new Error("Invalid role");
  if (userId === actor.id) throw new Error("You cannot change your own role.");
  await connectDb();
  await mongoose.connection.collection("user").updateOne({ _id: new ObjectId(userId) } as any, { $set: { role } });
  await audit(actor, "set-role", "user", userId, role);
  revalidatePath("/users");
}

/* ========================== notifications ========================== */
export async function markAllRead() {
  const user = await requireUser();
  await connectDb();
  await Notification.updateMany({ readBy: { $ne: user.id } }, { $addToSet: { readBy: user.id } });
  revalidatePath("/", "layout");
}
