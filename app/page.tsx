"use client";

import { useRef, useState } from "react";

type Mode = "solo" | "duo" | "group";

const modes: Array<{ id: Mode; label: string; note: string; people: number }> = [
  { id: "solo", label: "Solo", note: "Just you", people: 1 },
  { id: "duo", label: "Duo", note: "Two is merry", people: 2 },
  { id: "group", label: "Group", note: "The whole crew", people: 3 },
];

const filters = [
  { label: "None", css: "none" },
  { label: "Warm", css: "saturate(1.15) sepia(0.25) hue-rotate(-8deg)" },
  { label: "Vintage", css: "saturate(0.65) sepia(0.45) contrast(0.95)" },
  { label: "Cool", css: "saturate(0.9) hue-rotate(12deg) contrast(1.05)" },
  { label: "Noir", css: "grayscale(1) contrast(1.1)" },
];

function CameraIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M4.75 7.75h2.1l1.2-2h7.9l1.2 2h2.1c.97 0 1.75.78 1.75 1.75v8c0 .97-.78 1.75-1.75 1.75H4.75A1.75 1.75 0 0 1 3 17.5v-8c0-.97.78-1.75 1.75-1.75Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
      <circle cx="12" cy="13" r="3.25" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

function PeopleIcon({ count }: { count: number }) {
  const positions = count === 1 ? [12] : count === 2 ? [8.5, 15.5] : [6, 12, 18];
  return (
    <svg className="h-7 w-9" viewBox="0 0 24 20" fill="none" xmlns="http://www.w3.org/2000/svg">
      {positions.map((x, index) => (
        <g key={x} opacity={count === 3 && index !== 1 ? 0.84 : 1}>
          <circle cx={x} cy="6" r="2.35" fill="currentColor" />
          <path
            d={`M${x - 3.5} 16c.15-3 1.3-5 3.5-5s3.35 2 3.5 5`}
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth="2"
          />
        </g>
      ))}
    </svg>
  );
}

function Snowflake({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M12 2v20M3.34 7l17.32 10M3.34 17 20.66 7M12 2l-2 2m2-2 2 2m-2 18-2-2m2 2 2-2M3.34 7l2.73.73M3.34 7l.63-2.76m16.69 12.77-2.73-.73m2.73.73-.63 2.76M3.34 17l.63 2.76M3.34 17l2.73-.73M20.66 7l-.63-2.76M20.66 7l-2.73.73"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.3"
      />
    </svg>
  );
}

function download(filename: string, href: string) {
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  a.click();
}

