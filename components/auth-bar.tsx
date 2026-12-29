"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabaseClient } from "@/lib/supabase/client";

export function AuthBar() {
  const [user, setUser] = useState<User | null>(null);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "error" | "info"; text: string } | null>(null);

  const client = supabaseClient();

  useEffect(() => {
    if (!client) return;
    let active = true;

    client.auth.getUser().then(({ data }) => {
      if (active) setUser(data.user ?? null);
    });

    const { data: subscription } = client.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, [client]);

  if (!client) {
    return null;
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!client || busy) return;
    setBusy(true);
    setMessage(null);
    try {
      if (mode === "forgot") {
        const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/auth/callback?next=/auth/reset-password`,
        });
        if (error) throw error;
        setMessage({
          kind: "info",
          text: "Reset link sent! Check your email inbox.",
        });
      } else if (mode === "signup") {
        const { error } = await client.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
        });
        if (error) throw error;
        setMessage({ kind: "info", text: "Check your email to confirm your account." });
      } else {
        const { error } = await client.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        setOpen(false);
        setPassword("");
      }
    } catch (err) {
      setMessage({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not sign in. Please try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    if (!client) return;
    await client.auth.signOut();
    setUser(null);
  }

  if (user) {
    return (
      <div className="flex items-center gap-2">
        <Link
          href="/my-strips"
          className="rounded-full border border-[#d9cfbe] bg-white/60 px-3.5 py-1.5 text-xs font-bold text-[#173f31] transition hover:border-[#aab5a8] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d6048]"
        >
          My strips
        </Link>
        <span className="hidden max-w-[160px] truncate rounded-full border border-[#d9cfbe] bg-white/55 px-3 py-1.5 text-[11px] font-semibold text-[#324f40] sm:inline-block">
          {user.email}
        </span>
        <button
          type="button"
          onClick={handleSignOut}
          className="rounded-full border border-[#d9cfbe] bg-white/60 px-3.5 py-1.5 text-xs font-bold text-[#173f31] transition hover:border-[#aab5a8] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d6048]"
        >
          Sign out
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          setMessage(null);
          setOpen((v) => !v);
        }}
        className="rounded-full border border-[#1d6048] bg-[#1d6048] px-4 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#174f39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d6048] focus-visible:ring-offset-2 focus-visible:ring-offset-[#f6f0e5]"
      >
        Sign in
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Account sign in"
          className="absolute right-0 top-11 z-50 w-72 rounded-2xl border border-[#d9cfbe] bg-[#fffdf8] p-4 shadow-[0_20px_50px_rgba(58,60,42,.18)]"
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#173f31]">
              {mode === "signin"
                ? "Welcome back"
                : mode === "signup"
                  ? "Create account"
                  : "Reset password"}
            </h2>
            <button
              type="button"
              aria-label="Close"
              onClick={() => setOpen(false)}
              className="grid h-6 w-6 place-items-center rounded-full text-sm font-bold text-[#5b6b60] hover:bg-[#f1eadc]"
            >
              ×
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-2.5">
            <input
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-[#d9cfbe] bg-white px-3 py-2 text-xs text-[#173f31] outline-none focus:border-[#1d6048]"
            />
            {mode !== "forgot" && (
              <input
                type="password"
                required
                minLength={6}
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                placeholder="Password (min 6 chars)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-[#d9cfbe] bg-white px-3 py-2 text-xs text-[#173f31] outline-none focus:border-[#1d6048]"
              />
            )}

            {message && (
              <p
                role={message.kind === "error" ? "alert" : "status"}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium ${
                  message.kind === "error"
                    ? "bg-[#b3212d]/10 text-[#8f1822]"
                    : "bg-[#1d6048]/10 text-[#173f31]"
                }`}
              >
                {message.text}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-[#b3212d] py-2 text-xs font-extrabold text-white transition hover:bg-[#9e1924] disabled:opacity-50"
            >
              {busy
                ? "Working..."
                : mode === "signin"
                  ? "Sign in"
                  : mode === "signup"
                    ? "Create account"
                    : "Send reset link"}
            </button>
          </form>

          <div className="mt-3 flex flex-col gap-1.5 text-center text-[11px] font-semibold text-[#5b6b60]">
            {mode === "signin" && (
              <button
                type="button"
                onClick={() => {
                  setMessage(null);
                  setMode("forgot");
                }}
                className="hover:text-[#173f31]"
              >
                Forgot password?
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setMessage(null);
                setMode((m) => (m === "signin" ? "signup" : "signin"));
              }}
              className="hover:text-[#173f31]"
            >
              {mode === "signin" ? "Need an account? Sign up" : "Already have an account? Sign in"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
