import Link from "next/link";
import { AuthBar } from "@/components/auth-bar";
import { Cl1ckLogo } from "@/components/cl1ck-logo";
import { PeopleIcon } from "@/components/icons";
import { BentoActions } from "@/components/landing-actions";
import { getActiveTheme } from "@/lib/theme-server";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const theme = await getActiveTheme();

  const swatches = [
    { label: "Classic", bg: theme.bgCream, bar: theme.accentRed, dark: theme.isDark },
    { label: "4-Cut", bg: theme.card, bar: theme.accentGold, dark: theme.isDark },
    { label: "Night", bg: theme.darkGreen, bar: theme.accentGold, dark: true },
  ];

  return (
    <main
      className="relative flex min-h-screen flex-col overflow-hidden"
      style={{ backgroundColor: theme.bgCream, color: theme.text }}
    >
      <div className="theme-stripe pointer-events-none absolute inset-x-0 top-0 h-2" />
      {theme.id === "sinulog" && !theme.isDark && (
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 26"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 top-2 h-5 w-full"
        >
          <path
            d="M0,1 Q300,10 600,2 T1200,4"
            fill="none"
            stroke="#8f1218"
            strokeWidth="1.5"
            opacity="0.5"
          />
          {Array.from({ length: 40 }, (_, i) => {
            const colors = ["#c8102e", "#f5b800", "#0d9488", "#ea580c", "#facc15", "#9f1239"];
            const x = i * 30;
            return (
              <polygon
                key={i}
                points={`${x},2 ${x + 28},2 ${x + 14},22`}
                fill={colors[i % colors.length]}
                opacity="0.92"
              />
            );
          })}
        </svg>
      )}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-4 top-20 hidden select-none text-[120px] font-bold leading-none opacity-10 sm:block"
        style={{ color: theme.isDark ? theme.accentGold : theme.accentRed }}
      >
        {theme.motif}
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-10 right-4 hidden select-none text-[150px] font-bold leading-none opacity-10 sm:block"
        style={{ color: theme.isDark ? theme.accentGold : theme.primaryGreen }}
      >
        {theme.motif}
      </span>

      <header className="relative z-40 mx-auto flex w-full max-w-[1280px] items-center justify-between px-5 pb-4 pt-7 sm:px-9">
        <Link href="/" className="flex items-center">
          <Cl1ckLogo className="h-10 sm:h-11" />
        </Link>
        <div className="flex items-center gap-3">
          <div
            className="hidden items-center gap-2 rounded-full border px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.13em] sm:flex"
            style={{
              borderColor: theme.cardBorder,
              backgroundColor: theme.card,
              color: theme.muted,
            }}
          >
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: theme.accentRed }} />
            {theme.statusPill}
          </div>
          <AuthBar />
        </div>
      </header>

      <section className="relative z-10 mx-auto flex w-full max-w-[1280px] flex-1 items-center px-5 pb-10 pt-3 sm:px-9">
        <div className="grid w-full grid-cols-1 gap-4 lg:grid-cols-12 lg:grid-rows-[auto_auto_auto]">
          {/* Large Left Hero Welcome Tile */}
          <div
            className="flex min-w-0 flex-col justify-center rounded-[30px] border p-6 shadow-[0_20px_50px_rgba(0,0,0,.08)] sm:p-10 lg:col-span-6 lg:row-span-3"
            style={{ backgroundColor: theme.card, borderColor: theme.cardBorder }}
          >
            <p
              className="mb-4 flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.2em]"
              style={{ color: theme.accentRed }}
            >
              <span className="h-px w-7" style={{ backgroundColor: theme.accentRed }} />
              {theme.eyebrow}
            </p>
            <h1 className="font-display text-[clamp(2.15rem,5vw,4.35rem)] font-semibold leading-[0.95] tracking-[-0.045em]">
              {theme.headlineStart}{" "}
              <span className="relative inline-block italic" style={{ color: theme.accentRed }}>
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
            <p className="mt-5 max-w-md text-[15px] leading-7" style={{ color: theme.muted }}>
              {theme.description}
            </p>

            <BentoActions />
          </div>

          {/* Top-right Wide Tile: Live Duo Preview */}
          <div
            className="relative min-w-0 overflow-hidden rounded-[26px] p-6 text-white shadow-[0_20px_50px_rgba(0,0,0,.22)] lg:col-span-6"
            style={{ backgroundColor: theme.darkGreen }}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -right-4 -top-6 select-none text-8xl opacity-15"
              style={{ color: theme.accentGold }}
            >
              {theme.motif}
            </span>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <span
                className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.14em]"
                style={{ backgroundColor: "rgba(255,255,255,0.12)", color: theme.accentGold }}
              >
                <span
                  className="h-2 w-2 animate-pulse rounded-full"
                  style={{ backgroundColor: theme.accentGold }}
                />
                Live link · Instant sync
              </span>
              <span className="text-[11px] font-semibold text-white/60">Duo &amp; Group</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div
                className="flex flex-col items-center justify-center rounded-2xl border border-white/15 py-7"
                style={{ backgroundColor: theme.darkSoft }}
              >
                <span className="text-white/90">
                  <PeopleIcon count={1} />
                </span>
                <span className="mt-1.5 text-[11px] font-semibold text-white/75">You (Host)</span>
              </div>
              <div
                className="flex flex-col items-center justify-center rounded-2xl border border-white/15 py-7"
                style={{ backgroundColor: theme.darkSoft, color: theme.accentGold }}
              >
                <PeopleIcon count={1} />
                <span className="mt-1.5 text-[11px] font-semibold text-white/75">Invited guest</span>
              </div>
            </div>
            <p className="mt-3 text-xs text-white/65">
              Synced filters, 3s countdown, shared backdrops, and instant shot sharing.
            </p>
          </div>

          {/* Middle-right Tile 1: Strip Design Swatches */}
          <div
            className="min-w-0 rounded-[26px] border p-5 shadow-sm lg:col-span-3"
            style={{ backgroundColor: theme.card, borderColor: theme.cardBorder }}
          >
            <p
              className="text-[10px] font-extrabold uppercase tracking-[0.16em]"
              style={{ color: theme.muted }}
            >
              Strip designs
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {swatches.map((swatch) => (
                <div key={swatch.label} className="text-center">
                  <div
                    className="mx-auto flex h-14 flex-col justify-between overflow-hidden rounded-lg border p-1 shadow-sm"
                    style={{ backgroundColor: swatch.bg, borderColor: theme.cardBorder }}
                  >
                    <span className="h-1.5 w-full rounded-sm" style={{ backgroundColor: swatch.bar }} />
                    <span
                      className="text-[9px] font-bold"
                      style={{ color: swatch.dark ? theme.accentGold : theme.text }}
                    >
                      cl1ck
                    </span>
                  </div>
                  <p className="mt-1.5 text-[10px] font-bold" style={{ color: theme.muted }}>
                    {swatch.label}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Middle-right Tile 2: Features Tint Tile */}
          <div
            className="flex min-w-0 flex-col justify-between rounded-[26px] border p-5 shadow-sm lg:col-span-3"
            style={{
              backgroundColor: theme.tintBg,
              borderColor: theme.cardBorder,
              color: theme.tintText,
            }}
          >
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] opacity-75">
              Built in
            </p>
            <div className="mt-3 space-y-2 text-xs font-extrabold">
              <p className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: theme.accentRed }} />
                3s countdown timer
              </p>
              <p className="flex items-center gap-2">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{
                    backgroundColor:
                      theme.id === "sinulog"
                        ? theme.isDark
                          ? "#2ec4b6"
                          : "#0d9488"
                        : theme.primaryGreen,
                  }}
                />
                5 live photo filters
              </p>
              <p className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: theme.accentGold }} />
                Print &amp; PDF ready
              </p>
            </div>
          </div>

          {/* Bottom-right Wide Tile: 3-step Flow */}
          <div
            className="flex min-w-0 flex-col justify-between gap-3 rounded-[26px] border px-6 py-5 shadow-sm sm:flex-row sm:items-center lg:col-span-6"
            style={{ backgroundColor: theme.flowBg, borderColor: theme.cardBorder }}
          >
            <div className="flex items-center gap-2.5">
              <span
                className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11px] font-extrabold text-white"
                style={{ backgroundColor: theme.accentRed }}
              >
                1
              </span>
              <span className="text-xs font-extrabold">Start</span>
            </div>
            <span className="hidden opacity-45 sm:inline">→</span>
            <div className="flex items-center gap-2.5">
              <span
                className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11px] font-extrabold text-white"
                style={{ backgroundColor: theme.primaryGreen }}
              >
                2
              </span>
              <span className="text-xs font-extrabold">Pose</span>
            </div>
            <span className="hidden opacity-45 sm:inline">→</span>
            <div className="flex items-center gap-2.5">
              <span
                className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11px] font-extrabold text-[#1a1a1a]"
                style={{ backgroundColor: theme.accentGold }}
              >
                3
              </span>
              <span className="text-xs font-extrabold">Download PDF or JPEG</span>
            </div>
          </div>
        </div>
      </section>

      <footer
        className="relative z-10 mx-auto flex w-full max-w-[1280px] flex-col items-center justify-between gap-2 border-t px-5 py-5 text-[11px] font-semibold sm:flex-row sm:px-9"
        style={{ borderColor: theme.cardBorder, color: theme.muted }}
      >
        <span className="uppercase tracking-[0.14em]">Made for gathering</span>
        <span>No app required · Free to export · 30-day cloud save</span>
      </footer>
    </main>
  );
}
