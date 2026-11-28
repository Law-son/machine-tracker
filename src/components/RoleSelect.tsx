"use client";
import { useTransition } from "react";
import { setUserRole } from "@/app/actions";
import { ROLES } from "@/lib/constants";

export function RoleSelect({ userId, role, disabled }: { userId: string; role: string; disabled?: boolean }) {
  const [pending, start] = useTransition();
  return (
    <select
      className="!w-auto capitalize"
      defaultValue={role}
      disabled={disabled || pending}
      onChange={(e) => start(() => setUserRole(userId, e.target.value))}
    >
      {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
    </select>
  );
}
