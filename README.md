# Machine Tracker

Tracks mining machines through two recurring **cycles** — **Service** and **Check** — and records
**Discharge** incidents (a fire extinguisher was released on a machine). It warns teams before they
duplicate work someone else just did.

## Run it

```powershell
docker compose up -d          # MongoDB on :27017
copy .env.example .env.local  # then set BETTER_AUTH_SECRET and the seed superadmin
npm install
npm run seed -- --demo        # lookups, settings, superadmin (+ optional demo machines)
# npm run seed -- --reset --demo  # wipe app data (users kept) and re-seed
npm run dev                   # http://localhost:3000
```

## Deploy to Vercel

1. Push this repo to GitHub and import it in Vercel (framework: Next.js, defaults are fine).
2. Add these environment variables (Project Settings → Environment Variables) for Production and Preview:

| Variable | Value |
| --- | --- |
| `MONGODB_URI` | Your MongoDB connection string (Atlas) ending in `/ims` |
| `BETTER_AUTH_SECRET` | A new random 32+ byte secret: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `BETTER_AUTH_URL` | *Optional.* Only for a custom domain, e.g. `https://tracker.example.com`. The Vercel production URL is detected automatically. |

3. In MongoDB Atlas → Network Access, allow connections from anywhere (`0.0.0.0/0`): Vercel's IP addresses are not fixed.
4. Seed the database once from your machine (it needs the same `MONGODB_URI` in `.env.local`):
   `npm run seed` creates the default lists, settings and the first superadmin
   (set `SEED_SUPERADMIN_EMAIL` / `SEED_SUPERADMIN_PASSWORD` first; avoid `#` in the password).
   Add `-- --demo` for sample machines, or `-- --reset` to wipe app data first.
5. Optional: pick the Vercel Function Region closest to your Atlas cluster (Settings → Functions).

## How it works

- **Roles:** `viewer` (default, read-only) · `admin` (manage machines, teams, activities, reports, settings) ·
  `superadmin` (also creates users and changes roles). Public sign-up is disabled.
- **Cycles:** every machine has a Service cycle and a Check cycle, default 90 days (Settings). Both can
  run on a machine at the same time. Admins can override the length per machine.
  Next due = last done + cycle length.
- **Discharge** is not a cycle. It is recorded when it happens (date, extinguisher type, units, where,
  cause) and tags the machine **Discharged** until an admin clears it after inspection.
- **Duplicate guard:** starting an activity warns if the same cycle is already in progress, or was
  completed within the warning window (default 14 days). Proceeding needs a reason, which is logged
  and raised as a notification. Warn-only, never blocking.
- **Reports:** required when the gap since the last activity of the same cycle exceeds the
  threshold (default 14 days), otherwise not needed.
- **Admin-managed lists:** categories, makes, sites, departments, team types and extinguisher types (Settings).
- **Notifications:** in-app (overdue, due soon, missing reports, guard overrides, discharges).

## Code map

| Path | What |
| --- | --- |
| `src/lib/constants.ts` | Cycle names/labels (rename "Cycles" here), roles, default lookups and settings |
| `src/lib/cycles.ts` | Pure due-date, days-left and report-rule logic |
| `src/lib/services.ts` | Guard, start/complete activity, reports, notifications |
| `src/app/actions.ts` | Server actions (all writes; role-checked) |
| `src/models/index.ts` | Mongoose models |
| `scripts/seed.ts` | Seeding |
