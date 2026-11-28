/* eslint-disable @typescript-eslint/no-explicit-any */
// Usage: npm run seed            -> lookups, settings, superadmin
//        npm run seed -- --demo  -> also demo teams, machines and activity history
//        npm run seed -- --reset -> first wipe machines/teams/activities/reports/discharges/
//                                   notifications/settings (users are kept), then seed
import { config } from "dotenv";
config({ path: ".env.local" });

async function main() {
  const { default: mongoose } = await import("mongoose");
  const { auth } = await import("../src/lib/auth");
  const { Activity, Discharge, Lookup, Machine, Notification, Setting, Team, Report, AuditLog } = await import("../src/models");
  const { DEFAULT_LOOKUPS, DEFAULT_SETTINGS, CYCLE_KEYS } = await import("../src/lib/constants");
  const { computeNextDue, effectiveInterval } = await import("../src/lib/cycles");

  await mongoose.connect(process.env.MONGODB_URI!);

  if (process.argv.includes("--reset")) {
    for (const m of [Activity, Discharge, Machine, Notification, Setting, Team, Report, AuditLog] as any[]) await m.deleteMany({});
    await Lookup.deleteMany({ kind: { $in: ["extinguisherType"] } }); // re-seeded below; other lists kept
    console.log("- reset app data (users kept)");
  }

  for (const [kind, names] of Object.entries(DEFAULT_LOOKUPS)) {
    if ((await Lookup.countDocuments({ kind })) === 0) {
      await Lookup.insertMany(names.map((name) => ({ kind, name })));
      console.log(`+ lookups: ${kind}`);
    }
  }
  await Setting.updateOne({ key: "global" }, { $setOnInsert: { key: "global", ...DEFAULT_SETTINGS } }, { upsert: true });

  const email = process.env.SEED_SUPERADMIN_EMAIL!;
  const users = mongoose.connection.collection("user");
  if (!(await users.findOne({ email: email.toLowerCase() }))) {
    await (auth.api as any).createUser({
      body: {
        email,
        password: process.env.SEED_SUPERADMIN_PASSWORD!,
        name: process.env.SEED_SUPERADMIN_NAME || "Super Admin",
        role: "superadmin",
      },
    });
    console.log(`+ superadmin ${email}`);
  } else {
    console.log(`= superadmin ${email} exists`);
  }

  if (process.argv.includes("--demo") && (await Machine.countDocuments()) === 0) {
    const settings = { defaultIntervals: DEFAULT_SETTINGS.defaultIntervals } as any;
    const teams = await Team.insertMany([
      { name: "Alpha Mechanical", type: "Mechanical", lead: "K. Mensah", members: ["K. Mensah", "A. Owusu"] },
      { name: "Bravo Electrical", type: "Electrical", lead: "E. Boateng", members: ["E. Boateng", "R. Adjei"] },
      { name: "Inspection Crew", type: "Inspection", lead: "S. Addo", members: ["S. Addo"] },
    ]);
    const cats = DEFAULT_LOOKUPS.category.slice(0, 8);
    const day = 86_400_000;
    const now = Date.now();
    const rnd = (n: number) => Math.floor(Math.random() * n);

    for (let i = 1; i <= 30; i++) {
      const m = new Machine({
        assetTag: `MC-${String(i).padStart(3, "0")}`,
        name: `${cats[i % cats.length]} ${i}`,
        category: cats[i % cats.length],
        make: DEFAULT_LOOKUPS.make[i % DEFAULT_LOOKUPS.make.length],
        model: `X${100 + i}`,
        serialNumber: `SN${10000 + i * 7}`,
        year: 2015 + (i % 9),
        site: DEFAULT_LOOKUPS.site[i % DEFAULT_LOOKUPS.site.length],
        department: DEFAULT_LOOKUPS.department[i % DEFAULT_LOOKUPS.department.length],
        criticality: (["low", "medium", "high"] as const)[i % 3],
        commissionedAt: new Date(now - (400 + rnd(600)) * day),
      });
      if (i % 7 === 0) m.cycles!.check!.intervalDays = 60; // a few per-machine overrides
      await m.save();

      for (const cycle of CYCLE_KEYS) {
        // Give each machine a history of 1-3 completed activities, last one 1-110 days ago
        const count = 1 + rnd(3);
        let last: Date | null = null;
        for (let k = count - 1; k >= 0; k--) {
          const completedAt = new Date(now - (1 + rnd(110) + k * 90) * day);
          const team = teams[rnd(teams.length)];
          const prev: Date | null = last;
          const a = await Activity.create({
            machine: m._id, cycle, kind: rnd(4) === 0 ? "major" : "minor", team: team._id,
            status: "completed", startedAt: new Date(completedAt.getTime() - day), completedAt,
            reportRequired: !prev || completedAt.getTime() - prev.getTime() > 14 * day,
            reportStatus: "none", createdBy: "seed",
          });
          if (a.reportRequired) {
            await Report.create({
              activity: a._id, machine: m._id, cycle, author: "seed", authorName: "Seed",
              summary: `${cycle} completed, no major issues found.`,
              createdAt: new Date(completedAt.getTime() + (1 + rnd(3)) * day), // realistic turnaround
            });
            a.reportStatus = "submitted";
            await a.save();
          }
          if (!last || completedAt > last) {
            last = completedAt;
            m.cycles![cycle]!.lastDoneAt = completedAt;
            m.cycles![cycle]!.lastTeam = team._id as any;
          }
        }
        const st = m.cycles![cycle]!;
        st.nextDueAt = computeNextDue({ lastDoneAt: st.lastDoneAt, commissionedAt: m.commissionedAt }, effectiveInterval(st.intervalDays, cycle, settings));
      }
      // a few in-progress activities
      if (i % 6 === 0) {
        await Activity.create({
          machine: m._id, cycle: CYCLE_KEYS[i % CYCLE_KEYS.length], kind: "minor", team: teams[i % teams.length]._id,
          status: "in_progress", startedAt: new Date(now - day), reportRequired: false, createdBy: "seed",
        });
      }
      await m.save();
    }
    // a few discharge incidents: two still tagged, one cleared
    const some = await Machine.find().limit(12).lean();
    const types = DEFAULT_LOOKUPS.extinguisherType;
    await Discharge.insertMany([
      { machine: some[2]._id, occurredAt: new Date(now - 4 * day), extinguisherType: types[0], unitsUsed: 2, location: "Engine bay", cause: "Hydraulic hose leak", recordedBy: "seed", recordedByName: "Seed" },
      { machine: some[7]._id, occurredAt: new Date(now - 12 * day), extinguisherType: types[1], unitsUsed: 1, location: "Cab electrics", cause: "Wiring short", recordedBy: "seed", recordedByName: "Seed" },
      { machine: some[10]._id, occurredAt: new Date(now - 60 * day), extinguisherType: types[0], unitsUsed: 1, location: "Exhaust", cause: "Overheated exhaust", recordedBy: "seed", recordedByName: "Seed", clearedAt: new Date(now - 50 * day), clearedByName: "Seed", clearNote: "Inspection passed" },
    ]);
    console.log("+ demo data: 30 machines, 3 teams, 3 discharges");
  }

  await mongoose.disconnect();
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
