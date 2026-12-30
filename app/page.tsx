import Link from "next/link";
import { AuthBar } from "@/components/auth-bar";
import { PeopleIcon, Snowflake } from "@/components/icons";
import { BentoActions } from "@/components/landing-actions";
import { getActiveTheme } from "@/lib/theme-server";

export const dynamic = "force-dynamic";

const SWATCHES = [
  { label: "Classic", bg: "#f6f0e5", bar: "#b3212d", dark: false },
  { label: "4-Cut", bg: "#fffdf8", bar: "#d4a940", dark: false },
  { label: "Evergreen", bg: "#173f31", bar: "#f0ca61", dark: true },
];

export default async function LandingPage() {
  const theme = await getActiveTheme();
  return (
    <main
      className="relative flex min-h-screen flex-col overflow-hidden text-[#173f31]"
      style={{ backgroundColor: theme.bgCream }}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-2 bg-[repeating-linear-gradient(90deg,#b11f2a_0_46px,#f6f0e5_46px_58px,#1d6048_58px_104px,#f6f0e5_104px_116px)]" />
      <Snowflake className="pointer-events-none absolute -left-10 top-24 h-40 w-40 rotate-12 text-[#1d6048]/8" />
      <Snowflake className="pointer-events-none absolute -right-12 bottom-10 h-52 w-52 text-[#b11f2a]/7" />

      <header className="relative z-40 mx-auto flex w-full max-w-[1280px] items-center justify-between px-5 pb-4 pt-7 sm:px-9">
        <Link href="/" className="flex items-center">
          <img
            src="/cl1ck-logo.png"
            alt="cl1ck"
            className="h-9 w-auto object-contain sm:h-11"
          />
        </Link>
        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-2 rounded-full border border-[#d9cfbe] bg-white/60 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.13em] text-[#5f705f] sm:flex">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: theme.accentRed }} />
            {theme.statusPill}
          </div>
          <AuthBar />
        </div>
      </header>

      <section className="relative z-10 mx-auto flex w-full max-w-[1280px] flex-1 items-center px-5 pb-10 pt-3 sm:px-9">
        <div className="grid w-full gap-4 lg:grid-cols-12 lg:grid-rows-[auto_auto_auto]">
          {/* Large Left Hero Welcome Tile */}
          <div className="flex flex-col justify-center rounded-[30px] border border-[#e2d8c8] bg-[#fffdf8] p-7 shadow-[0_20px_50px_rgba(58,60,42,.08)] sm:p-10 lg:col-span-6 lg:row-span-3">
            <p
              className="mb-4 flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.2em]"
              style={{ color: theme.accentRed }}
            >
              <span className="h-px w-7" style={{ backgroundColor: theme.accentRed }} />
              {theme.eyebrow}
            </p>
            <h1 className="font-display text-[clamp(2.5rem,5vw,4.35rem)] font-semibold leading-[0.95] tracking-[-0.045em]">
              {theme.headlineStart}{" "}
              <span
                className="relative inline-block italic"
                style={{ color: theme.accentRed }}
              >
                {theme.headlineAccent}
                <svg
                  className="absolute -bottom-2 left-0 w-full"
                  style={{ color: theme.accentGold }}
                  fill="none"
                  viewBox="0 0 185 14"
                >
                  <path
                    d="M2 10C48 2 132 2 183 8"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeWidth="3"
                  />
                </svg>
              </span>{" "}
              {theme.headlineEnd}
            </h1>
            <p className="mt-5 max-w-md text-[15px] leading-7 text-[#5b6b60]">
              {theme.description}
            </p>

            <BentoActions />
          </div>

          {/* Top-right Wide Tile: Evergreen Live Duo Preview */}
          <div className="relative overflow-hidden rounded-[26px] bg-[#173f31] p-6 text-[#f6f0e5] shadow-[0_20px_50px_rgba(23,63,49,.22)] lg:col-span-6">
            <Snowflake className="pointer-events-none absolute -right-6 -top-6 h-28 w-28 text-white/10" />
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 rounded-full bg-[#f0ca61]/20 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#f0ca61]">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[#f0ca61]" />
                Live link · Instant sync
              </span>
              <span className="text-[11px] font-semibold text-white/60">Duo &amp; Group</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col items-center justify-center rounded-2xl border border-white/15 bg-gradient-to-br from-[#245342] to-[#173f31] py-7">
                <span className="text-[#f6f0e5]/90">
                  <PeopleIcon count={1} />
                </span>
                <span className="mt-1.5 text-[11px] font-semibold text-white/75">You (Host)</span>
              </div>
              <div className="flex flex-col items-center justify-center rounded-2xl border border-white/15 bg-gradient-to-br from-[#356352] to-[#1e4a3b] py-7">
                <span className="text-[#f0ca61]">
                  <PeopleIcon count={1} />
                </span>
                <span className="mt-1.5 text-[11px] font-semibold text-white/75">Invited guest</span>
              </div>
            </div>
            <p className="mt-3 text-xs text-white/65">
              Synced filters, 3s countdown, shared backdrops, and instant shot sharing.
            </p>
          </div>

          {/* Middle-right Tile 1: Strip Design Swatches */}
          <div className="rounded-[26px] border border-[#e2d8c8] bg-[#fffdf8] p-5 shadow-sm lg:col-span-3">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#8a8f84]">
              Strip designs
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {SWATCHES.map((swatch) => (
                <div key={swatch.label} className="text-center">
                  <div
                    className="mx-auto flex h-14 flex-col justify-between overflow-hidden rounded-lg border border-[#d9cfbe] p-1 shadow-sm"
                    style={{ backgroundColor: swatch.bg }}
                  >
                    <span className="h-1.5 w-full rounded-sm" style={{ backgroundColor: swatch.bar }} />
                    <span
                      className={`text-[9px] font-bold ${
                        swatch.dark ? "text-[#f0ca61]" : "text-[#173f31]/65"
                      }`}
                    >
                      cl1ck
                    </span>
                  </div>
                  <p className="mt-1.5 text-[10px] font-bold text-[#486456]">{swatch.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Middle-right Tile 2: Features Gold Tile */}
          <div className="flex flex-col justify-between rounded-[26px] border border-[#e8d5a3] bg-[#f8ecd0] p-5 shadow-sm lg:col-span-3">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#7c5d14]">
              Built in
            </p>
            <div className="mt-3 space-y-2 text-xs font-extrabold text-[#3c2f0c]">
              <p className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#b3212d]" />
                3s countdown timer
              </p>
              <p className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#1d6048]" />
                5 live photo filters
              </p>
              <p className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#b8861d]" />
                Print &amp; PDF ready
              </p>
            </div>
          </div>

          {/* Bottom-right Wide Tile: 3-step Flow */}
          <div className="flex flex-col justify-between gap-3 rounded-[26px] border border-[#e9d5cf] bg-[#fbf3ee] px-6 py-5 shadow-sm sm:flex-row sm:items-center lg:col-span-6">
            <div className="flex items-center gap-2.5">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#b3212d] text-[11px] font-extrabold text-white">
                1
              </span>
              <span className="text-xs font-extrabold text-[#173f31]">Start</span>
            </div>
            <span className="hidden text-[#b8a599] sm:inline">→</span>
            <div className="flex items-center gap-2.5">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#1d6048] text-[11px] font-extrabold text-white">
                2
              </span>
              <span className="text-xs font-extrabold text-[#173f31]">Pose</span>
            </div>
            <span className="hidden text-[#b8a599] sm:inline">→</span>
            <div className="flex items-center gap-2.5">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#d4a940] text-[11px] font-extrabold text-[#173f31]">
                3
              </span>
              <span className="text-xs font-extrabold text-[#173f31]">Download PDF or JPEG</span>
            </div>
          </div>
        </div>
      </section>

      <footer className="relative z-10 mx-auto flex w-full max-w-[1280px] flex-col items-center justify-between gap-2 border-t border-[#d9cfbe]/70 px-5 py-5 text-[11px] font-semibold text-[#8a8f84] sm:flex-row sm:px-9">
        <span className="uppercase tracking-[0.14em]">Made for gathering</span>
        <span>No app required · Free to export · 30-day cloud save</span>
      </footer>
    </main>
  );
}
