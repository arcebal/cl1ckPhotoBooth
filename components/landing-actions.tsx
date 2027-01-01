"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Cl1ckLogo } from "@/components/cl1ck-logo";
import { CameraIcon, PeopleIcon } from "@/components/icons";
import { ThemeMotif } from "@/components/theme-motif";

function newRoomCode(): string {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 8);
}

export function BentoActions() {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [selectedMode, setSelectedMode] = useState<"duo" | "group" | null>(null);
  const [roomCode, setRoomCode] = useState("");
  const [hostName, setHostName] = useState("");
  const [copied, setCopied] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeModal();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen]);

  function openModal() {
    setSelectedMode(null);
    setRoomCode("");
    setCopied(false);
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setCopied(false);
  }

  function pickMode(mode: "duo" | "group") {
    setSelectedMode(mode);
    setCopied(false);
    if (!roomCode) setRoomCode(newRoomCode());
  }

  async function copyInvite() {
    if (!roomCode) return;
    const url = `${window.location.origin}/booth/${roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  function handleStartBooth(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedMode || !roomCode) return;
    const cleanName = hostName.trim().slice(0, 32) || "Host";
    setModalOpen(false);
    const params = new URLSearchParams({
      host: "1",
      mode: selectedMode,
      name: cleanName,
      autostart: "1",
    });
    router.push(`/booth/${roomCode}?${params.toString()}`);
  }

  function handleJoin(event: React.FormEvent) {
    event.preventDefault();
    const cleaned = code.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
    if (cleaned.length < 4 || cleaned.length > 16) {
      setError("Enter a valid 4–16 character room code.");
      return;
    }
    setError("");
    router.push(`/booth/${cleaned}`);
  }

  const inviteUrl =
    mounted && roomCode ? `${window.location.origin}/booth/${roomCode}` : `/booth/${roomCode}`;

  const modal =
    modalOpen && mounted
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
              aria-label="Create live booth"
              className="grid max-h-[90vh] w-full max-w-[780px] overflow-y-auto overflow-x-hidden rounded-[28px] border border-white/60 bg-[#fffdf8] shadow-[0_32px_90px_rgba(16,44,35,.34)] md:grid-cols-[0.88fr_1.12fr]"
            >
              {/* Left festive evergreen panel matching Sign-in modal */}
              <div className="relative hidden flex-col items-center justify-between overflow-hidden bg-[var(--t-dark)] px-8 py-9 text-center text-[var(--t-bg)] md:flex">
                <div className="theme-stripe pointer-events-none absolute inset-x-0 top-0 h-2" />
                <ThemeMotif className="pointer-events-none absolute -left-8 top-12 h-32 w-32 rotate-12 text-[var(--t-gold)]/10" />
                <ThemeMotif className="pointer-events-none absolute -right-10 bottom-8 h-36 w-36 text-white/10" />

                <div className="relative z-10 w-full max-w-[210px] rounded-2xl border border-white/15 bg-[var(--t-dark-soft)]/80 p-3 shadow-[0_18px_36px_rgba(0,0,0,.28)]">
                  <div className="mb-2 flex items-center justify-center gap-1.5 text-[9px] font-extrabold uppercase tracking-[0.14em] text-[var(--t-gold)]">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--t-gold)]" />
                    Live room sync
                  </div>
                  <div
                    className={`grid gap-2 transition-all duration-300 ${
                      selectedMode === "group" ? "grid-cols-3" : "grid-cols-2"
                    }`}
                  >
                    <div className="grid aspect-[3/4] place-items-center rounded-xl bg-gradient-to-br from-[#2b624f] to-[var(--t-dark)] text-white/90">
                      <PeopleIcon count={1} />
                    </div>
                    <div className="grid aspect-[3/4] place-items-center rounded-xl bg-gradient-to-br from-[#3d725f] to-[var(--t-dark-soft)] text-[var(--t-gold)]">
                      <PeopleIcon count={1} />
                    </div>
                    {selectedMode === "group" && (
                      <div className="anim-stamp-in grid aspect-[3/4] place-items-center rounded-xl bg-gradient-to-br from-[#4d826e] to-[var(--t-dark-soft)] text-white/90">
                        <PeopleIcon count={1} />
                      </div>
                    )}
                  </div>
                </div>

                <div className="relative z-10 mt-6">
                  <h3 className="font-display text-2xl font-bold leading-tight">
                    Snap together from anywhere.
                  </h3>
                  <p className="mt-2 text-xs text-[var(--t-bg)]/70">
                    Share one link. Everyone gets the strip.
                  </p>
                </div>
              </div>

              {/* Right ivory choice + Style 3 spring reveal panel */}
              <div className="relative flex min-w-0 flex-col justify-center overflow-hidden px-5 py-7 sm:px-9 sm:py-8">
                <button
                  type="button"
                  aria-label="Close live booth dialog"
                  onClick={closeModal}
                  className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full text-lg font-bold text-[#5b6b60] transition hover:bg-[#f1eadc] hover:text-[var(--t-dark)]"
                >
                  ×
                </button>

                <Cl1ckLogo onLight className="h-9 self-start" />

                <h2 className="font-display mt-4 text-2xl font-bold text-[var(--t-dark)]">
                  {selectedMode
                    ? `${selectedMode === "duo" ? "Duo" : "Group"} booth ready`
                    : "Choose your live room"}
                </h2>
                <p className="mt-1 text-xs text-[#69756c]">
                  {selectedMode
                    ? "Copy the invite link for your friends, enter your name, and start."
                    : "Pick a setup and we'll generate a shareable link right here."}
                </p>

                <div className="mt-4 grid w-full min-w-0 grid-cols-2 gap-2.5 sm:gap-3">
                  {(["duo", "group"] as const).map((item) => {
                    const isSelected = selectedMode === item;
                    const isDimmed = selectedMode !== null && !isSelected;
                    const isDuo = item === "duo";
                    return (
                      <button
                        key={item}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => pickMode(item)}
                        className={`group relative flex flex-col items-center rounded-2xl border-2 px-3 py-5 text-center transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] focus-visible:outline-none focus-visible:ring-2 ${
                          isSelected
                            ? `${
                                isDuo
                                  ? "border-[var(--t-primary)] bg-[#fffaf7] -rotate-2 shadow-[0_14px_30px_rgba(179,33,45,.2)] focus-visible:ring-[var(--t-primary)]"
                                  : "border-[var(--t-secondary)] bg-[#f4faf6] rotate-2 shadow-[0_14px_30px_rgba(29,96,72,.2)] focus-visible:ring-[var(--t-secondary)]"
                              } scale-[1.03] ring-2 ring-[var(--t-gold)]/60`
                            : isDimmed
                              ? "scale-95 border-[var(--t-card-border)] bg-white/70 opacity-55 hover:scale-100 hover:opacity-90"
                              : `border-[var(--t-card-border)] bg-white hover:-translate-y-0.5 hover:shadow-md ${
                                  isDuo
                                    ? "hover:border-[var(--t-primary)] focus-visible:ring-[var(--t-primary)]"
                                    : "hover:border-[var(--t-secondary)] focus-visible:ring-[var(--t-secondary)]"
                                }`
                        }`}
                      >
                        {isSelected && (
                          <>
                            <span className="anim-stamp-in absolute -right-2 -top-2.5 z-10 rounded-full bg-[var(--t-gold)] px-2.5 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.08em] text-[var(--t-dark)] shadow-md">
                              Selected ✓
                            </span>
                            <span
                              key={`sp1-${item}-${roomCode}`}
                              className="anim-sparkle-pop pointer-events-none absolute -left-1.5 -top-1.5 h-2.5 w-2.5 rounded-full bg-[var(--t-gold)]"
                            />
                            <span
                              key={`sp2-${item}-${roomCode}`}
                              style={{ animationDelay: "90ms" }}
                              className="anim-sparkle-pop pointer-events-none absolute -bottom-1.5 -right-1 h-2 w-2 rounded-full bg-[var(--t-primary)]"
                            />
                            <span
                              key={`sp3-${item}-${roomCode}`}
                              style={{ animationDelay: "140ms" }}
                              className="anim-sparkle-pop pointer-events-none absolute -bottom-1 left-3 h-1.5 w-1.5 rounded-full bg-[var(--t-secondary)]"
                            />
                          </>
                        )}

                        <span
                          className={`grid h-11 w-11 place-items-center rounded-2xl transition ${
                            isSelected
                              ? isDuo
                                ? "bg-[var(--t-primary)] text-white"
                                : "bg-[var(--t-secondary)] text-white"
                              : isDuo
                                ? "bg-[var(--t-primary)]/12 text-[var(--t-primary)] group-hover:bg-[var(--t-primary)] group-hover:text-white"
                                : "bg-[var(--t-secondary)]/12 text-[var(--t-secondary)] group-hover:bg-[var(--t-secondary)] group-hover:text-white"
                          }`}
                        >
                          <PeopleIcon count={isDuo ? 2 : 3} />
                        </span>
                        <span className="font-display mt-2.5 text-lg font-bold text-[var(--t-dark)]">
                          {isDuo ? "Duo" : "Group"}
                        </span>
                        <span className="mt-0.5 text-[10px] leading-4 text-[#69756c]">
                          {isDuo ? "Two cameras, one frame" : "3+ friends, one strip"}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Staggered spring-in invite link + host form */}
                {selectedMode && (
                  <form key={selectedMode} onSubmit={handleStartBooth} className="mt-5 w-full min-w-0 space-y-2.5">
                    <div
                      style={{ animationDelay: "40ms" }}
                      className="anim-stagger-rise flex w-full min-w-0 items-center gap-2 rounded-xl bg-[var(--t-dark)] p-2 text-left shadow-sm"
                    >
                      <span className="min-w-0 flex-1 truncate px-2 text-[11px] font-medium text-white/90">
                        {inviteUrl}
                      </span>
                      <button
                        type="button"
                        onClick={copyInvite}
                        className="shrink-0 whitespace-nowrap rounded-lg bg-[var(--t-gold)] px-3 py-1.5 text-[11px] font-extrabold text-[var(--t-dark)] transition hover:bg-[var(--t-gold)]"
                      >
                        {copied ? "Copied ✓" : "Copy"}
                      </button>
                    </div>

                    <input
                      type="text"
                      required
                      maxLength={32}
                      placeholder="Your name (host)"
                      value={hostName}
                      onChange={(e) => setHostName(e.target.value)}
                      style={{ animationDelay: "100ms" }}
                      className="anim-stagger-rise w-full rounded-xl border border-[var(--t-card-border)] bg-white px-3.5 py-2.5 text-sm text-[var(--t-dark)] outline-none transition focus:border-[var(--t-secondary)] focus:ring-2 focus:ring-[var(--t-secondary)]/15"
                    />

                    <button
                      type="submit"
                      style={{ animationDelay: "160ms" }}
                      className="anim-stagger-rise w-full rounded-full bg-[var(--t-primary)] py-3 text-sm font-extrabold text-white shadow-[0_8px_20px_rgba(132,25,35,.22)] transition hover:bg-[var(--t-primary)]"
                    >
                      Start booth →
                    </button>
                  </form>
                )}

                <button
                  type="button"
                  onClick={closeModal}
                  className="mt-4 w-full rounded-full border border-[var(--t-card-border)] py-2 text-xs font-bold text-[#486456] transition hover:bg-[var(--t-bg)] hover:text-[var(--t-dark)]"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div className="mt-7 flex flex-col gap-3.5">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/booth"
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--t-primary)] px-6 text-sm font-extrabold text-white shadow-[0_10px_22px_rgba(0,0,0,.18)] transition hover:-translate-y-0.5 hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-secondary)] focus-visible:ring-offset-2 sm:w-auto"
        >
          <CameraIcon className="h-4 w-4" />
          Start solo booth
        </Link>
        <button
          type="button"
          onClick={openModal}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--t-secondary)] px-6 text-sm font-extrabold text-white shadow-[0_10px_22px_rgba(0,0,0,.15)] transition hover:-translate-y-0.5 hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-secondary)] focus-visible:ring-offset-2 sm:w-auto"
        >
          Create live link
        </button>
      </div>

      {/* Pill-shaped room code join input matching requested style */}
      <form
        onSubmit={handleJoin}
        className="flex w-full max-w-sm items-center gap-1.5 rounded-full border border-[var(--t-card-border)] bg-white p-1.5 shadow-[0_6px_18px_rgba(58,60,42,.06)]"
      >
        <input
          type="text"
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            if (error) setError("");
          }}
          placeholder="Join with room code"
          aria-label="Join with room code"
          maxLength={16}
          className="min-w-0 flex-1 bg-transparent px-4 py-1.5 text-sm font-medium text-[var(--t-dark)] placeholder:text-[#8a8f84] outline-none"
        />
        <button
          type="submit"
          className="shrink-0 rounded-full bg-[var(--t-dark)] px-5 py-2 text-xs font-extrabold text-white transition hover:opacity-90"
        >
          Join →
        </button>
      </form>
      {error && (
        <p role="alert" className="-mt-1.5 px-2 text-[11px] font-semibold text-[var(--t-primary)]">
          {error}
        </p>
      )}
      {modal}
    </div>
  );
}
