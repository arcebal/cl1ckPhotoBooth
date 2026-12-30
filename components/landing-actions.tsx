"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CameraIcon, PeopleIcon, Snowflake } from "@/components/icons";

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
            className="fixed inset-0 z-[100] flex items-center justify-center bg-[#102c23]/55 p-4 backdrop-blur-sm"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) closeModal();
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Create live booth"
              className="grid max-h-[90vh] w-full max-w-[780px] overflow-y-auto rounded-[28px] border border-white/60 bg-[#fffdf8] shadow-[0_32px_90px_rgba(16,44,35,.34)] md:grid-cols-[0.88fr_1.12fr]"
            >
              {/* Left festive evergreen panel matching Sign-in modal */}
              <div className="relative hidden flex-col items-center justify-between overflow-hidden bg-[#173f31] px-8 py-9 text-center text-[#f6f0e5] md:flex">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-2 bg-[repeating-linear-gradient(90deg,#b11f2a_0_28px,#f6f0e5_28px_36px,#1d6048_36px_64px,#f6f0e5_64px_72px)]" />
                <Snowflake className="pointer-events-none absolute -left-8 top-12 h-32 w-32 rotate-12 text-[#f0ca61]/10" />
                <Snowflake className="pointer-events-none absolute -right-10 bottom-8 h-36 w-36 text-white/10" />

                <div className="relative z-10 w-full max-w-[210px] rounded-2xl border border-white/15 bg-[#1d4c3b]/80 p-3 shadow-[0_18px_36px_rgba(0,0,0,.28)]">
                  <div className="mb-2 flex items-center justify-center gap-1.5 text-[9px] font-extrabold uppercase tracking-[0.14em] text-[#f0ca61]">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#f0ca61]" />
                    Live room sync
                  </div>
                  <div
                    className={`grid gap-2 transition-all duration-300 ${
                      selectedMode === "group" ? "grid-cols-3" : "grid-cols-2"
                    }`}
                  >
                    <div className="grid aspect-[3/4] place-items-center rounded-xl bg-gradient-to-br from-[#2b624f] to-[#173f31] text-white/90">
                      <PeopleIcon count={1} />
                    </div>
                    <div className="grid aspect-[3/4] place-items-center rounded-xl bg-gradient-to-br from-[#3d725f] to-[#1d4c3b] text-[#f0ca61]">
                      <PeopleIcon count={1} />
                    </div>
                    {selectedMode === "group" && (
                      <div className="anim-stamp-in grid aspect-[3/4] place-items-center rounded-xl bg-gradient-to-br from-[#4d826e] to-[#1d4c3b] text-white/90">
                        <PeopleIcon count={1} />
                      </div>
                    )}
                  </div>
                </div>

                <div className="relative z-10 mt-6">
                  <h3 className="font-display text-2xl font-bold leading-tight">
                    Snap together from anywhere.
                  </h3>
                  <p className="mt-2 text-xs text-[#f6f0e5]/70">
                    Share one link. Everyone gets the strip.
                  </p>
                </div>
              </div>

              {/* Right ivory choice + Style 3 spring reveal panel */}
              <div className="relative flex flex-col justify-center px-7 py-8 sm:px-9 sm:py-8">
                <button
                  type="button"
                  aria-label="Close live booth dialog"
                  onClick={closeModal}
                  className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full text-lg font-bold text-[#5b6b60] transition hover:bg-[#f1eadc] hover:text-[#173f31]"
                >
                  ×
                </button>

                <img
                  src="/cl1ck-logo.png"
                  alt="cl1ck"
                  className="h-9 w-auto self-start object-contain"
                />

                <h2 className="font-display mt-4 text-2xl font-bold text-[#173f31]">
                  {selectedMode
                    ? `${selectedMode === "duo" ? "Duo" : "Group"} booth ready`
                    : "Choose your live room"}
                </h2>
                <p className="mt-1 text-xs text-[#69756c]">
                  {selectedMode
                    ? "Copy the invite link for your friends, enter your name, and start."
                    : "Pick a setup and we'll generate a shareable link right here."}
                </p>

                <div className="mt-4 grid grid-cols-2 gap-3">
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
                                  ? "border-[#b3212d] bg-[#fffaf7] -rotate-2 shadow-[0_14px_30px_rgba(179,33,45,.2)] focus-visible:ring-[#b3212d]"
                                  : "border-[#1d6048] bg-[#f4faf6] rotate-2 shadow-[0_14px_30px_rgba(29,96,72,.2)] focus-visible:ring-[#1d6048]"
                              } scale-[1.03] ring-2 ring-[#f0ca61]/60`
                            : isDimmed
                              ? "scale-95 border-[#e2d8c8] bg-white/70 opacity-55 hover:scale-100 hover:opacity-90"
                              : `border-[#e2d8c8] bg-white hover:-translate-y-0.5 hover:shadow-md ${
                                  isDuo
                                    ? "hover:border-[#b3212d] focus-visible:ring-[#b3212d]"
                                    : "hover:border-[#1d6048] focus-visible:ring-[#1d6048]"
                                }`
                        }`}
                      >
                        {isSelected && (
                          <>
                            <span className="anim-stamp-in absolute -right-2 -top-2.5 z-10 rounded-full bg-[#f0ca61] px-2.5 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.08em] text-[#173f31] shadow-md">
                              Selected ✓
                            </span>
                            <span
                              key={`sp1-${item}-${roomCode}`}
                              className="anim-sparkle-pop pointer-events-none absolute -left-1.5 -top-1.5 h-2.5 w-2.5 rounded-full bg-[#f0ca61]"
                            />
                            <span
                              key={`sp2-${item}-${roomCode}`}
                              style={{ animationDelay: "90ms" }}
                              className="anim-sparkle-pop pointer-events-none absolute -bottom-1.5 -right-1 h-2 w-2 rounded-full bg-[#b3212d]"
                            />
                            <span
                              key={`sp3-${item}-${roomCode}`}
                              style={{ animationDelay: "140ms" }}
                              className="anim-sparkle-pop pointer-events-none absolute -bottom-1 left-3 h-1.5 w-1.5 rounded-full bg-[#1d6048]"
                            />
                          </>
                        )}

                        <span
                          className={`grid h-11 w-11 place-items-center rounded-2xl transition ${
                            isSelected
                              ? isDuo
                                ? "bg-[#b3212d] text-white"
                                : "bg-[#1d6048] text-white"
                              : isDuo
                                ? "bg-[#b3212d]/12 text-[#b3212d] group-hover:bg-[#b3212d] group-hover:text-white"
                                : "bg-[#1d6048]/12 text-[#1d6048] group-hover:bg-[#1d6048] group-hover:text-white"
                          }`}
                        >
                          <PeopleIcon count={isDuo ? 2 : 3} />
                        </span>
                        <span className="font-display mt-2.5 text-lg font-bold text-[#173f31]">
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
                  <form key={selectedMode} onSubmit={handleStartBooth} className="mt-5 space-y-2.5">
                    <div
                      style={{ animationDelay: "40ms" }}
                      className="anim-stagger-rise flex items-center gap-2 rounded-xl bg-[#173f31] p-2 text-left shadow-sm"
                    >
                      <span className="min-w-0 flex-1 truncate px-2 text-[11px] font-medium text-white/90">
                        {inviteUrl}
                      </span>
                      <button
                        type="button"
                        onClick={copyInvite}
                        className="shrink-0 rounded-lg bg-[#f0ca61] px-3 py-1.5 text-[11px] font-extrabold text-[#173f31] transition hover:bg-[#f5d87e]"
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
                      className="anim-stagger-rise w-full rounded-xl border border-[#d9cfbe] bg-white px-3.5 py-2.5 text-sm text-[#173f31] outline-none transition focus:border-[#1d6048] focus:ring-2 focus:ring-[#1d6048]/15"
                    />

                    <button
                      type="submit"
                      style={{ animationDelay: "160ms" }}
                      className="anim-stagger-rise w-full rounded-full bg-[#b3212d] py-3 text-sm font-extrabold text-white shadow-[0_8px_20px_rgba(132,25,35,.22)] transition hover:bg-[#9e1924]"
                    >
                      Start booth →
                    </button>
                  </form>
                )}

                <button
                  type="button"
                  onClick={closeModal}
                  className="mt-4 w-full rounded-full border border-[#d9cfbe] py-2 text-xs font-bold text-[#486456] transition hover:bg-[#f6f0e5] hover:text-[#173f31]"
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
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#b3212d] px-6 text-sm font-extrabold text-white shadow-[0_10px_22px_rgba(132,25,35,.22)] transition hover:-translate-y-0.5 hover:bg-[#9e1924] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d6048] focus-visible:ring-offset-2 focus-visible:ring-offset-[#fffdf8]"
        >
          <CameraIcon className="h-4 w-4" />
          Start solo booth
        </Link>
        <button
          type="button"
          onClick={openModal}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#1d6048] px-6 text-sm font-extrabold text-white shadow-[0_10px_22px_rgba(26,82,62,.18)] transition hover:-translate-y-0.5 hover:bg-[#174f39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d6048] focus-visible:ring-offset-2 focus-visible:ring-offset-[#fffdf8]"
        >
          Create live link
        </button>
      </div>

      {/* Pill-shaped room code join input matching requested style */}
      <form
        onSubmit={handleJoin}
        className="flex w-full max-w-sm items-center gap-1.5 rounded-full border border-[#d9cfbe] bg-white p-1.5 shadow-[0_6px_18px_rgba(58,60,42,.06)]"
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
          className="min-w-0 flex-1 bg-transparent px-4 py-1.5 text-sm font-medium text-[#173f31] placeholder:text-[#8a8f84] outline-none"
        />
        <button
          type="submit"
          className="shrink-0 rounded-full bg-[#173f31] px-5 py-2 text-xs font-extrabold text-white transition hover:bg-[#1d6048]"
        >
          Join →
        </button>
      </form>
      {error && (
        <p role="alert" className="-mt-1.5 px-2 text-[11px] font-semibold text-[#b3212d]">
          {error}
        </p>
      )}
      {modal}
    </div>
  );
}