export default function Home() {
  const [mode, setMode] = useState<Mode>("solo");
  const [photos, setPhotos] = useState<Array<string | null>>([null, null, null, null]);
  const [activeShot, setActiveShot] = useState(0);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [isFlashing, setIsFlashing] = useState(false);
  const [filter, setFilter] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedMode = modes.find((m) => m.id === mode)!;
  const completed = photos.filter(Boolean).length;

  async function startCamera() {
    setCameraError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera isn't available here. Try uploading a photo instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", aspectRatio: 4 / 3 },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOn(true);
      window.setTimeout(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      }, 0);
    } catch {
      setCameraError("We couldn't access your camera. Upload a favourite photo instead.");
    }
  }

  function stopCamera() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
  }

  function capture() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0);
    const next = [...photos];
    next[activeShot] = canvas.toDataURL("image/jpeg", 0.88);
    setPhotos(next);
    setIsFlashing(true);
    window.setTimeout(() => setIsFlashing(false), 180);
    setActiveShot((c) => Math.min(c + 1, 3));
  }

  function upload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const next = [...photos];
      next[activeShot] = String(reader.result);
      setPhotos(next);
      setActiveShot((c) => Math.min(c + 1, 3));
    };
    reader.readAsDataURL(file);
    event.target.value = "";
  }

  function composeStrip(): Promise<HTMLCanvasElement> {
    return new Promise((resolve) => {
      const W = 1600;
      const H = 760;
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#f6f0e5";
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#b3212d";
      ctx.fillRect(0, 0, W, 18);
      ctx.fillStyle = "#173f31";
      ctx.font = "700 44px Georgia, serif";
      ctx.fillText("cl1ck", 70, 96);
      ctx.fillStyle = "#5b6b60";
      ctx.font = "500 24px sans-serif";
      ctx.fillText("Christmas photo strip", 70, 136);

      const gap = 24;
      const margin = 60;
      const top = 190;
      const w = (W - margin * 2 - gap * 3) / 4;
      const h = 420;

      let loaded = 0;
      const total = 4;
      photos.forEach((src, i) => {
        const x = margin + i * (w + gap);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x - 12, top - 12, w + 24, h + 120);
        if (!src) {
          ctx.fillStyle = "#244b3e";
          ctx.font = "700 40px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(`0${i + 1}`, x + w / 2, top + h / 2);
          ctx.textAlign = "left";
          loaded++;
          if (loaded === total) resolve(canvas);
          return;
        }
        const img = new Image();
        img.onload = () => {
          ctx.drawImage(img, x, top, w, h);
          loaded++;
          if (loaded === total) resolve(canvas);
        };
        img.onerror = () => {
          loaded++;
          if (loaded === total) resolve(canvas);
        };
        img.src = src;
      });
    });
  }

  async function saveJpeg() {
    const canvas = await composeStrip();
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      download("cl1ck-strip.jpg", url);
      URL.revokeObjectURL(url);
    }, "image/jpeg", 0.92);
  }

  async function savePdf() {
    const { jsPDF } = await import("jspdf");
    const canvas = await composeStrip();
    const pdf = new jsPDF({ orientation: "landscape", unit: "px", format: [1600, 760] });
    pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, 1600, 760);
    pdf.save("cl1ck-strip.pdf");
  }

  function printStrip() {
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(
      `<html><head><title>cl1ck strip</title><style>
        body{margin:0;background:#f6f0e5;font-family:sans-serif}
        img{width:100vw;display:block}
      </style></head><body><img id="strip" alt="photo strip" /></body></html>`
    );
    composeStrip().then((canvas) => {
      const img = w.document.getElementById("strip") as HTMLImageElement;
      img.src = canvas.toDataURL("image/jpeg");
      img.onload = () => w.print();
    });
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#f6f0e5] text-[#173f31]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-2 bg-[repeating-linear-gradient(90deg,#b11f2a_0_46px,#f6f0e5_46px_58px,#1d6048_58px_104px,#f6f0e5_104px_116px)]" />
      <Snowflake className="pointer-events-none absolute -left-10 top-24 h-40 w-40 rotate-12 text-[#1d6048]/8" />
      <Snowflake className="pointer-events-none absolute -right-12 bottom-8 h-52 w-52 text-[#b11f2a]/7" />

      <header className="relative z-10 mx-auto flex w-full max-w-[1440px] items-center justify-between px-5 pb-5 pt-7 sm:px-9 lg:px-14">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-[#b3212d] text-[#fffaf1] shadow-[0_5px_14px_rgba(132,25,35,.2)]">
            <CameraIcon className="h-5 w-5" />
          </span>
          <span className="font-display text-[21px] font-bold tracking-[-0.03em]">Merry Moments</span>
        </div>
        <div className="hidden items-center gap-2 rounded-full border border-[#d9cfbe] bg-white/55 px-4 py-2 text-xs font-bold uppercase tracking-[0.13em] text-[#5f705f] sm:flex">
          <span className="h-2 w-2 rounded-full bg-[#b3212d]" />
          Holiday booth open
        </div>
      </header>

      <section className="relative z-10 mx-auto grid w-full max-w-[1440px] gap-10 px-5 pb-12 sm:px-9 lg:grid-cols-[minmax(330px,0.8fr)_minmax(570px,1.35fr)] lg:items-center lg:gap-16 lg:px-14 lg:pb-16">
        <div className="mx-auto w-full max-w-xl lg:mx-0">
          <p className="mb-4 flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.22em] text-[#b3212d]">
            <span className="h-px w-7 bg-[#b3212d]" />
            Season&apos;s greetings
          </p>
          <h1 className="font-display max-w-[620px] text-[clamp(3rem,6.2vw,6.3rem)] font-semibold leading-[0.88] tracking-[-0.055em]">
            Make it a
            <span className="relative ml-[0.18em] inline-block italic text-[#b3212d]">
              merry
              <svg className="absolute -bottom-3 left-0 w-full text-[#d4a940]" fill="none" viewBox="0 0 185 15">
                <path d="M2 11C45 2 123 2 183 8" stroke="currentColor" strokeLinecap="round" strokeWidth="3" />
              </svg>
            </span>
            <br />
            memory.
          </h1>
          <p className="mt-7 max-w-md text-[15px] leading-7 text-[#5b6b60] sm:text-base">
            Gather your favourite people, strike a festive pose, and take home a little holiday magic.
          </p>

          <div className="mt-8">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-extrabold">Who&apos;s joining?</h2>
              <span className="text-xs font-medium text-[#8a8f84]">Choose your setup</span>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {modes.map((item) => {
                const selected = item.id === mode;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMode(item.id)}
                    className={`group relative flex min-h-24 flex-col items-center justify-center rounded-2xl border px-2 transition-all duration-200 ${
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
                    <PeopleIcon count={item.people} />
                    <span className="mt-1 text-sm font-extrabold">{item.label}</span>
                    <span className={`text-[10px] ${selected ? "text-white/65" : "text-[#8a958d]"}`}>{item.note}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-5 flex items-start gap-3 rounded-2xl border border-[#e1d6c5] bg-[#fbf7ef]/80 p-4">
            <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#f1dfb0] text-[#8b6616]">
              <Snowflake className="h-4 w-4" />
            </span>
            <p className="text-xs leading-5 text-[#69756c]">
              <strong className="text-[#324f40]">{selectedMode.label} mode selected.</strong> We&apos;ll guide you
              through four festive shots. You can use your camera or add photos you already love.
            </p>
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
                  <span className="h-2 w-2 animate-pulse rounded-full bg-[#e6484f]" />
                  Booth preview
                </div>
                <span className="text-[10px] font-semibold">
                  Shot {activeShot + 1} of 4
                </span>
              </div>

              <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_116px] sm:gap-4">
                <div className="relative aspect-[4/3] overflow-hidden rounded-[17px] bg-[#e9e1d2]">
                  {cameraOn ? (
                    <video
                      autoPlay
                      muted
                      playsInline
                      ref={videoRef}
                      className="h-full w-full scale-x-[-1] object-cover"
                      style={{ filter: filters[filter].css }}
                    />
                  ) : photos[activeShot] ? (
                    <img
                      alt="Holiday booth shot"
                      className="h-full w-full object-cover"
                      src={photos[activeShot]!}
                      style={{ filter: filters[filter].css }}
                    />
                  ) : (
                    <div className="holiday-scene absolute inset-0 flex items-center justify-center">
                      <div className="absolute left-[10%] top-[12%] h-2 w-2 rounded-full bg-white/80" />
                      <div className="absolute right-[13%] top-[18%] h-1.5 w-1.5 rounded-full bg-white/70" />
                      <Snowflake className="absolute right-[6%] top-[8%] h-12 w-12 text-white/30" />
                      <div className="relative flex flex-col items-center pt-8">
                        <div className="relative">
                          <div className="absolute -left-10 -top-10 h-28 w-28 rounded-full border-8 border-[#bc2934] bg-[#f8e4c4] shadow-lg" />
                          <CameraIcon className="relative z-10 h-12 w-12 text-[#173f31]" />
                        </div>
                        <p className="relative z-10 mt-9 font-display text-xl font-bold">Ready when you are</p>
                        <p className="relative z-10 mt-1 text-xs text-[#64746a]">Camera or upload, your choice</p>
                      </div>
                      <svg className="absolute bottom-0 left-0 w-full" viewBox="0 0 600 100" fill="none">
                        <path d="M0 55C102 8 179 88 296 47c113-39 207-9 304 12v41H0V55Z" fill="#fff" fillOpacity=".68" />
                        <path d="M0 79c104-25 179 9 281-5 128-18 202-20 319 4v22H0V79Z" fill="#fff" />
                      </svg>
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
                    <button
                      key={index}
                      type="button"
                      aria-label={`Select shot ${index + 1}`}
                      onClick={() => setActiveShot(index)}
                      className={`relative aspect-[4/3] overflow-hidden rounded-xl border-2 transition ${
                        index === activeShot
                          ? "border-[#f0ca61] shadow-[0_0_0_2px_rgba(240,202,97,.2)]"
                          : "border-white/10 opacity-65 hover:opacity-100"
                      }`}
                    >
                      {photo ? (
                        <img src={photo} alt="" className="h-full w-full object-cover" style={{ filter: filters[filter].css }} />
                      ) : (
                        <span className="grid h-full w-full place-items-center bg-[#244b3e] text-xs font-bold text-white/55">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/50">Filter</span>
                {filters.map((f, i) => (
                  <button
                    key={f.label}
                    type="button"
                    onClick={() => setFilter(i)}
                    className={`rounded-full border px-3 py-1 text-[11px] font-bold ${
                      i === filter
                        ? "border-[#f0ca61] bg-[#f0ca61] text-[#173f31]"
                        : "border-white/20 text-white/65 hover:border-white/40 hover:text-white"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {cameraError && <p className="mt-3 rounded-xl bg-[#7d2529]/65 px-3 py-2 text-center text-xs text-white/90">{cameraError}</p>}

              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:mt-4">
                <button
                  type="button"
                  onClick={cameraOn ? capture : startCamera}
                  className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#b3212d] px-3 text-sm font-extrabold text-white shadow-[0_7px_18px_rgba(121,19,29,.25)] transition hover:bg-[#9e1924] active:scale-[.98]"
                >
                  <CameraIcon className="h-5 w-5" />
                  {cameraOn ? "Take photo" : "Start camera"}
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-3 text-sm font-extrabold text-white transition hover:bg-white/15 active:scale-[.98]"
                >
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path
                      d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 14v4.25c0 .97.78 1.75 1.75 1.75h10.5c.97 0 1.75-.78 1.75-1.75V14"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="1.8"
                    />
                  </svg>
                  Upload photo
                </button>
                <input accept="image/*" className="hidden" onChange={upload} ref={fileInputRef} type="file" />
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
                        photo ? "w-5 bg-[#f0ca61]" : index === activeShot ? "w-5 bg-white/55" : "w-1.5 bg-white/20"
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={saveJpeg}
                  disabled={completed < 4}
                  className="min-h-11 rounded-xl bg-[#1d6048] px-3 text-xs font-extrabold text-white transition hover:bg-[#174f39] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  Save JPEG
                </button>
                <button
                  type="button"
                  onClick={savePdf}
                  disabled={completed < 4}
                  className="min-h-11 rounded-xl bg-[#b3212d] px-3 text-xs font-extrabold text-white transition hover:bg-[#9e1924] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  Save PDF
                </button>
                <button
                  type="button"
                  onClick={printStrip}
                  disabled={completed < 4}
                  className="min-h-11 rounded-xl border border-white/25 px-3 text-xs font-extrabold text-white transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-35"
                >
                  Print
                </button>
              </div>
            </div>
          </div>
          <div className="absolute -bottom-5 -right-3 flex rotate-3 items-center gap-2 rounded-lg bg-[#f0ca61] px-4 py-2 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#49390f] shadow-md sm:-bottom-6 sm:right-8">
            <Snowflake className="h-4 w-4" />
            Merry & bright
          </div>
        </div>
      </section>

      <footer className="relative z-10 mx-auto flex w-full max-w-[1440px] flex-col items-center justify-between gap-3 border-t border-[#d9cfbe]/70 px-5 py-5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8a8f84] sm:flex-row sm:px-9 lg:px-14">
        <span>Made for gathering</span>
        <span className="normal-case tracking-normal">Photos stay on your device.</span>
      </footer>
    </main>
  );
}
