import "server-only";
import { connectDb } from "./db";
import { Activity, Discharge, Machine } from "@/models";
import { CYCLE_KEYS, type CycleKey } from "./constants";
import { daysLeft, dueState, effectiveInterval, type DueState } from "./cycles";
import { getSettings } from "./services";

export type CycleInfo = {
  cycle: CycleKey;
  intervalDays: number;
  customInterval: boolean;
  lastDoneAt: Date | null;
  lastTeamName: string | null;
  nextDueAt: Date | null;
  daysLeft: number | null;
  state: DueState;
  active: boolean; // an activity of this cycle is currently in progress
};

export type MachineRow = {
  id: string;
  assetTag: string;
  name: string;
  category: string;
  site: string;
  department: string;
  criticality: string;
  retired: boolean;
  cycles: Record<CycleKey, CycleInfo>;
  worstState: DueState;
  /** Discharge tag: a fire suppression system was discharged on this machine. `open` until an admin clears it. */
  discharge: { open: boolean; count: number; lastAt: Date | null };
};

const rank: Record<DueState, number> = { overdue: 2, due_soon: 1, ok: 0 };

/** Machines with computed cycle info (days left, due state, in-progress flags). */
export async function getMachineRows(filter: Record<string, unknown> = {}): Promise<MachineRow[]> {
  await connectDb();
  const settings = await getSettings();
  const machines = await Machine.find(filter)
    .populate(CYCLE_KEYS.map((c) => ({ path: `cycles.${c}.lastTeam`, select: "name" })))
    .sort({ assetTag: 1 })
    .lean();
  const running = await Activity.find({ status: "in_progress", machine: { $in: machines.map((m) => m._id) } })
    .select("machine cycle")
    .lean();
  const runningSet = new Set(running.map((a) => `${a.machine}:${a.cycle}`));
  const dischargeStats = await Discharge.aggregate([
    { $match: { machine: { $in: machines.map((m) => m._id) } } },
    { $group: { _id: "$machine", count: { $sum: 1 }, lastAt: { $max: "$occurredAt" }, open: { $sum: { $cond: [{ $eq: ["$clearedAt", null] }, 1, 0] } } } },
  ]);
  const dischargeBy = new Map(dischargeStats.map((d) => [String(d._id), d]));
  const now = new Date();

  return machines.map((m) => {
    const cycles = {} as Record<CycleKey, CycleInfo>;
    let worst: DueState = "ok";
    for (const c of CYCLE_KEYS) {
      const s = m.cycles?.[c];
      const next = s?.nextDueAt ?? null;
      const dl = daysLeft(next, now);
      const st = dueState(dl, settings.dueSoonDays);
      if (rank[st] > rank[worst]) worst = st;
      cycles[c] = {
        cycle: c,
        intervalDays: effectiveInterval(s?.intervalDays, c, settings),
        customInterval: !!s?.intervalDays,
        lastDoneAt: s?.lastDoneAt ?? null,
        lastTeamName: (s?.lastTeam as unknown as { name?: string } | null)?.name ?? null,
        nextDueAt: next,
        daysLeft: dl,
        state: st,
        active: runningSet.has(`${m._id}:${c}`),
      };
    }
    return {
      id: String(m._id),
      assetTag: m.assetTag,
      name: m.name,
      category: m.category ?? "",
      site: m.site ?? "",
      department: m.department ?? "",
      criticality: m.criticality ?? "medium",
      retired: !!m.retired,
      cycles,
      worstState: worst,
      discharge: {
        open: (dischargeBy.get(String(m._id))?.open ?? 0) > 0,
        count: dischargeBy.get(String(m._id))?.count ?? 0,
        lastAt: dischargeBy.get(String(m._id))?.lastAt ?? null,
      },
    };
  });
}
