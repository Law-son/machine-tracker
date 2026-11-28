import { connectDb } from "@/lib/db";
import { Activity, Team } from "@/models";
import { getLookupNames } from "@/lib/services";
import { canWrite, requireUser } from "@/lib/session";
import { saveTeam } from "@/app/actions";
import { ActionForm } from "@/components/ActionForm";
import { TeamToggle } from "@/components/TeamToggle";
import { Badge, Card, Empty, Field, PageHeader } from "@/components/ui";

export default async function TeamsPage() {
  const user = await requireUser();
  await connectDb();
  const [teams, types, counts] = await Promise.all([
    Team.find().sort({ active: -1, name: 1 }).lean(),
    getLookupNames("teamType"),
    Activity.aggregate([{ $match: { status: "completed" } }, { $group: { _id: "$team", n: { $sum: 1 } } }]),
  ]);
  const done = new Map(counts.map((c) => [String(c._id), c.n as number]));
  const write = canWrite(user.role);

  return (
    <>
      <PageHeader title="Teams" subtitle="The crews that carry out servicing and checks." />
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-3">
          {teams.length === 0 && <Card><Empty>No teams yet.</Empty></Card>}
          {teams.map((t) => (
            <Card key={String(t._id)}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 font-medium">{t.name} {!t.active && <Badge>Inactive</Badge>}</div>
                  <div className="text-sm text-muted">{[t.type, t.lead && `Lead: ${t.lead}`].filter(Boolean).join(" · ") || "—"}</div>
                  {t.members?.length > 0 && <div className="mt-1 text-sm">{t.members.join(", ")}</div>}
                  <div className="mt-1 text-xs text-muted">{done.get(String(t._id)) ?? 0} activities completed</div>
                </div>
                {write && <TeamToggle id={String(t._id)} active={t.active} />}
              </div>
            </Card>
          ))}
        </div>
        {write && (
          <Card title="Add team" className="h-fit">
            <ActionForm action={saveTeam} submitLabel="Add team">
              <Field label="Name *"><input name="name" required /></Field>
              <Field label="Type">
                <select name="type" defaultValue=""><option value="">Select type…</option>{types.map((t) => <option key={t}>{t}</option>)}</select>
              </Field>
              <Field label="Team lead"><input name="lead" /></Field>
              <Field label="Members" hint="Comma or line separated"><textarea name="members" rows={3} /></Field>
            </ActionForm>
          </Card>
        )}
      </div>
    </>
  );
}
