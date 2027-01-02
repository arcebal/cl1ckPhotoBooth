"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AuthBar } from "@/components/auth-bar";
import { Cl1ckLogo } from "@/components/cl1ck-logo";
import { StripLightbox } from "@/components/strip-lightbox";
import { ThemeMotif } from "@/components/theme-motif";
import { CameraIcon, UploadIcon } from "@/components/icons";
import { useToast } from "@/components/toast";
import {
  FILTERS,
  STRIP_DESIGNS,
  type GifStyle,
  type StripDesignId,
  composeStrip,
  coverCropRect,
  downloadBlobUrl,
  printStrip,
  renderBoomerangGif,
  saveStripGif,
  saveStripJpeg,
  saveStripPdf,
} from "@/lib/strip";
import { saveSessionToCloud } from "@/lib/supabase/sessions";

const HOLD_DURATION_MS = 850;
const RING_RADIUS = 56;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function nextEmptySlot(photos: Array<string | null>, current: number): number {
  const after = photos.findIndex((p, i) => i > current && p === null);
  if (after !== -1) return after;
  const before = photos.findIndex((p) => p === null);
  if (before !== -1) return before;
  return current;
}

export default function SoloBoothPage() {
  const { notify } = useToast();
  const [phase, setPhase] = useState<"capture" | "preview">("capture");
  const [photos, setPhotos] = useState<Array<string | null>>([null, null, null, null]);
  const [activeShot, setActiveShot] = useState(0);
  const [cameraOn, setCameraOn] = useState(false);
  const [isFlashing, setIsFlashing] = useState(false);
  const [timerEnabled, setTimerEnabled] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [previewSlot, setPreviewSlot] = useState<number | null>(null);
  const [filterIndex, setFilterIndex] = useState(0);
  const [designId, setDesignId] = useState<StripDesignId>("classic");
  const [stripPreviewUrl, setStripPreviewUrl] = useState<string | null>(null);
  const [stripZoomOpen, setStripZoomOpen] = useState(false);
  const [previewTab, setPreviewTab] = useState<"strip" | "gif">("strip");
  const [gifStyle, setGifStyle] = useState<GifStyle>("strip");
  const [gifPreviewUrl, setGifPreviewUrl] = useState<string | null>(null);
  const [gifRendering, setGifRendering] = useState(false);
  const [motionClips, setMotionClips] = useState<Array<string[] | null>>([null, null, null, null]);
  const [exporting, setExporting] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);
  const [isHolding, setIsHolding] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const autoNextTimerRef = useRef<number | null>(null);
  const photosRef = useRef<Array<string | null>>(photos);
  const activeShotRef = useRef<number>(activeShot);
  const motionClipsRef = useRef<Array<string[] | null>>(motionClips);
  const gifPreviewKeyRef = useRef<string>("");
  const gifUrlRef = useRef<string | null>(null);
  const holdRafRef = useRef<number | null>(null);
  const holdStartRef = useRef<number>(0);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);
  useEffect(() => {
    activeShotRef.current = activeShot;
  }, [activeShot]);
  useEffect(() => {
    motionClipsRef.current = motionClips;
  }, [motionClips]);
  useEffect(() => {
    return () => {
      if (gifUrlRef.current) URL.revokeObjectURL(gifUrlRef.current);
    };
  }, []);

  const activeFilter = FILTERS[filterIndex] ?? FILTERS[0];
  const completed = photos.filter(Boolean).length;

  function stopCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraOn(false);
  }

  useEffect(() => {
    if (phase === "capture" && cameraOn && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [cameraOn, phase]);

  function cancelCountdown() {
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    if (autoNextTimerRef.current !== null) {
      window.clearTimeout(autoNextTimerRef.current);
      autoNextTimerRef.current = null;
    }
    setCountdown(null);
  }

  useEffect(() => {
    return () => {
      cancelCountdown();
      if (holdRafRef.current !== null) cancelAnimationFrame(holdRafRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, []);

  const stripPreviewKeyRef = useRef<string>("");

  // Render live composed strip preview whenever in preview phase or user tweaks filter/design.
  useEffect(() => {
    if (phase !== "preview" || completed < 4) return;
    let cancelled = false;
    const key = `${designId}|${activeFilter.css}`;
    composeStrip(photos, activeFilter.css, designId)
      .then((canvas) => {
        if (!cancelled) {
          stripPreviewKeyRef.current = key;
          setStripPreviewUrl(canvas.toDataURL("image/jpeg", 0.92));
        }
      })
      .catch(() => {
        if (!cancelled) notify("error", "Could not render strip preview.");
      });
    return () => {
      cancelled = true;
    };
  }, [phase, photos, activeFilter.css, designId, completed, notify]);

  // Render live animated Boomerang GIF whenever the user opens the Boomerang preview tab.
  useEffect(() => {
    if (phase !== "preview" || previewTab !== "gif" || completed < 4) return;
    let cancelled = false;
    const key = `${gifStyle}|${designId}|${activeFilter.css}`;
    setGifRendering(true);
    renderBoomerangGif({
      photos,
      motionClips,
      filterCss: activeFilter.css,
      designId,
      style: gifStyle,
    })
      .then(({ url }) => {
        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        if (gifUrlRef.current) URL.revokeObjectURL(gifUrlRef.current);
        gifUrlRef.current = url;
        gifPreviewKeyRef.current = key;
        setGifPreviewUrl(url);
      })
      .catch(() => {
        if (!cancelled) notify("error", "Could not render boomerang GIF preview.");
      })
      .finally(() => {
        if (!cancelled) setGifRendering(false);
      });
    return () => {
      cancelled = true;
    };
  }, [phase, previewTab, gifStyle, designId, activeFilter.css, photos, motionClips, completed, notify]);

  async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      notify("error", "Camera isn't available here. Upload a photo instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", aspectRatio: 4 / 3 },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOn(true);
      setPreviewSlot(null);
    } catch {
      notify("error", "Couldn't access your camera. Check permissions or upload a photo.");
    }
  }

  function cancelHold() {
    if (holdRafRef.current !== null) {
      cancelAnimationFrame(holdRafRef.current);
      holdRafRef.current = null;
    }
    setIsHolding(false);
    setHoldProgress(0);
  }

  function beginHold() {
    if (cameraOn) return;
    cancelHold();
    setIsHolding(true);
    holdStartRef.current = performance.now();

    const tick = (now: number) => {
      const elapsed = now - holdStartRef.current;
      const pct = Math.min(elapsed / HOLD_DURATION_MS, 1);
      setHoldProgress(pct);
      if (pct >= 1) {
        cancelHold();
        void startCamera();
        return;
      }
      holdRafRef.current = requestAnimationFrame(tick);
    };

    holdRafRef.current = requestAnimationFrame(tick);
  }

  function startCountdownForSlot(slot: number) {
    let remaining = 3;
    setActiveShot(slot);
    activeShotRef.current = slot;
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
      const nextPhotos = capture(slot);
      if (!nextPhotos) return;
      const hasEmpty = nextPhotos.some((p) => p === null);
      if (timerEnabled && hasEmpty) {
        const nextSlot = nextEmptySlot(nextPhotos, slot);
        autoNextTimerRef.current = window.setTimeout(() => {
          autoNextTimerRef.current = null;
          startCountdownForSlot(nextSlot);
        }, 650);
      }
    }, 1000);
  }

  function handleShutter() {
    if (countdown !== null || autoNextTimerRef.current !== null) {
      cancelCountdown();
      return;
    }
    // If inspecting a captured shot, "Retake" returns to live view without snapping yet.
    if (previewSlot !== null) {
      setActiveShot(previewSlot);
      setPreviewSlot(null);
      return;
    }
    if (!timerEnabled) {
      capture();
      return;
    }
    startCountdownForSlot(activeShotRef.current);
  }

  function snapMiniFrame(): string | null {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return null;
    const c = document.createElement("canvas");
    c.width = 320;
    c.height = 240;
    const cx = c.getContext("2d");
    if (!cx) return null;
    const crop = coverCropRect(video.videoWidth, video.videoHeight, c.width, c.height);
    cx.translate(c.width, 0);
    cx.scale(-1, 1);
    cx.drawImage(video, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.62);
  }

  function recordMotionBurst(slot: number, heroUrl: string) {
    // Grab 3 quick frames around capture so each strip slot animates as a boomerang.
    const frames: string[] = [heroUrl];
    const t1 = window.setTimeout(() => {
      const f = snapMiniFrame();
      if (f) frames.push(f);
      const t2 = window.setTimeout(() => {
        const f2 = snapMiniFrame();
        if (f2) frames.push(f2);
        const nextClips = [...motionClipsRef.current];
        nextClips[slot] = frames;
        motionClipsRef.current = nextClips;
        setMotionClips(nextClips);
      }, 150);
      void t2;
    }, 150);
    void t1;
  }

  function capture(slotOverride?: number): Array<string | null> | null {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return null;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0);

    const slot = slotOverride ?? activeShotRef.current;
    const heroUrl = canvas.toDataURL("image/jpeg", 0.9);
    const next = [...photosRef.current];
    next[slot] = heroUrl;
    photosRef.current = next;
    const nextSlot = nextEmptySlot(next, slot);
    activeShotRef.current = nextSlot;
    setPhotos(next);
    setIsFlashing(true);
    window.setTimeout(() => setIsFlashing(false), 180);
    setActiveShot(nextSlot);
    recordMotionBurst(slot, heroUrl);
    return next;
  }

  function handleUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      notify("error", "Please choose an image file (JPEG, PNG, or WebP).");
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      notify("error", "Could not read that image. Try another photo.");
    };
    reader.onload = () => {
      const next = [...photos];
      next[activeShot] = String(reader.result);
      setPhotos(next);
      if (cameraOn) stopCamera();
      setPreviewSlot(activeShot);
      setActiveShot(nextEmptySlot(next, activeShot));
    };
    reader.readAsDataURL(file);
  }

  function selectShot(index: number) {
    setActiveShot(index);
    setPreviewSlot(photos[index] ? (previewSlot === index ? null : index) : null);
  }

  function clearShot(index: number) {
    const next = [...photos];
    next[index] = null;
    setPhotos(next);
    const nextClips = [...motionClips];
    nextClips[index] = null;
    setMotionClips(nextClips);
    setActiveShot(index);
    if (previewSlot === index) setPreviewSlot(null);
    if (phase === "preview") setPhase("capture");
  }

  function resetAll() {
    cancelCountdown();
    setPhotos([null, null, null, null]);
    setMotionClips([null, null, null, null]);
    setActiveShot(0);
    setPreviewSlot(null);
    setStripPreviewUrl(null);
    setPreviewTab("strip");
    if (gifUrlRef.current) {
      URL.revokeObjectURL(gifUrlRef.current);
      gifUrlRef.current = null;
    }
    setGifPreviewUrl(null);
    setPhase("capture");
  }

  async function runExport(action: "jpeg" | "pdf" | "gif" | "print" | "cloud") {
    if (completed < 4 || exporting) return;
    setExporting(true);
    const currentKey = `${designId}|${activeFilter.css}`;
    const gifKey = `${gifStyle}|${designId}|${activeFilter.css}`;
    const cachedStrip =
      stripPreviewUrl && stripPreviewKeyRef.current === currentKey ? stripPreviewUrl : null;
    try {
      if (action === "jpeg") {
        await saveStripJpeg(photos, activeFilter.css, designId, cachedStrip);
      } else if (action === "pdf") {
        await saveStripPdf(photos, activeFilter.css, designId, cachedStrip);
      } else if (action === "gif") {
        if (gifPreviewUrl && gifPreviewKeyRef.current === gifKey) {
          downloadBlobUrl(gifPreviewUrl, "gif");
        } else {
          await saveStripGif(photos, activeFilter.css, designId, gifStyle, motionClips);
        }
      } else if (action === "cloud") {
        const result = await saveSessionToCloud({
          mode: "solo",
          filterId: activeFilter.id,
          filterCss: activeFilter.css,
          designId,
          photos,
          preRenderedStripDataUrl: cachedStrip,
        });
        if (!result.ok) {
          notify("error", result.error ?? "Sign in first to save your strip to the cloud.");
        } else {
          notify("success", "Saved to your account (My strips · 30 days).");
        }
      } else {
        const result = await printStrip(photos, activeFilter.css, designId, cachedStrip);
        if (!result.ok && result.error) {
          notify("error", result.error);
        }
      }
    } catch {
      notify("error", "Could not export your strip. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  const dashOffset = RING_CIRCUMFERENCE * (1 - holdProgress);

  return (
    <main className="relative min-h-screen overflow-hidden bg-[var(--t-bg)] text-[var(--t-text)]">
      <div className="theme-stripe pointer-events-none absolute inset-x-0 top-0 h-2" />
      <ThemeMotif className="pointer-events-none absolute -left-10 top-24 h-40 w-40 rotate-12 text-[var(--t-secondary)]/10" />
      <ThemeMotif className="pointer-events-none absolute -right-12 bottom-8 h-52 w-52 text-[var(--t-primary)]/10" />

      <header className="relative z-40 mx-auto flex w-full max-w-[1160px] items-center justify-between px-5 pb-5 pt-7 sm:px-9">
        <Link href="/" className="flex items-center">
          <Cl1ckLogo className="h-10 sm:h-11" />
        </Link>
        <div className="flex items-center gap-3">
          <span className="hidden rounded-full border border-[var(--t-card-border)] bg-[var(--t-card)] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--t-muted)] sm:inline-block">
            {phase === "preview" ? "Preview strip" : "Solo booth"}
          </span>
          <AuthBar />
        </div>
      </header>

      <section className="relative z-10 mx-auto w-full max-w-[920px] px-5 pb-14 sm:px-9">
        <div className="overflow-hidden rounded-[28px] bg-[var(--t-dark)] p-4 shadow-[0_30px_80px_rgba(0,0,0,.22)] sm:p-6">
          {phase === "capture" ? (
            <>
              <div className="mb-3 flex items-center justify-between px-1 text-white/75 sm:mb-4">
                <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em]">
                  <span
                    className={`h-2 w-2 rounded-full ${cameraOn ? "animate-pulse bg-[#e6484f]" : "bg-[var(--t-gold)]/70"}`}
                  />
                  {cameraOn ? "Camera live" : "Solo booth"}
                </div>
                <div className="flex items-center gap-3 text-[10px] font-semibold">
                  {cameraOn && (
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="rounded-full border border-white/25 px-2.5 py-0.5 text-white/80 transition hover:border-white/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-gold)]"
                    >
                      Stop camera
                    </button>
                  )}
                  <span>Shot {activeShot + 1} of 4</span>
                </div>
              </div>

              <div className="grid gap-3 sm:gap-4 md:grid-cols-[minmax(0,1fr)_124px]">
                <div className="relative aspect-[4/3] overflow-hidden rounded-[18px] bg-[#e9e1d2]">
                  {cameraOn ? (
                    <video
                      autoPlay
                      muted
                      playsInline
                      ref={videoRef}
                      className="h-full w-full scale-x-[-1] object-cover"
                      style={{ filter: activeFilter.css }}
                    />
                  ) : (
                    <div className="holiday-scene absolute inset-0 flex items-center justify-center">
                      <ThemeMotif
                        className="absolute right-[6%] top-[8%] h-12 w-12 text-white/30"
                        sizeClassName="text-4xl"
                      />
                      <div className="relative flex flex-col items-center">
                        {/* Hold-to-start circular progress button */}
                        <button
                          type="button"
                          aria-label="Hold to start camera"
                          onPointerDown={beginHold}
                          onPointerUp={cancelHold}
                          onPointerLeave={cancelHold}
                          onPointerCancel={cancelHold}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              void startCamera();
                            }
                          }}
                          className={`group relative grid h-32 w-32 select-none touch-none place-items-center rounded-full transition-transform duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--t-gold)] ${
                            isHolding ? "scale-95" : "hover:scale-105"
                          }`}
                        >
                          <svg
                            className="absolute inset-0 h-full w-full -rotate-90"
                            viewBox="0 0 128 128"
                          >
                            <circle
                              cx="64"
                              cy="64"
                              r={RING_RADIUS}
                              fill="#f8e4c4"
                              stroke="var(--t-primary)"
                              strokeWidth="8"
                            />
                            <circle
                              cx="64"
                              cy="64"
                              r={RING_RADIUS}
                              fill="none"
                              stroke="var(--t-gold)"
                              strokeLinecap="round"
                              strokeWidth="8"
                              strokeDasharray={RING_CIRCUMFERENCE}
                              strokeDashoffset={dashOffset}
                            />
                          </svg>
                          <CameraIcon className="relative z-10 h-11 w-11 text-[var(--t-dark)]" />
                        </button>
                        <p className="font-display relative z-10 mt-4 text-lg font-bold sm:text-xl">
                          {isHolding ? "Keep holding…" : "Ready when you are"}
                        </p>
                        <p className="relative z-10 mt-0.5 text-xs text-[#64746a]">
                          {isHolding
                            ? `${Math.round(holdProgress * 100)}% — starting camera`
                            : "Hold the camera button to start, or upload below"}
                        </p>
                      </div>
                    </div>
                  )}

                  {previewSlot !== null && photos[previewSlot] && (
                    <div className="absolute inset-0 z-10 bg-[var(--t-dark-soft)]">
                      <img
                        alt={`Preview shot ${previewSlot + 1}`}
                        className="h-full w-full object-cover"
                        src={photos[previewSlot]!}
                        style={{ filter: activeFilter.css }}
                      />
                      <button
                        type="button"
                        onClick={() => setPreviewSlot(null)}
                        className="absolute right-3 top-3 rounded-full bg-[var(--t-dark-soft)]/85 px-3 py-1.5 text-[11px] font-bold text-white backdrop-blur transition hover:bg-[var(--t-dark)]"
                      >
                        {cameraOn ? "Back to live" : "Close preview"}
                      </button>
                      <span className="absolute bottom-3 left-3 rounded-full bg-[var(--t-dark-soft)]/80 px-3 py-1 text-[10px] font-semibold text-[var(--t-gold)]">
                        Shot {previewSlot + 1} preview
                      </span>
                    </div>
                  )}
                  {countdown !== null && (
                    <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center bg-[var(--t-dark-soft)]/45 backdrop-blur-[2px]">
                      <span className="font-display text-8xl font-bold text-[var(--t-gold)] drop-shadow-lg">
                        {countdown}
                      </span>
                    </div>
                  )}
                  {isFlashing && <div className="absolute inset-0 z-30 bg-white" />}
                  <div className="pointer-events-none absolute inset-3 rounded-xl border border-white/35" />
                </div>

                <div className="grid grid-cols-4 gap-2 md:grid-cols-1 md:grid-rows-4">
                  {photos.map((photo, index) => (
                    <div key={index} className="group relative aspect-[4/3]">
                      <button
                        type="button"
                        aria-label={photo ? `Preview shot ${index + 1}` : `Select shot ${index + 1}`}
                        aria-pressed={index === activeShot}
                        onClick={() => selectShot(index)}
                        className={`relative h-full w-full overflow-hidden rounded-xl border-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-gold)] ${
                          previewSlot === index
                            ? "border-[var(--t-gold)] ring-2 ring-[var(--t-gold)]/40"
                            : index === activeShot
                              ? "border-[var(--t-gold)] shadow-[0_0_0_2px_rgba(240,202,97,.2)]"
                              : "border-white/10 opacity-75 hover:opacity-100"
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
                          <span className="grid h-full w-full place-items-center bg-[var(--t-dark-soft)] text-xs font-bold text-white/55">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                        )}
                      </button>
                      {photo && (
                        <button
                          type="button"
                          aria-label={`Clear shot ${index + 1}`}
                          onClick={() => clearShot(index)}
                          className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-[var(--t-dark-soft)]/85 text-[11px] font-bold text-white opacity-90 transition hover:bg-[var(--t-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-gold)] sm:opacity-0 sm:group-hover:opacity-100"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
                  <span className="mr-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-white/50 sm:mr-1 sm:tracking-[0.14em]">
                    Filter
                  </span>
                  {FILTERS.map((f, i) => (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={i === filterIndex}
                      onClick={() => setFilterIndex(i)}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition sm:px-3 ${
                        i === filterIndex
                          ? "border-[var(--t-gold)] bg-[var(--t-gold)] text-[var(--t-dark)]"
                          : "border-white/20 text-white/65 hover:border-white/40 hover:text-white"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5 sm:border-l sm:border-white/15 sm:pl-2.5">
                    <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/50">
                      Timer
                    </span>
                    <button
                      type="button"
                      aria-pressed={timerEnabled}
                      onClick={() => setTimerEnabled((v) => !v)}
                      className={`rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                        timerEnabled
                          ? "border-[var(--t-gold)] bg-[var(--t-gold)] text-[var(--t-dark)]"
                          : "border-white/20 text-white/65 hover:border-white/40 hover:text-white"
                      }`}
                    >
                      3s auto
                    </button>
                  </div>
                  {completed > 0 && (
                    <button
                      type="button"
                      onClick={resetAll}
                      className="rounded-full px-2.5 py-1 text-[11px] font-bold text-white/60 transition hover:bg-white/10 hover:text-white"
                    >
                      Start over
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                {cameraOn && (
                  <button
                    type="button"
                    onClick={handleShutter}
                    className="flex min-h-12 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[var(--t-primary)] px-4 text-sm font-extrabold text-white shadow-[0_7px_18px_rgba(121,19,29,.25)] transition hover:bg-[var(--t-primary)] active:scale-[.98]"
                  >
                    <CameraIcon className="h-5 w-5 shrink-0" />
                    {countdown !== null
                      ? `Shot ${activeShot + 1} in ${countdown}… (tap to stop)`
                      : previewSlot !== null
                        ? `Retake shot ${previewSlot + 1}`
                        : timerEnabled
                          ? "Start 3s auto (all 4)"
                          : "Take photo"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex min-h-12 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/25 bg-white/10 px-4 text-sm font-extrabold text-white transition hover:bg-white/15 active:scale-[.98]"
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
                          ? "w-5 bg-[var(--t-gold)]"
                          : index === activeShot
                            ? "w-5 bg-white/55"
                            : "w-1.5 bg-white/20"
                      }`}
                    />
                  ))}
                </div>
              </div>

              {completed === 4 && (
                <button
                  type="button"
                  onClick={() => setPhase("preview")}
                  className="anim-stagger-rise mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--t-gold)] px-4 text-sm font-extrabold text-[var(--t-dark)] shadow-[0_10px_24px_rgba(240,202,97,.25)] transition hover:bg-[var(--t-gold)]"
                >
                  Preview strip &amp; export →
                </button>
              )}
            </>
          ) : (
            /* Phase 2: Preview & Export (Strip design + Filter tweak + Download / Save) */
            <div className="anim-stagger-rise">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 px-1 text-white/80">
                <button
                  type="button"
                  onClick={() => setPhase("capture")}
                  className="shrink-0 whitespace-nowrap rounded-full border border-white/25 px-3 py-1 text-xs font-bold transition hover:border-white/50 hover:text-white"
                >
                  ← Back to shots
                </button>
                <div className="flex rounded-full border border-white/20 bg-black/25 p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    aria-pressed={previewTab === "strip"}
                    onClick={() => setPreviewTab("strip")}
                    className={`rounded-full px-3 py-1 transition ${
                      previewTab === "strip"
                        ? "bg-[var(--t-gold)] text-[var(--t-dark)]"
                        : "text-white/70 hover:text-white"
                    }`}
                  >
                    Static strip
                  </button>
                  <button
                    type="button"
                    aria-pressed={previewTab === "gif"}
                    onClick={() => setPreviewTab("gif")}
                    className={`rounded-full px-3 py-1 transition ${
                      previewTab === "gif"
                        ? "bg-[var(--t-gold)] text-[var(--t-dark)]"
                        : "text-white/70 hover:text-white"
                    }`}
                  >
                    Boomerang
                  </button>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-[1.45fr_1fr]">
                <div
                  className="flex h-[380px] items-center justify-center overflow-hidden rounded-[18px] p-5 sm:h-[420px]"
                  style={{
                    background:
                      "radial-gradient(circle at 50% 42%, rgba(240,202,97,0.14), transparent 60%), var(--t-dark-soft)",
                  }}
                >
                  {previewTab === "gif" ? (
                    gifRendering || !gifPreviewUrl ? (
                      <span className="text-xs text-white/60">Rendering boomerang GIF…</span>
                    ) : (
                      <button
                        type="button"
                        aria-label="View full boomerang GIF"
                        onClick={() => setStripZoomOpen(true)}
                        className="group relative flex max-h-full max-w-full cursor-zoom-in items-center justify-center"
                      >
                        <img
                          src={gifPreviewUrl}
                          alt="Animated boomerang GIF preview"
                          className="max-h-[340px] max-w-full rounded-lg object-contain shadow-[0_18px_40px_rgba(0,0,0,.38)] sm:max-h-[380px]"
                        />
                        <span className="pointer-events-none absolute bottom-2 right-2 rounded-full bg-black/70 px-2.5 py-1 text-[10px] font-bold text-white opacity-0 transition group-hover:opacity-100">
                          Click to enlarge
                        </span>
                      </button>
                    )
                  ) : stripPreviewUrl ? (
                    <button
                      type="button"
                      aria-label="View full photo strip"
                      onClick={() => setStripZoomOpen(true)}
                      className="group relative flex max-h-full max-w-full cursor-zoom-in items-center justify-center"
                    >
                      <img
                        src={stripPreviewUrl}
                        alt="Composed photo strip preview"
                        className="max-h-[340px] max-w-full rounded-lg object-contain shadow-[0_18px_40px_rgba(0,0,0,.38)] sm:max-h-[380px]"
                      />
                      <span className="pointer-events-none absolute bottom-2 right-2 rounded-full bg-black/70 px-2.5 py-1 text-[10px] font-bold text-white opacity-0 transition group-hover:opacity-100">
                        Click to enlarge
                      </span>
                    </button>
                  ) : (
                    <span className="text-xs text-white/60">Rendering strip preview…</span>
                  )}
                </div>

                <div className="flex flex-col justify-between gap-4 rounded-[18px] bg-[var(--t-dark-soft)] p-4">
                  <div className="space-y-4">
                    {previewTab === "gif" && (
                      <div>
                        <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-white/55">
                          Boomerang style
                        </p>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            aria-pressed={gifStyle === "strip"}
                            onClick={() => setGifStyle("strip")}
                            className={`flex-1 rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                              gifStyle === "strip"
                                ? "border-[var(--t-gold)] bg-[var(--t-gold)] text-[var(--t-dark)]"
                                : "border-white/20 text-white/70 hover:border-white/40 hover:text-white"
                            }`}
                          >
                            Strip GIF
                          </button>
                          <button
                            type="button"
                            aria-pressed={gifStyle === "plain"}
                            onClick={() => setGifStyle("plain")}
                            className={`flex-1 rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                              gifStyle === "plain"
                                ? "border-[var(--t-gold)] bg-[var(--t-gold)] text-[var(--t-dark)]"
                                : "border-white/20 text-white/70 hover:border-white/40 hover:text-white"
                            }`}
                          >
                            Plain 2×2
                          </button>
                        </div>
                      </div>
                    )}

                    {(previewTab === "strip" || gifStyle === "strip") && (
                      <div>
                        <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-white/55">
                          Strip design
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {STRIP_DESIGNS.map((design) => {
                            const selected = design.id === designId;
                            return (
                              <button
                                key={design.id}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => setDesignId(design.id)}
                                className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                                  selected
                                    ? "border-[var(--t-gold)] bg-[var(--t-gold)] text-[var(--t-dark)]"
                                    : "border-white/20 text-white/70 hover:border-white/40 hover:text-white"
                                }`}
                              >
                                <span
                                  className={`h-2.5 w-2.5 rounded-full border ${
                                    selected ? "border-[var(--t-dark)]/40" : "border-white/50"
                                  }`}
                                  style={{ backgroundColor: design.background }}
                                />
                                {design.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div>
                      <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-white/55">
                        Filter
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {FILTERS.map((f, i) => (
                          <button
                            key={f.id}
                            type="button"
                            aria-pressed={i === filterIndex}
                            onClick={() => setFilterIndex(i)}
                            className={`rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                              i === filterIndex
                                ? "border-[var(--t-gold)] bg-[var(--t-gold)] text-[var(--t-dark)]"
                                : "border-white/20 text-white/70 hover:border-white/40 hover:text-white"
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-white/55">
                      Export
                    </p>
                    {previewTab === "gif" ? (
                      <button
                        type="button"
                        onClick={() => runExport("gif")}
                        disabled={exporting || gifRendering}
                        className="min-h-11 w-full rounded-xl bg-[var(--t-primary)] px-3 text-xs font-extrabold text-white transition hover:bg-[var(--t-primary)] disabled:opacity-50"
                      >
                        {exporting || gifRendering ? "Creating GIF..." : "Save Boomerang GIF"}
                      </button>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => runExport("jpeg")}
                          disabled={exporting}
                          className="min-h-11 rounded-xl bg-[var(--t-secondary)] px-3 text-xs font-extrabold text-white transition hover:bg-[var(--t-secondary)] disabled:opacity-50"
                        >
                          {exporting ? "Working..." : "Save JPEG"}
                        </button>
                        <button
                          type="button"
                          onClick={() => runExport("pdf")}
                          disabled={exporting}
                          className="min-h-11 rounded-xl bg-[var(--t-primary)] px-3 text-xs font-extrabold text-white transition hover:bg-[var(--t-primary)] disabled:opacity-50"
                        >
                          {exporting ? "Working..." : "Save PDF"}
                        </button>
                        <button
                          type="button"
                          onClick={() => runExport("print")}
                          disabled={exporting}
                          className="min-h-11 rounded-xl border border-white/25 px-3 text-xs font-extrabold text-white transition hover:bg-white/15 disabled:opacity-50"
                        >
                          Print
                        </button>
                        <button
                          type="button"
                          onClick={() => runExport("cloud")}
                          disabled={exporting}
                          className="min-h-11 rounded-xl border border-[var(--t-gold)]/60 bg-[var(--t-gold)]/15 px-3 text-xs font-extrabold text-[var(--t-gold)] transition hover:bg-[var(--t-gold)]/25 disabled:opacity-50"
                        >
                          {exporting ? "Working..." : "Save to cloud"}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {stripZoomOpen && (previewTab === "gif" ? gifPreviewUrl : stripPreviewUrl) && (
        <StripLightbox
          src={(previewTab === "gif" ? gifPreviewUrl : stripPreviewUrl) as string}
          alt={previewTab === "gif" ? "Animated boomerang GIF" : "Composed photo strip"}
          caption={
            previewTab === "gif"
              ? `boomerang · ${gifStyle} · ${activeFilter.label}`
              : `${designId} · ${activeFilter.label}`
          }
          onClose={() => setStripZoomOpen(false)}
        />
      )}
    </main>
  );
}
