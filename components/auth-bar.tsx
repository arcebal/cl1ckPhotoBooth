"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { User } from "@supabase/supabase-js";
import { Snowflake } from "@/components/icons";
import { supabaseClient } from "@/lib/supabase/client";

type AuthMode = "signin" | "signup" | "forgot";

const MINI_FRAMES = [
  "from-[#e6d8c5] to-[#d9c3a9]",
  "from-[#d4e2d8] to-[#b7cdb9]",
  "from-[#ead4d2] to-[#d9b4b0]",
  "from-[#f0e0be] to-[#dec492]",
];

export function AuthBar() {
  const [user, setUser] = useState<User | null>(null);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "error" | "info"; text: string } | null>(null);

  const client = supabaseClient();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    setMounted(true);
  }, []);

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

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeModal();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  if (!client) {
    return null;
  }

  function closeModal() {
    setOpen(false);
    setMessage(null);
    setShowPassword(false);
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
        setMessage({ kind: "info", text: "Reset link sent! Check your email inbox." });
      } else if (mode === "signup") {
        if (password.length < 8) {
          throw new Error("Password must be at least 8 characters.");
        }
        if (password !== confirmPassword) {
          throw new Error("Passwords do not match.");
        }
        const { data, error } = await client.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=/booth` },
        });
        if (error) throw error;
        if (data.session) {
          closeModal();
          setPassword("");
          setConfirmPassword("");
          if (pathname === "/") router.push("/booth");
        } else {
          setMessage({
            kind: "info",
            text: "Check your email to confirm — the link takes you straight to the booth!",
          });
        }
      } else {
        const { error } = await client.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        closeModal();
        setPassword("");
        setConfirmPassword("");
        // Take users straight into the booth after signing in from the landing page.
        if (pathname === "/") {
          router.push("/booth");
        }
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
          className="rounded-full border border-[var(--t-card-border)] bg-white/65 px-3.5 py-1.5 text-xs font-bold text-[var(--t-dark)] transition hover:border-[#aab5a8] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-secondary)]"
        >
          My strips
        </Link>
        <span className="hidden max-w-[160px] truncate rounded-full border border-[var(--t-card-border)] bg-white/55 px-3 py-1.5 text-[11px] font-semibold text-[#324f40] sm:inline-block">
          {user.email}
        </span>
        <button
          type="button"
          onClick={handleSignOut}
          className="rounded-full border border-[var(--t-card-border)] bg-white/65 px-3.5 py-1.5 text-xs font-bold text-[var(--t-dark)] transition hover:border-[#aab5a8] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-secondary)]"
        >
          Sign out
        </button>
      </div>
    );
  }

  const modal = open && mounted
    ? createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[var(--t-dark-soft)]/55 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Account sign in"
            className="grid max-h-[90vh] w-full max-w-[780px] overflow-y-auto rounded-[28px] border border-white/60 bg-[#fffdf8] shadow-[0_32px_90px_rgba(16,44,35,.34)] md:grid-cols-[0.9fr_1.1fr]"
          >
            {/* Left festive evergreen panel */}
            <div className="relative hidden flex-col items-center justify-between overflow-hidden bg-[var(--t-dark)] px-8 py-9 text-center text-[var(--t-bg)] md:flex">
              <div className="theme-stripe pointer-events-none absolute inset-x-0 top-0 h-2" />
              <Snowflake className="pointer-events-none absolute -left-8 top-12 h-32 w-32 rotate-12 text-[var(--t-gold)]/10" />
              <Snowflake className="pointer-events-none absolute -right-10 bottom-8 h-36 w-36 text-white/10" />

              <div className="relative z-10 w-[132px] -rotate-3 overflow-hidden rounded-xl border border-[var(--t-card-border)] bg-[#fffdf8] p-2 shadow-[0_18px_36px_rgba(0,0,0,.28)]">
                <div className="h-1.5 w-full rounded-full bg-[var(--t-primary)]" />
                <div className="mt-2 space-y-1.5">
                  {MINI_FRAMES.map((gradient) => (
                    <div
                      key={gradient}
                      className={`grid aspect-[4/3] place-items-center rounded-md bg-gradient-to-br ${gradient}`}
                    >
                      <Snowflake className="h-4 w-4 text-[var(--t-dark)]/30" />
                    </div>
                  ))}
                </div>
                <p className="font-display mt-1.5 text-[11px] font-bold text-[var(--t-dark)]">cl1ck</p>
              </div>

              <div className="relative z-10 mt-6">
                <h3 className="font-display text-2xl font-bold leading-tight">
                  Keep every strip safe.
                </h3>
                <p className="mt-2 text-xs text-[var(--t-bg)]/70">Saved privately for 30 days.</p>
              </div>
            </div>

            {/* Right ivory form panel */}
            <div className="relative flex flex-col justify-center px-7 py-8 sm:px-9 sm:py-9">
              <button
                type="button"
                aria-label="Close sign in dialog"
                onClick={closeModal}
                className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full text-lg font-bold text-[#5b6b60] transition hover:bg-[#f1eadc] hover:text-[var(--t-dark)]"
              >
                ×
              </button>

              <img
                src="/cl1ck-logo.png"
                alt="cl1ck"
                className="h-9 w-auto self-start object-contain"
              />

              {mode !== "forgot" && (
                <div className="mt-5 grid grid-cols-2 rounded-full border border-[var(--t-card-border)] bg-[var(--t-bg)] p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMessage(null);
                      setMode("signin");
                    }}
                    className={`rounded-full py-1.5 text-xs font-extrabold transition ${
                      mode === "signin"
                        ? "bg-[var(--t-secondary)] text-white shadow-sm"
                        : "text-[#5b6b60] hover:text-[var(--t-dark)]"
                    }`}
                  >
                    Sign in
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMessage(null);
                      setMode("signup");
                    }}
                    className={`rounded-full py-1.5 text-xs font-extrabold transition ${
                      mode === "signup"
                        ? "bg-[var(--t-secondary)] text-white shadow-sm"
                        : "text-[#5b6b60] hover:text-[var(--t-dark)]"
                    }`}
                  >
                    Create account
                  </button>
                </div>
              )}

              <h2 className="font-display mt-5 text-2xl font-bold text-[var(--t-dark)]">
                {mode === "signin"
                  ? "Welcome back"
                  : mode === "signup"
                    ? "Create your account"
                    : "Reset password"}
              </h2>
              <p className="mt-1 text-xs text-[#69756c]">
                {mode === "signin"
                  ? "Sign in to view and save your photo strips."
                  : mode === "signup"
                    ? "Save your 4-cut strips privately and download anytime."
                    : "Enter your email and we will send a recovery link."}
              </p>

              <form onSubmit={handleSubmit} className="mt-5 space-y-3">
                <input
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-[var(--t-card-border)] bg-white px-3.5 py-2.5 text-sm text-[var(--t-dark)] outline-none transition focus:border-[var(--t-secondary)] focus:ring-2 focus:ring-[var(--t-secondary)]/15"
                />

                {mode !== "forgot" && (
                  <>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        minLength={mode === "signup" ? 8 : 6}
                        autoComplete={mode === "signin" ? "current-password" : "new-password"}
                        placeholder={
                          mode === "signup" ? "Password (min 8 chars)" : "Password"
                        }
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full rounded-xl border border-[var(--t-card-border)] bg-white py-2.5 pl-3.5 pr-16 text-sm text-[var(--t-dark)] outline-none transition focus:border-[var(--t-secondary)] focus:ring-2 focus:ring-[var(--t-secondary)]/15"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-[#5b6b60] hover:text-[var(--t-dark)]"
                      >
                        {showPassword ? "Hide" : "Show"}
                      </button>
                    </div>
                    {mode === "signup" && (
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        minLength={8}
                        autoComplete="new-password"
                        placeholder="Confirm password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="w-full rounded-xl border border-[var(--t-card-border)] bg-white px-3.5 py-2.5 text-sm text-[var(--t-dark)] outline-none transition focus:border-[var(--t-secondary)] focus:ring-2 focus:ring-[var(--t-secondary)]/15"
                      />
                    )}
                  </>
                )}

                {mode === "signin" && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setMessage(null);
                        setMode("forgot");
                      }}
                      className="text-[11px] font-semibold text-[var(--t-secondary)] hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                )}

                {message && (
                  <p
                    role={message.kind === "error" ? "alert" : "status"}
                    className={`rounded-xl px-3 py-2 text-xs font-medium ${
                      message.kind === "error"
                        ? "bg-[var(--t-primary)]/10 text-[#8f1822]"
                        : "bg-[var(--t-secondary)]/10 text-[var(--t-dark)]"
                    }`}
                  >
                    {message.text}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-full bg-[var(--t-primary)] py-3 text-sm font-extrabold text-white shadow-[0_8px_20px_rgba(132,25,35,.22)] transition hover:bg-[var(--t-primary)] disabled:opacity-50"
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

              {mode === "forgot" && (
                <button
                  type="button"
                  onClick={() => {
                    setMessage(null);
                    setMode("signin");
                  }}
                  className="mt-3 text-center text-xs font-semibold text-[#5b6b60] hover:text-[var(--t-dark)]"
                >
                  ← Back to sign in
                </button>
              )}

              <div className="my-4 flex items-center gap-3 text-[11px] text-[#8a8f84]">
                <span className="h-px flex-1 bg-[var(--t-card-border)]" />
                <span>or</span>
                <span className="h-px flex-1 bg-[var(--t-card-border)]" />
              </div>

              <button
                type="button"
                onClick={closeModal}
                className="w-full rounded-full border border-[var(--t-card-border)] py-2 text-xs font-bold text-[#486456] transition hover:bg-[var(--t-bg)] hover:text-[var(--t-dark)]"
              >
                Continue as guest
              </button>
            </div>
          </div>
        </div>,
        document.body
      )
    : null;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setMessage(null);
          setMode("signin");
          setOpen(true);
        }}
        className="rounded-full border border-[var(--t-secondary)] bg-[var(--t-secondary)] px-4 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-[var(--t-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-secondary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--t-bg)]"
      >
        Sign in
      </button>
      {modal}
    </>
  );
}
