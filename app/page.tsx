"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AuthBar } from "@/components/auth-bar";
import { CameraIcon, PeopleIcon, Snowflake, UploadIcon } from "@/components/icons";
import { saveSessionToCloud } from "@/lib/supabase/sessions";
import {
  FILTERS,
  STRIP_DESIGNS,
  type StripDesignId,
  printStrip,
  saveStripJpeg,
  saveStripPdf,
} from "@/lib/strip";
import { ACTIVE_THEME } from "@/lib/theme";

type Mode = "solo" | "duo" | "group";

const MODES: Array<{
  id: Mode;
  label: string;
  note: string;
  people: number;
  live?: boolean;
}> = [
  { id: "solo", label: "Solo", note: "Just you", people: 1 },
  { id: "duo", label: "Duo", note: "Two is merry", people: 2, live: true },
  { id: "group", label: "Group", note: "The whole crew", people: 3, live: true },
];

function nextEmptySlot(photos: Array<string | null>, current: number): number {
  const after = photos.findIndex((p, i) => i > current && p === null);
  if (after !== -1) return after;
  const before = photos.findIndex((p) => p === null);
  if (before !== -1) return before;
  return current;
}

export default function Home() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("solo");
  const [photos, setPhotos] = useState<Array<string | null>>([null, null, null, null]);
  const [activeShot, setActiveShot] = useState(0);
  const [cameraOn, setCameraOn] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "error" | "info"; text: string } | null>(null);
  const [isFlashing, setIsFlashing] = useState(false);
  const [timerEnabled, setTimerEnabled] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [filterIndex, setFilterIndex] = useState(0);
  const [designId, setDesignId] = useState<StripDesignId>("classic");
  const [exporting, setExporting] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const countdownTimerRef = useRef<number | null>(null);

  const selectedMode = MODES.find((m) => m.id === mode) ?? MODES[0];
  const activeFilter = FILTERS[filterIndex] ?? FILTERS[0];
  const completed = photos.filter(Boolean).length;

  function stopCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraOn(false);
  }

  // Attach active MediaStream reliably once <video> mounts.
  useEffect(() => {
    if (cameraOn && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [cameraOn]);

  // Always release the camera and clear countdown when leaving the page.
  useEffect(() => {
    return () => {
      if (countdownTimerRef.current !== null) {
        window.clearInterval(countdownTimerRef.current);
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, []);

  async function startCamera() {
    setFeedback(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setFeedback({
        kind: "error",
        text: "Camera isn't available here. Upload a photo instead.",
      });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", aspectRatio: 4 / 3 },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOn(true);
    } catch {
      setFeedback({
        kind: "error",
        text: "We couldn't access your camera. Check permissions or upload a photo instead.",
      });
    }
  }

  function handleShutter() {
    if (countdown !== null) return;
    if (!timerEnabled) {
      capture();
      return;
    }
    let remaining = 3;
    setCountdown(remaining);
    countdownTimerRef.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining > 0) {
        setCountdown(remaining);
        return;
      }
      if (countdownTimerRef.current !== null) {
        window.clearInterval(countdownTimerRef.current);
        countdownTimerRef.current = null;
      }
      setCountdown(null);
      capture();
    }, 1000);
  }

  function capture() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Store raw mirrored photo so users can switch filters anytime without double-applying.
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0);

    const next = [...photos];
    next[activeShot] = canvas.toDataURL("image/jpeg", 0.9);
    setPhotos(next);
    setIsFlashing(true);
    window.setTimeout(() => setIsFlashing(false), 180);
    setFeedback({ kind: "info", text: `Saved to shot ${activeShot + 1}.` });
    setActiveShot(nextEmptySlot(next, activeShot));
  }

  function handleUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setFeedback({ kind: "error", text: "Please choose an image file (JPEG, PNG, or WebP)." });
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      setFeedback({ kind: "error", text: "Could not read that image. Try another photo." });
    };
    reader.onload = () => {
      const next = [...photos];
      next[activeShot] = String(reader.result);
      setPhotos(next);
      // Stop live preview so the uploaded photo is immediately visible.
      if (cameraOn) stopCamera();
      setFeedback({ kind: "info", text: `Uploaded to shot ${activeShot + 1}.` });
      setActiveShot(nextEmptySlot(next, activeShot));
    };
    reader.readAsDataURL(file);
  }

  function clearShot(index: number) {
    const next = [...photos];
    next[index] = null;
    setPhotos(next);
    setActiveShot(index);
    setFeedback(null);
  }

  function resetAll() {
    setPhotos([null, null, null, null]);
    setActiveShot(0);
    setFeedback(null);
  }

  async function runExport(action: "jpeg" | "pdf" | "print" | "cloud") {
    if (completed < 4 || exporting) return;
    setExporting(true);
    setFeedback(null);
    try {
      if (action === "jpeg") {
        await saveStripJpeg(photos, activeFilter.css, designId);
        setFeedback({ kind: "info", text: "JPEG strip saved." });
      } else if (action === "pdf") {
        await saveStripPdf(photos, activeFilter.css, designId);
        setFeedback({ kind: "info", text: "PDF strip saved." });
      } else if (action === "cloud") {
        const result = await saveSessionToCloud({
          mode,
          filterId: activeFilter.id,
          filterCss: activeFilter.css,
          designId,
          photos,
        });
        if (!result.ok) {
          setFeedback({ kind: "error", text: result.error ?? "Could not save to cloud." });
        } else {
          setFeedback({ kind: "info", text: "Saved to your account (kept for 30 days)." });
        }
      } else {
        const result = await printStrip(photos, activeFilter.css, designId);
        if (!result.ok && result.error) {
          setFeedback({ kind: "error", text: result.error });
        }
      }
    } catch {
      setFeedback({ kind: "error", text: "Could not export your strip. Please try again." });
    } finally {
      setExporting(false);
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#f6f0e5] text-[#173f31]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-2 bg-[repeating-linear-gradient(90deg,#b11f2a_0_46px,#f6f0e5_46px_58px,#1d6048_58px_104px,#f6f0e5_104px_116px)]" />
      <Snowflake className="pointer-events-none absolute -left-10 top-24 h-40 w-40 rotate-12 text-[#1d6048]/8" />
      <Snowflake className="pointer-events-none absolute -right-12 bottom-8 h-52 w-52 text-[#b11f2a]/7" />

      <header className="relative z-40 mx-auto flex w-full max-w-[1440px] items-center justify-between px-5 pb-5 pt-7 sm:px-9 lg:px-14">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-[#b3212d] text-[#fffaf1] shadow-[0_5px_14px_rgba(132,25,35,.2)]">
            <CameraIcon className="h-5 w-5" />
          </span>
          <span className="font-display text-[23px] font-bold tracking-[-0.03em]">cl1ck</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-2 rounded-full border border-[#d9cfbe] bg-white/55 px-4 py-2 text-xs font-bold uppercase tracking-[0.13em] text-[#5f705f] sm:flex">
            <span className="h-2 w-2 rounded-full bg-[#b3212d]" />
            {ACTIVE_THEME.statusPill}
          </div>
          <AuthBar />
        </div>
      </header>

      <section className="relative z-10 mx-auto grid w-full max-w-[1440px] gap-10 px-5 pb-12 sm:px-9 lg:grid-cols-[minmax(330px,0.8fr)_minmax(570px,1.35fr)] lg:items-center lg:gap-16 lg:px-14 lg:pb-16">
        <div className="mx-auto w-full max-w-xl lg:mx-0">
          <p className="mb-4 flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.22em] text-[#b3212d]">
            <span className="h-px w-7 bg-[#b3212d]" />
            {ACTIVE_THEME.eyebrow}
          </p>
          <h1 className="font-display max-w-[620px] text-[clamp(3rem,6.2vw,6.3rem)] font-semibold leading-[0.88] tracking-[-0.055em]">
            {ACTIVE_THEME.headlineStart}
            <span className="relative ml-[0.18em] inline-block italic text-[#b3212d]">
              {ACTIVE_THEME.headlineAccent}
              <svg
                className="absolute -bottom-3 left-0 w-full text-[#d4a940]"
                fill="none"
                viewBox="0 0 185 15"
              >
                <path
                  d="M2 11C45 2 123 2 183 8"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeWidth="3"
                />
              </svg>
            </span>
            <br />
            {ACTIVE_THEME.headlineEnd}
          </h1>
          <p className="mt-7 max-w-md text-[15px] leading-7 text-[#5b6b60] sm:text-base">
            {ACTIVE_THEME.description}
          </p>

          <div className="mt-8">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-extrabold">Who&apos;s joining?</h2>
              <span className="text-xs font-medium text-[#8a8f84]">Choose your setup</span>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {MODES.map((item) => {
                const selected = item.id === mode;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setMode(item.id)}
                    className={`group relative flex min-h-24 flex-col items-center justify-center rounded-2xl border px-2 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d6048] focus-visible:ring-offset-2 focus-visible:ring-offset-[#f6f0e5] ${
                      selected
                        ? "border-[#1d6048] bg-[#1d6048] text-white shadow-[0_10px_25px_rgba(26,82,62,.18)]"
                        : "border-[#d9cfbe] bg-white/50 text-[#486456] hover:-translate-y-0.5 hover:border-[#aab5a8] hover:bg-white/80"
                    }`}
                  >
                    {selected && (
                      <span className="absolute right-2.5 top-2.5 grid h-4 w-4 place-items-center rounded-full bg-[#f3d16e] text-[10px] font-bold text-[#173f31]">
                        ✓
                      </span>
                    )}
                    {!selected && item.live && (
                      <span className="absolute right-2 top-2 rounded-full bg-[#e3f0e9] px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.06em] text-[#1d6048]">
                        Live
                      </span>
                    )}
                    <PeopleIcon count={item.people} />
                    <span className="mt-1 text-sm font-extrabold">{item.label}</span>
                    <span
                      className={`text-[10px] ${selected ? "text-white/65" : "text-[#8a958d]"}`}
                    >
                      {item.note}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-5 flex items-start gap-3 rounded-2xl border border-[#e1d6c5] bg-[#fbf7ef]/80 p-4">
            <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#f1dfb0] text-[#8b6616]">
              <Snowflake className="h-4 w-4" />
            </span>
            <div className="flex-1 text-xs leading-5 text-[#69756c]">
              {selectedMode.live ? (
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <p>
                    <strong className="text-[#324f40]">{selectedMode.label} live booth ready.</strong>{" "}
                    Start a shared room and send the link to join together.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const code = crypto.randomUUID().replace(/-/g, "").slice(0, 8);
                      router.push(`/booth/${code}?host=1`);
                    }}
                    className="shrink-0 rounded-xl bg-[#1d6048] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#174f39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d6048]"
                  >
                    Create live link
                  </button>
                </div>
              ) : (
                <p>
                  <strong className="text-[#324f40]">Solo mode selected.</strong> We&apos;ll guide
                  you through four festive shots. Use your camera or upload photos you already love.
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[760px]">
          <div className="absolute -left-5 -top-5 h-20 w-20 rounded-full border border-[#c9bda9]/60 sm:-left-9 sm:-top-8 sm:h-28 sm:w-28" />
          <div className="absolute -left-2 -top-2 h-5 w-5 rounded-full bg-[#d5ad3d] sm:-left-4 sm:-top-3" />
          <div className="relative overflow-hidden rounded-[30px] border border-white/70 bg-[#fffdf8]/85 p-3 shadow-[0_30px_80px_rgba(58,60,42,.14)] backdrop-blur sm:rounded-[38px] sm:p-5">
            <div className="relative overflow-hidden rounded-[22px] bg-[#183d31] p-3 sm:rounded-[29px] sm:p-5">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-white/5 to-transparent" />
              <div className="mb-3 flex items-center justify-between px-1 text-white/70 sm:mb-4">
                <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em]">
                  <span
                    className={`h-2 w-2 rounded-full ${cameraOn ? "animate-pulse bg-[#e6484f]" : "bg-[#f0ca61]/70"}`}
                  />
                  {cameraOn ? "Camera live" : "Booth preview"}
                </div>
                <div className="flex items-center gap-3 text-[10px] font-semibold">
                  {cameraOn && (
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="rounded-full border border-white/25 px-2.5 py-0.5 text-white/80 transition hover:border-white/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f0ca61]"
                    >
                      Stop camera
                    </button>
                  )}
                  <span>Shot {activeShot + 1} of 4</span>
                </div>
              </div>

              <div className="grid gap-3 sm:gap-4 md:grid-cols-[minmax(0,1fr)_116px]">
                <div className="relative aspect-[4/3] overflow-hidden rounded-[17px] bg-[#e9e1d2]">
                  {cameraOn ? (
                    <video
                      autoPlay
                      muted
                      playsInline
                      ref={videoRef}
                      className="h-full w-full scale-x-[-1] object-cover"
                      style={{ filter: activeFilter.css }}
                    />
                  ) : photos[activeShot] ? (
                    <img
                      alt={`Holiday booth shot ${activeShot + 1}`}
                      className="h-full w-full object-cover"
                      src={photos[activeShot]!}
                      style={{ filter: activeFilter.css }}
                    />
                  ) : (
                    <div className="holiday-scene absolute inset-0 flex items-center justify-center">
                      <div className="absolute left-[10%] top-[12%] h-2 w-2 rounded-full bg-white/80" />
                      <div className="absolute right-[13%] top-[18%] h-1.5 w-1.5 rounded-full bg-white/70" />
                      <Snowflake className="absolute right-[6%] top-[8%] h-12 w-12 text-white/30" />
                      <div className="relative flex flex-col items-center pb-14 pt-0 sm:pb-10 sm:pt-2">
                        <div className="grid h-20 w-20 place-items-center rounded-full border-[6px] border-[#bc2934] bg-[#f8e4c4] shadow-lg sm:h-28 sm:w-28 sm:border-8">
                          <CameraIcon className="h-9 w-9 text-[#173f31] sm:h-12 sm:w-12" />
                        </div>
                        <p className="font-display relative z-10 mt-2 text-lg font-bold sm:mt-4 sm:text-xl">
                          Ready when you are
                        </p>
                        <p className="relative z-10 mt-0.5 text-[11px] text-[#64746a] sm:text-xs">
                          Camera or upload, your choice
                        </p>
                      </div>
                      <svg
                        className="absolute bottom-0 left-0 w-full"
                        viewBox="0 0 600 100"
                        fill="none"
                      >
                        <path
                          d="M0 55C102 8 179 88 296 47c113-39 207-9 304 12v41H0V55Z"
                          fill="#fff"
                          fillOpacity=".68"
                        />
                        <path
                          d="M0 79c104-25 179 9 281-5 128-18 202-20 319 4v22H0V79Z"
                          fill="#fff"
                        />
                      </svg>
                    </div>
                  )}
                  {countdown !== null && (
                    <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center bg-[#102c23]/45 backdrop-blur-[2px]">
                      <span className="font-display text-8xl font-bold text-[#f0ca61] drop-shadow-lg">
                        {countdown}
                      </span>
                    </div>
                  )}
                  {isFlashing && <div className="absolute inset-0 z-30 bg-white" />}
                  <div className="pointer-events-none absolute inset-3 rounded-xl border border-white/35" />
                  <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-[#102c23]/80 px-3 py-1.5 text-[10px] font-semibold text-white backdrop-blur">
                    <PeopleIcon count={selectedMode.people} />
                    {selectedMode.label} framing
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2 md:grid-cols-1 md:grid-rows-4">
                  {photos.map((photo, index) => (
                    <div key={index} className="group relative aspect-[4/3]">
                      <button
                        type="button"
                        aria-label={`Select shot ${index + 1}`}
                        aria-pressed={index === activeShot}
                        onClick={() => setActiveShot(index)}
                        className={`relative h-full w-full overflow-hidden rounded-xl border-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f0ca61] ${
                          index === activeShot
                            ? "border-[#f0ca61] shadow-[0_0_0_2px_rgba(240,202,97,.2)]"
                            : "border-white/10 opacity-70 hover:opacity-100"
                        }`}
                      >
                        {photo ? (
                          <img
                            src={photo}
                            alt={`Shot ${index + 1}`}
                            className="h-full w-full object-cover"
                            style={{ filter: activeFilter.css }}
                          />
                        ) : (
                          <span className="grid h-full w-full place-items-center bg-[#244b3e] text-xs font-bold text-white/55">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                        )}
                      </button>
                      {photo && (
                        <button
                          type="button"
                          aria-label={`Clear shot ${index + 1}`}
                          onClick={() => clearShot(index)}
                          className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-[#102c23]/85 text-[11px] font-bold text-white opacity-90 transition hover:bg-[#b3212d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f0ca61] sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white/50">
                    Filter
                  </span>
                  {FILTERS.map((f, i) => (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={i === filterIndex}
                      onClick={() => setFilterIndex(i)}
                      className={`rounded-full border px-3 py-1 text-[11px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f0ca61] ${
                        i === filterIndex
                          ? "border-[#f0ca61] bg-[#f0ca61] text-[#173f31]"
                          : "border-white/20 text-white/65 hover:border-white/40 hover:text-white"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    aria-pressed={timerEnabled}
                    onClick={() => setTimerEnabled((v) => !v)}
                    className={`rounded-full border px-3 py-1 text-[11px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f0ca61] ${
                      timerEnabled
                        ? "border-[#f0ca61] bg-[#f0ca61] text-[#173f31]"
                        : "border-white/20 text-white/65 hover:border-white/40 hover:text-white"
                    }`}
                  >
                    3s timer
                  </button>
                </div>

                {completed > 0 && (
                  <button
                    type="button"
                    onClick={resetAll}
                    className="rounded-full px-2.5 py-1 text-[11px] font-bold text-white/60 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f0ca61]"
                  >
                    Start over
                  </button>
                )}
              </div>

              {feedback && (
                <p
                  role={feedback.kind === "error" ? "alert" : "status"}
                  className={`mt-3 rounded-xl px-3 py-2 text-center text-xs font-medium ${
                    feedback.kind === "error"
                      ? "bg-[#7d2529]/75 text-white"
                      : "bg-[#244b3e] text-[#f0ca61]"
                  }`}
                >
                  {feedback.text}
                </p>
              )}

              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:mt-4 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={countdown !== null}
                  onClick={cameraOn ? handleShutter : startCamera}
                  className="flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#b3212d] px-3 text-sm font-extrabold text-white shadow-[0_7px_18px_rgba(121,19,29,.25)] transition hover:bg-[#9e1924] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f0ca61] active:scale-[.98] disabled:opacity-60"
                >
                  <CameraIcon className="h-5 w-5 shrink-0" />
                  {countdown !== null
                    ? `Capturing in ${countdown}...`
                    : cameraOn
                      ? "Take photo"
                      : "Start camera"}
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/25 bg-white/10 px-3 text-sm font-extrabold text-white transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f0ca61] active:scale-[.98]"
                >
                  <UploadIcon className="h-5 w-5 shrink-0" />
                  Upload photo
                </button>
                <input
                  accept="image/*"
                  className="hidden"
                  onChange={handleUpload}
                  ref={fileInputRef}
                  type="file"
                />
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 px-1">
                <span className="text-[10px] font-semibold text-white/45">
                  {completed}/4 memories captured
                </span>
                <div className="flex gap-1.5">
                  {photos.map((photo, index) => (
                    <span
                      key={index}
                      className={`h-1.5 rounded-full transition-all ${
                        photo
                          ? "w-5 bg-[#f0ca61]"
                          : index === activeShot
                            ? "w-5 bg-white/55"
                            : "w-1.5 bg-white/20"
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white/50">
                  Strip
                </span>
                {STRIP_DESIGNS.map((design) => {
                  const selected = design.id === designId;
                  return (
                    <button
                      key={design.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setDesignId(design.id)}
                      className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f0ca61] ${
                        selected
                          ? "border-[#f0ca61] bg-[#f0ca61] text-[#173f31]"
                          : "border-white/20 text-white/65 hover:border-white/40 hover:text-white"
                      }`}
                    >
                      <span
                        className={`h-2.5 w-2.5 rounded-full border ${
                          selected ? "border-[#173f31]/40" : "border-white/50"
                        }`}
                        style={{ backgroundColor: design.background }}
                      />
                      {design.label}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <button
                  type="button"
                  onClick={() => runExport("jpeg")}
                  disabled={completed < 4 || exporting}
                  className="min-h-11 rounded-xl bg-[#1d6048] px-3 text-xs font-extrabold text-white transition hover:bg-[#174f39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f0ca61] disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white/55"
                >
                  {exporting ? "Working..." : "Save JPEG"}
                </button>
                <button
                  type="button"
                  onClick={() => runExport("pdf")}
                  disabled={completed < 4 || exporting}
                  className="min-h-11 rounded-xl bg-[#b3212d] px-3 text-xs font-extrabold text-white transition hover:bg-[#9e1924] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f0ca61] disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white/55"
                >
                  {exporting ? "Working..." : "Save PDF"}
                </button>
                <button
                  type="button"
                  onClick={() => runExport("print")}
                  disabled={completed < 4 || exporting}
                  className="min-h-11 rounded-xl border border-white/25 px-3 text-xs font-extrabold text-white transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f0ca61] disabled:cursor-not-allowed disabled:border-white/15 disabled:text-white/55"
                >
                  Print
                </button>
                <button
                  type="button"
                  onClick={() => runExport("cloud")}
                  disabled={completed < 4 || exporting}
                  className="min-h-11 rounded-xl border border-[#f0ca61]/60 bg-[#f0ca61]/15 px-3 text-xs font-extrabold text-[#f0ca61] transition hover:bg-[#f0ca61]/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f0ca61] disabled:cursor-not-allowed disabled:border-white/15 disabled:bg-white/10 disabled:text-white/55"
                >
                  {exporting ? "Working..." : "Save to cloud"}
                </button>
              </div>
            </div>
          </div>
          <div className="absolute -bottom-5 -right-3 flex rotate-3 items-center gap-2 rounded-lg bg-[#f0ca61] px-4 py-2 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#49390f] shadow-md sm:-bottom-6 sm:right-8">
            <Snowflake className="h-4 w-4" />
            {ACTIVE_THEME.sticker}
          </div>
        </div>
      </section>

      <footer className="relative z-10 mx-auto flex w-full max-w-[1440px] flex-col items-center justify-between gap-3 border-t border-[#d9cfbe]/70 px-5 py-5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8a8f84] sm:flex-row sm:px-9 lg:px-14">
        <span>Made for gathering</span>
        <span className="normal-case tracking-normal">
          Photos stay on your device unless you sign in and save (30-day cloud retention).
        </span>
      </footer>
    </main>
  );
}
