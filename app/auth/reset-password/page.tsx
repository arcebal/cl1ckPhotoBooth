"use client";

import Link from "next/link";
import { useState } from "react";
import { Snowflake } from "@/components/icons";
import { supabaseClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    const client = supabaseClient();
    if (!client) {
      setError("Supabase is not configured.");
      return;
    }

    setBusy(true);
    try {
      const { error: updateError } = await client.auth.updateUser({ password });
      if (updateError) throw updateError;
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[var(--t-bg)] px-5 text-[var(--t-text)]">
      <div className="theme-stripe pointer-events-none absolute inset-x-0 top-0 h-2" />
      <Snowflake className="pointer-events-none absolute -right-12 bottom-8 h-52 w-52 text-[var(--t-primary)]/10" />

      <div className="relative z-10 w-full max-w-sm rounded-3xl border border-[var(--t-card-border)] bg-[#fffdf8] p-6 shadow-[0_24px_60px_rgba(58,60,42,.15)]">
        <Link href="/" className="mb-4 flex items-center">
          <img
            src="/cl1ck-logo.png"
            alt="cl1ck"
            className="h-9 w-auto object-contain"
          />
        </Link>

        {done ? (
          <div className="space-y-4">
            <h1 className="font-display text-2xl font-bold">Password updated</h1>
            <p className="text-xs leading-5 text-[#5b6b60]">
              Your new password is saved. You can head back to the photo booth now.
            </p>
            <Link
              href="/"
              className="block w-full rounded-xl bg-[var(--t-secondary)] py-2.5 text-center text-xs font-extrabold text-white transition hover:bg-[var(--t-secondary)]"
            >
              Back to cl1ck
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <h1 className="font-display text-2xl font-bold">Set a new password</h1>
            <p className="text-xs text-[#5b6b60]">Choose a new password for your cl1ck account.</p>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="New password (min 8 chars)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-[var(--t-card-border)] bg-white px-3 py-2.5 text-xs outline-none focus:border-[var(--t-secondary)]"
            />
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="Confirm new password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="w-full rounded-xl border border-[var(--t-card-border)] bg-white px-3 py-2.5 text-xs outline-none focus:border-[var(--t-secondary)]"
            />
            {error && (
              <p role="alert" className="rounded-lg bg-[var(--t-primary)]/10 px-2.5 py-1.5 text-[11px] text-[#8f1822]">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-[var(--t-primary)] py-2.5 text-xs font-extrabold text-white transition hover:bg-[var(--t-primary)] disabled:opacity-50"
            >
              {busy ? "Saving..." : "Save password"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
