import { notFound } from "next/navigation";
import mongoose from "mongoose";
import { connectDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { createUserAction } from "@/app/actions";
import { ActionForm } from "@/components/ActionForm";
import { RoleSelect } from "@/components/RoleSelect";
import { Card, Field, PageHeader, Table, td, th } from "@/components/ui";
import { fmtDate } from "@/components/cycle";
import { ROLES } from "@/lib/constants";

export default async function UsersPage() {
  const me = await requireUser();
  if (me.role !== "superadmin") notFound();
  await connectDb();
  const users = await mongoose.connection.collection("user").find({}).sort({ createdAt: 1 }).toArray();

  return (
    <>
      <PageHeader title="Users" subtitle="New users are view-only by default. Promote them to admin to let them manage machines and activities." />
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <Card className="!p-0">
          <Table>
            <thead><tr><th className={th}>Name</th><th className={th}>Email</th><th className={th}>Role</th><th className={th}>Created</th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={String(u._id)}>
                  <td className={td}>{u.name}</td>
                  <td className={td}>{u.email}</td>
                  <td className={td}><RoleSelect userId={String(u._id)} role={u.role ?? "viewer"} disabled={String(u._id) === me.id} /></td>
                  <td className={td}>{fmtDate(u.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
        <Card title="Add user" className="h-fit">
          <ActionForm action={createUserAction} submitLabel="Create user">
            <Field label="Name"><input name="name" required /></Field>
            <Field label="Email"><input name="email" type="email" required /></Field>
            <Field label="Temporary password" hint="At least 8 characters. Share it with the user securely."><input name="password" type="password" minLength={8} required autoComplete="new-password" /></Field>
            <Field label="Role">
              <select name="role" defaultValue="viewer" className="capitalize">{ROLES.map((r) => <option key={r}>{r}</option>)}</select>
            </Field>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
