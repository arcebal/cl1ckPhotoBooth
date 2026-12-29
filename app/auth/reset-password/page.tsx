"use client";

import Link from "next/link";
import { useState } from "react";
import { CameraIcon, Snowflake } from "@/components/icons";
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
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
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
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#f6f0e5] px-5 text-[#173f31]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-2 bg-[repeating-linear-gradient(90deg,#b11f2a_0_46px,#f6f0e5_46px_58px,#1d6048_58px_104px,#f6f0e5_104px_116px)]" />
      <Snowflake className="pointer-events-none absolute -right-12 bottom-8 h-52 w-52 text-[#b11f2a]/7" />

      <div className="relative z-10 w-full max-w-sm rounded-3xl border border-[#d9cfbe] bg-[#fffdf8] p-6 shadow-[0_24px_60px_rgba(58,60,42,.15)]">
        <Link href="/" className="mb-4 flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-[#b3212d] text-[#fffaf1]">
            <CameraIcon className="h-4 w-4" />
          </span>
          <span className="font-display text-xl font-bold tracking-[-0.03em]">cl1ck</span>
        </Link>

        {done ? (
          <div className="space-y-4">
            <h1 className="font-display text-2xl font-bold">Password updated</h1>
            <p className="text-xs leading-5 text-[#5b6b60]">
              Your new password is saved. You can head back to the photo booth now.
            </p>
            <Link
              href="/"
              className="block w-full rounded-xl bg-[#1d6048] py-2.5 text-center text-xs font-extrabold text-white transition hover:bg-[#174f39]"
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
              minLength={6}
              autoComplete="new-password"
              placeholder="New password (min 6 chars)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-[#d9cfbe] bg-white px-3 py-2.5 text-xs outline-none focus:border-[#1d6048]"
            />
            <input
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              placeholder="Confirm new password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="w-full rounded-xl border border-[#d9cfbe] bg-white px-3 py-2.5 text-xs outline-none focus:border-[#1d6048]"
            />
            {error && (
              <p role="alert" className="rounded-lg bg-[#b3212d]/10 px-2.5 py-1.5 text-[11px] text-[#8f1822]">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-[#b3212d] py-2.5 text-xs font-extrabold text-white transition hover:bg-[#9e1924] disabled:opacity-50"
            >
              {busy ? "Saving..." : "Save password"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
