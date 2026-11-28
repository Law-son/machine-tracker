import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import type { Role } from "./constants";

export type SessionUser = { id: string; name: string; email: string; role: Role };

export async function getUser(): Promise<SessionUser | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const u = session.user as { id: string; name: string; email: string; role?: string };
  return { id: u.id, name: u.name, email: u.email, role: (u.role as Role) || "viewer" };
}

/** Redirects to /login when signed out. */
export async function requireUser() {
  const user = await getUser();
  if (!user) redirect("/login");
  return user;
}

export function canWrite(role: Role) {
  return role === "admin" || role === "superadmin";
}

/** For server actions: throws if the caller lacks the role. */
export async function requireRole(min: "admin" | "superadmin") {
  const user = await requireUser();
  const ok = min === "admin" ? canWrite(user.role) : user.role === "superadmin";
  if (!ok) throw new Error("You do not have permission to do that.");
  return user;
}
