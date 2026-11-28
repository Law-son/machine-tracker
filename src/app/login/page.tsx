"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { APP_NAME } from "@/lib/constants";
import { btn, Field } from "@/components/ui";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useHydrated } from "@/lib/use-hydrated";

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // Enabled only once the page is interactive, so a click/Enter before hydration can't
  // fall back to a native submit that would put the password in the URL.
  const ready = useHydrated();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const fd = new FormData(e.currentTarget);
    const { error } = await authClient.signIn.email({
      email: String(fd.get("email")),
      password: String(fd.get("password")),
    });
    setBusy(false);
    if (error) return setError(error.message || "Invalid email or password");
    router.replace("/");
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <ThemeToggle className="absolute right-4 top-4" />
      <form method="post" onSubmit={onSubmit} className="w-full max-w-sm space-y-4 rounded-2xl border border-border bg-surface p-6 shadow-sm">
        <div>
          <h1 className="text-xl font-semibold">{APP_NAME}</h1>
          <p className="text-sm text-muted">Sign in to continue</p>
        </div>
        <Field label="Email">
          <input name="email" type="email" required autoComplete="email" />
        </Field>
        <Field label="Password">
          <input name="password" type="password" required autoComplete="current-password" />
        </Field>
        {error && <p className="text-sm text-bad" role="alert">{error}</p>}
        <button className={btn.primary + " w-full"} disabled={busy || !ready}>{busy ? "Signing in…" : "Sign in"}</button>
        <p className="text-xs text-muted">Accounts are created by a superadmin.</p>
      </form>
    </main>
  );
}
