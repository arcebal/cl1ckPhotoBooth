import {
  ACTIVE_THEME,
  EVENT_THEMES,
  SINULOG_PREVIEW_COOKIE,
  resolveThemeForTime,
  type EventTheme,
  type EventThemeId,
  type SinulogPreviewMode,
} from "@/lib/theme";

export type FilterId = "none" | "warm" | "vintage" | "cool" | "noir";

export interface FilterOption {
  id: FilterId;
  label: string;
  css: string;
}

export const FILTERS: FilterOption[] = [
  { id: "none", label: "None", css: "none" },
  { id: "warm", label: "Warm", css: "saturate(1.15) sepia(0.25) hue-rotate(-8deg)" },
  { id: "vintage", label: "Vintage", css: "saturate(0.65) sepia(0.45) contrast(0.95)" },
  { id: "cool", label: "Cool", css: "saturate(0.9) hue-rotate(12deg) contrast(1.05)" },
  { id: "noir", label: "Noir", css: "grayscale(1) contrast(1.1)" },
];

export type StripDesignId = "classic" | "vertical" | "evergreen";

export interface StripDesign {
  id: StripDesignId;
  label: string;
  layout: "horizontal" | "vertical";
  width: number;
  height: number;
  background: string;
  accentBar: string;
  frameBg: string;
  titleColor: string;
  subtitleColor: string;
  slotBg: string;
  slotTextColor: string;
}

export const STRIP_DESIGNS: StripDesign[] = [
  {
    id: "classic",
    label: "Classic",
    layout: "horizontal",
    width: 1600,
    height: 600,
    background: "#f6f0e5",
    accentBar: "#b3212d",
    frameBg: "#ffffff",
    titleColor: "#173f31",
    subtitleColor: "#5b6b60",
    slotBg: "#e9e1d2",
    slotTextColor: "#244b3e",
  },
  {
    id: "vertical",
    label: "4-Cut",
    layout: "vertical",
    width: 640,
    height: 1990,
    background: "#f6f0e5",
    accentBar: "#d4a940",
    frameBg: "#ffffff",
    titleColor: "#173f31",
    subtitleColor: "#5b6b60",
    slotBg: "#e9e1d2",
    slotTextColor: "#244b3e",
  },
  {
    id: "evergreen",
    label: "Evergreen",
    layout: "horizontal",
    width: 1600,
    height: 600,
    background: "#173f31",
    accentBar: "#f0ca61",
    frameBg: "#fbf7ef",
    titleColor: "#f6f0e5",
    subtitleColor: "#d9e6dc",
    slotBg: "#244b3e",
    slotTextColor: "#f0ca61",
  },
];

export interface CropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

/**
 * Compute a centered "object-cover" source rectangle so images fill
 * destination slots without stretching or squishing.
 */
export function coverCropRect(srcW: number, srcH: number, dstW: number, dstH: number): CropRect {
  if (srcW <= 0 || srcH <= 0 || dstW <= 0 || dstH <= 0) {
    return { sx: 0, sy: 0, sw: Math.max(srcW, 0), sh: Math.max(srcH, 0) };
  }
  const srcRatio = srcW / srcH;
  const dstRatio = dstW / dstH;

  if (srcRatio > dstRatio) {
    const sw = srcH * dstRatio;
    return { sx: (srcW - sw) / 2, sy: 0, sw, sh: srcH };
  }

  const sh = srcW / dstRatio;
  return { sx: 0, sy: (srcH - sh) / 2, sw: srcW, sh };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load photo."));
    img.src = src;
  });
}

function triggerDownload(filename: string, href: string) {
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function revokeLater(url: string) {
  // Delay revocation so mobile browsers finish reading the blob before it disappears.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function stripFilename(ext: "jpg" | "pdf" | "gif"): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `cl1ck - ${yyyy}-${mm}-${dd}.${ext}`;
}

function getCurrentClientTheme(): EventTheme {
  if (typeof document !== "undefined") {
    const id = document.documentElement.dataset.theme as EventThemeId | undefined;
    if (id && EVENT_THEMES[id]) {
      let previewMode: SinulogPreviewMode = "auto";
      if (id === "sinulog") {
        const match = document.cookie.match(new RegExp(`(?:^|; )${SINULOG_PREVIEW_COOKIE}=(day|night)`));
        if (match?.[1] === "day" || match?.[1] === "night") previewMode = match[1];
      }
      return resolveThemeForTime(id, new Date(), previewMode);
    }
  }
  return ACTIVE_THEME;
}

function drawSinulogSparkle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r * 0.28, cy - r * 0.28);
  ctx.lineTo(cx + r, cy);
  ctx.lineTo(cx + r * 0.28, cy + r * 0.28);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r * 0.28, cy + r * 0.28);
  ctx.lineTo(cx - r, cy);
  ctx.lineTo(cx - r * 0.28, cy - r * 0.28);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSinulogCrown(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = "#ffd23f";
  ctx.strokeStyle = "#6e0e1a";
  ctx.lineWidth = Math.max(1, 2 * s);
  ctx.beginPath();
  ctx.moveTo(-22 * s, 10 * s);
  ctx.lineTo(-18 * s, -10 * s);
  ctx.lineTo(-7 * s, 0);
  ctx.lineTo(0, -14 * s);
  ctx.lineTo(7 * s, 0);
  ctx.lineTo(18 * s, -10 * s);
  ctx.lineTo(22 * s, 10 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cross atop crown
  ctx.strokeStyle = "#c8102e";
  ctx.lineWidth = Math.max(1.2, 2.6 * s);
  ctx.beginPath();
  ctx.moveTo(0, -24 * s);
  ctx.lineTo(0, -14 * s);
  ctx.moveTo(-5 * s, -19 * s);
  ctx.lineTo(5 * s, -19 * s);
  ctx.stroke();
  ctx.restore();
}

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawSinulogCornerBanderitas(
  ctx: CanvasRenderingContext2D,
  W: number,
  scale: number,
  isNight: boolean
) {
  const flagColors = isNight
    ? ["#e61e3a", "#ffd23f", "#2ec4b6", "#d946ef", "#fb923c"]
    : ["#c8102e", "#f5b800", "#0d9488", "#ea580c", "#b91c1c"];
  const drawStrand = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number) => {
    ctx.save();
    ctx.strokeStyle = isNight ? "rgba(255,210,63,0.45)" : "rgba(110,14,26,0.45)";
    ctx.lineWidth = Math.max(1, 2 * scale);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.stroke();

    const n = 5;
    for (let i = 0; i < n; i++) {
      const t0 = i / n + 0.03;
      const t1 = (i + 1) / n - 0.03;
      const tm = (t0 + t1) / 2;
      const pt = (t: number) => ({
        x: (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1,
        y: (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1,
      });
      const p0 = pt(t0);
      const p1 = pt(t1);
      const pm = pt(tm);
      ctx.fillStyle = flagColors[i % flagColors.length];
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(pm.x, pm.y + 42 * scale);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  drawStrand(-8 * scale, 18 * scale, 115 * scale, 42 * scale, 228 * scale, -4 * scale);
  drawStrand(W + 8 * scale, 18 * scale, W - 115 * scale, 42 * scale, W - 228 * scale, -4 * scale);
}

function drawSinulogRibbonBanner(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  bw: number,
  bh: number,
  scale: number,
  isNight: boolean,
  logoImg: HTMLImageElement | null
) {
  ctx.save();
  ctx.translate(cx, cy);

  // Drop shadow behind ribbon
  ctx.save();
  ctx.shadowColor = isNight ? "rgba(255,210,63,0.28)" : "rgba(94,17,22,0.18)";
  ctx.shadowBlur = 16 * scale;
  ctx.shadowOffsetY = 5 * scale;

  // Red swallowtail ribbon tails (left & right)
  ctx.fillStyle = isNight ? "#d61a3c" : "#b91c1c";
  ctx.strokeStyle = isNight ? "#ffd23f" : "#7a101d";
  ctx.lineWidth = Math.max(1, 2.5 * scale);
  const tailW = 66 * scale;
  const hw = bw / 2;
  const hh = bh / 2;
  // Left tail
  ctx.beginPath();
  ctx.moveTo(-hw + 22 * scale, -hh + 12 * scale);
  ctx.lineTo(-hw - tailW, -hh + 28 * scale);
  ctx.lineTo(-hw - tailW + 26 * scale, 10 * scale);
  ctx.lineTo(-hw - tailW, hh + 30 * scale);
  ctx.lineTo(-hw + 26 * scale, hh + 8 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Right tail
  ctx.beginPath();
  ctx.moveTo(hw - 22 * scale, -hh + 12 * scale);
  ctx.lineTo(hw + tailW, -hh + 28 * scale);
  ctx.lineTo(hw + tailW - 26 * scale, 10 * scale);
  ctx.lineTo(hw + tailW, hh + 30 * scale);
  ctx.lineTo(hw - 26 * scale, hh + 8 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden arched main ribbon body
  ctx.fillStyle = isNight ? "#2c1227" : "#f5b800";
  ctx.strokeStyle = isNight ? "#ffd23f" : "#d49200";
  ctx.lineWidth = Math.max(1.2, 3 * scale);
  ctx.beginPath();
  ctx.moveTo(-hw, -hh + 10 * scale);
  ctx.quadraticCurveTo(0, -hh - 26 * scale, hw, -hh + 10 * scale);
  ctx.lineTo(hw - 8 * scale, hh + 8 * scale);
  ctx.quadraticCurveTo(0, hh - 20 * scale, -hw + 8 * scale, hh + 8 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Uploaded transparent Sinulog 2027 logo on top of the ribbon
  if (logoImg) {
    const logoW = bw * 0.94;
    const logoH = logoW * ((logoImg.naturalHeight || 170) / (logoImg.naturalWidth || 876));
    ctx.save();
    if (isNight) {
      ctx.shadowColor = "rgba(255,210,63,0.5)";
      ctx.shadowBlur = 12 * scale;
    }
    ctx.drawImage(logoImg, -logoW / 2, -logoH / 2 - 4 * scale, logoW, logoH);
    ctx.restore();
  }

  ctx.restore();
}

function drawSinulogVivaBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  isNight: boolean
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.14);
  ctx.shadowColor = "rgba(0,0,0,0.16)";
  ctx.shadowBlur = 10 * scale;
  ctx.shadowOffsetY = 3 * scale;
  ctx.fillStyle = isNight ? "#2c1227" : "#ffffff";
  ctx.strokeStyle = isNight ? "#ffd23f" : "#f3eadb";
  ctx.lineWidth = Math.max(1.5, 4 * scale);
  roundedRectPath(ctx, -74 * scale, -34 * scale, 148 * scale, 68 * scale, 18 * scale);
  ctx.fill();
  ctx.stroke();
  ctx.shadowColor = "transparent";
  ctx.fillStyle = isNight ? "#ffd23f" : "#b91c1c";
  ctx.textAlign = "center";
  ctx.font = `900 ${Math.round(25 * scale)}px Georgia, serif`;
  ctx.fillText("VIVA!", 0, -4 * scale);
  ctx.font = `800 ${Math.round(16 * scale)}px system-ui, sans-serif`;
  ctx.fillText("PIT SENYOR!", 0, 20 * scale);
  ctx.restore();
}

function drawSinulogEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(0.12);
  // Die-cut white backing with soft shadow
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.18)";
  ctx.shadowBlur = 12 * s;
  ctx.shadowOffsetY = 4 * s;
  ctx.fillStyle = "#fffdf7";
  ctx.beginPath();
  ctx.moveTo(0, -44 * s);
  ctx.quadraticCurveTo(22 * s, -34 * s, 24 * s, -12 * s);
  ctx.quadraticCurveTo(44 * s, 4 * s, 42 * s, 32 * s);
  ctx.quadraticCurveTo(0, 48 * s, -42 * s, 32 * s);
  ctx.quadraticCurveTo(-44 * s, 4 * s, -24 * s, -12 * s);
  ctx.quadraticCurveTo(-22 * s, -34 * s, 0, -44 * s);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Crimson royal cape
  ctx.fillStyle = "#a8181f";
  ctx.strokeStyle = "#6e0e1a";
  ctx.lineWidth = Math.max(1, 2 * s);
  ctx.beginPath();
  ctx.moveTo(0, -8 * s);
  ctx.quadraticCurveTo(30 * s, 4 * s, 34 * s, 28 * s);
  ctx.quadraticCurveTo(0, 40 * s, -34 * s, 28 * s);
  ctx.quadraticCurveTo(-30 * s, 4 * s, 0, -8 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gold filigree swirls on cape
  ctx.strokeStyle = "#ffd23f";
  ctx.lineWidth = Math.max(1, 1.8 * s);
  ctx.beginPath();
  ctx.moveTo(-20 * s, 14 * s);
  ctx.quadraticCurveTo(-12 * s, 8 * s, -15 * s, 22 * s);
  ctx.moveTo(20 * s, 14 * s);
  ctx.quadraticCurveTo(12 * s, 8 * s, 15 * s, 22 * s);
  ctx.stroke();

  // Gold front robe + white collar
  ctx.fillStyle = "#f5b800";
  ctx.beginPath();
  ctx.moveTo(0, -8 * s);
  ctx.lineTo(13 * s, 31 * s);
  ctx.lineTo(-13 * s, 31 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#fffdf7";
  ctx.beginPath();
  ctx.arc(0, -6 * s, 8 * s, 0, Math.PI);
  ctx.fill();

  // Hair curls + smiling face
  ctx.fillStyle = "#5c2c16";
  ctx.beginPath();
  ctx.arc(-11 * s, -14 * s, 6 * s, 0, Math.PI * 2);
  ctx.arc(11 * s, -14 * s, 6 * s, 0, Math.PI * 2);
  ctx.arc(-9 * s, -6 * s, 5 * s, 0, Math.PI * 2);
  ctx.arc(9 * s, -6 * s, 5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f3cba5";
  ctx.strokeStyle = "#6e0e1a";
  ctx.lineWidth = Math.max(1, 1.4 * s);
  ctx.beginPath();
  ctx.arc(0, -14 * s, 11 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#3b1d14";
  ctx.beginPath();
  ctx.arc(-3.5 * s, -14 * s, 1.4 * s, 0, Math.PI * 2);
  ctx.arc(3.5 * s, -14 * s, 1.4 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#a8181f";
  ctx.beginPath();
  ctx.arc(0, -12 * s, 3 * s, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  drawSinulogCrown(ctx, 0, -28 * s, 0.72 * s);
  ctx.restore();
}

function drawSinulogDrum(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(0.1);
  // White die-cut sticker outline
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.16)";
  ctx.shadowBlur = 10 * s;
  ctx.shadowOffsetY = 3 * s;
  ctx.fillStyle = "#fffdf7";
  ctx.beginPath();
  ctx.arc(0, 0, 38 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Golden feather peeking behind drum
  ctx.save();
  ctx.rotate(0.45);
  ctx.fillStyle = "#f5b800";
  ctx.strokeStyle = "#7a101d";
  ctx.lineWidth = Math.max(1, 1.5 * s);
  ctx.beginPath();
  ctx.ellipse(2 * s, -22 * s, 7 * s, 18 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Drumsticks
  ctx.strokeStyle = "#7c3f1d";
  ctx.lineWidth = Math.max(1.5, 3 * s);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-28 * s, -22 * s);
  ctx.lineTo(-4 * s, -6 * s);
  ctx.moveTo(28 * s, -18 * s);
  ctx.lineTo(6 * s, -6 * s);
  ctx.stroke();

  // Drum body
  ctx.fillStyle = "#c8102e";
  ctx.strokeStyle = "#5e1116";
  ctx.lineWidth = Math.max(1, 2 * s);
  roundedRectPath(ctx, -22 * s, -6 * s, 44 * s, 26 * s, 5 * s);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#fff8ea";
  ctx.beginPath();
  ctx.ellipse(0, -6 * s, 22 * s, 7 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Gold zigzag lacing
  ctx.strokeStyle = "#f5b800";
  ctx.lineWidth = Math.max(1, 2.5 * s);
  ctx.beginPath();
  ctx.moveTo(-19 * s, -2 * s);
  ctx.lineTo(-10 * s, 16 * s);
  ctx.lineTo(0, -2 * s);
  ctx.lineTo(10 * s, 16 * s);
  ctx.lineTo(19 * s, -2 * s);
  ctx.stroke();
  ctx.restore();
}

interface SinulogAssets {
  logo: HTMLImageElement | null;
  nino: HTMLImageElement | null;
  drum: HTMLImageElement | null;
}

let sinulogAssetsPromise: Promise<SinulogAssets> | null = null;
function loadSinulogAssets(): Promise<SinulogAssets> {
  if (!sinulogAssetsPromise) {
    sinulogAssetsPromise = Promise.all([
      loadImage("/sinulog-2027.png").catch(() => null),
      loadImage("/sinulog-sticker-nino.png").catch(() => null),
      loadImage("/sinulog-sticker-drum.png").catch(() => null),
    ]).then(([logo, nino, drum]) => ({ logo, nino, drum }));
  }
  return sinulogAssetsPromise;
}

function drawStickerImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  targetH: number,
  rotateRad: number,
  scale: number,
  isNight: boolean
) {
  const ratio = (img.naturalWidth || 1) / (img.naturalHeight || 1);
  const w = targetH * ratio;
  const h = targetH;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotateRad);
  ctx.shadowColor = isNight ? "rgba(255,210,63,0.35)" : "rgba(60,20,10,0.24)";
  ctx.shadowBlur = 14 * scale;
  ctx.shadowOffsetY = 5 * scale;
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
}

function drawSinulogBackdrop(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  design: StripDesign,
  scale: number,
  isNight: boolean,
  logoImg: HTMLImageElement | null
) {
  ctx.save();
  const isVertical = design.layout === "vertical";

  if (isNight) {
    // Golden sunburst rays radiating behind header
    ctx.save();
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = "#ffd23f";
    const ox = isVertical ? W / 2 : W - 240 * scale;
    const oy = isVertical ? 140 * scale : 90 * scale;
    for (let i = 0; i < 12; i++) {
      const a0 = (Math.PI * 2 * i) / 12 - 0.12;
      const a1 = a0 + 0.14;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox + Math.cos(a0) * 380 * scale, oy + Math.sin(a0) * 380 * scale);
      ctx.lineTo(ox + Math.cos(a1) * 380 * scale, oy + Math.sin(a1) * 380 * scale);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  if (isVertical) {
    drawSinulogCornerBanderitas(ctx, W, scale, isNight);
    if (logoImg) {
      const logoW = 430 * scale;
      const logoH = logoW * ((logoImg.naturalHeight || 170) / (logoImg.naturalWidth || 876));
      ctx.save();
      ctx.shadowColor = isNight ? "rgba(255, 210, 63, 0.55)" : "rgba(94, 17, 22, 0.18)";
      ctx.shadowBlur = 14 * scale;
      ctx.shadowOffsetY = 4 * scale;
      ctx.drawImage(logoImg, (W - logoW) / 2, 138 * scale - logoH / 2, logoW, logoH);
      ctx.restore();
    }
  }

  ctx.restore();
}

function drawSinulogStickers(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  design: StripDesign,
  scale: number,
  isNight: boolean,
  assets: SinulogAssets
) {
  ctx.save();
  const isVertical = design.layout === "vertical";
  const palette = isNight
    ? ["#ffd23f", "#2ec4b6", "#e61e3a", "#d946ef"]
    : ["#c8102e", "#f5b800", "#0d9488", "#ea580c"];

  if (isVertical) {
    // Confetti dots & diamonds down outer margins (never blocking faces)
    const dots: Array<[number, number, number]> = [
      [48, 380, 7], [78, 440, 8], [46, 510, 7], [60, 1440, 8], [52, 1520, 6],
      [584, 790, 7], [568, 860, 8], [596, 940, 7], [588, 1320, 7], [548, 1390, 6],
    ];
    dots.forEach(([x, y, r], i) => {
      ctx.fillStyle = palette[i % palette.length];
      ctx.beginPath();
      ctx.arc(x * scale, y * scale, r * scale, 0, Math.PI * 2);
      ctx.fill();
    });

    // Gold 4-point sparkles
    drawSinulogSparkle(ctx, 56 * scale, 326 * scale, 18 * scale, "#f5b800");
    drawSinulogSparkle(ctx, 582 * scale, 290 * scale, 16 * scale, isNight ? "#ffd23f" : "#f5b800");
    drawSinulogSparkle(ctx, 56 * scale, 930 * scale, 14 * scale, "#f5b800");
    drawSinulogSparkle(ctx, 558 * scale, 725 * scale, 18 * scale, isNight ? "#ffd23f" : "#f5b800");
    drawSinulogSparkle(ctx, 64 * scale, 1595 * scale, 18 * scale, "#f5b800");

    // Signature illustrated stickers hugging outer edges of photo frames
    if (assets.nino) {
      drawStickerImage(ctx, assets.nino, 558 * scale, 560 * scale, 185 * scale, 0.11, scale, isNight);
    } else {
      drawSinulogEmblem(ctx, 562 * scale, 568 * scale, 1.38 * scale);
    }

    drawSinulogVivaBadge(ctx, 84 * scale, 1138 * scale, 0.88 * scale, isNight);

    if (assets.drum) {
      drawStickerImage(ctx, assets.drum, 556 * scale, 1552 * scale, 138 * scale, 0.1, scale, isNight);
    } else if (isNight) {
      drawSinulogCrown(ctx, 560 * scale, 1545 * scale, 1.55 * scale);
    } else {
      drawSinulogDrum(ctx, 560 * scale, 1555 * scale, 1.32 * scale);
    }
  } else {
    // Horizontal Classic & Evergreen/Night: playful stickers + confetti (no redundant Sinulog 2027 logo)
    const hDots: Array<[number, number, number]> = [
      [580, 66, 7], [650, 92, 6], [820, 56, 7], [960, 88, 6],
      [1120, 62, 7], [1260, 84, 6], [30, 300, 6], [W / scale - 30, 320, 6],
    ];
    hDots.forEach(([x, y, r], i) => {
      ctx.fillStyle = palette[i % palette.length];
      ctx.beginPath();
      ctx.arc(x * scale, y * scale, r * scale, 0, Math.PI * 2);
      ctx.fill();
    });
    drawSinulogSparkle(ctx, 735 * scale, 72 * scale, 15 * scale, isNight ? "#ffd23f" : "#f5b800");
    drawSinulogSparkle(ctx, 1040 * scale, 76 * scale, 13 * scale, isNight ? "#ffd23f" : "#f5b800");
    drawSinulogSparkle(ctx, 1340 * scale, 64 * scale, 14 * scale, isNight ? "#ffd23f" : "#f5b800");

    // Placed like real die-cut stickers on the blank lower-left / lower-right polaroid corners
    if (assets.nino) {
      drawStickerImage(ctx, assets.nino, 108 * scale, H - 72 * scale, 132 * scale, -0.14, scale, isNight);
    } else {
      drawSinulogEmblem(ctx, 108 * scale, H - 72 * scale, 0.95 * scale);
    }
    if (assets.drum) {
      drawStickerImage(ctx, assets.drum, W - 108 * scale, H - 68 * scale, 108 * scale, 0.14, scale, isNight);
    } else if (isNight) {
      drawSinulogCrown(ctx, W - 108 * scale, H - 68 * scale, 1.0 * scale);
    } else {
      drawSinulogDrum(ctx, W - 108 * scale, H - 68 * scale, 0.95 * scale);
    }
  }

  ctx.restore();
}

export async function composeStrip(
  photos: Array<string | null>,
  filterCss: string,
  designId: StripDesignId
): Promise<HTMLCanvasElement> {
  const baseDesign = STRIP_DESIGNS.find((d) => d.id === designId) ?? STRIP_DESIGNS[0];
  const theme = getCurrentClientTheme();

  // Adapt strip palette automatically to the active event theme.
  const design: StripDesign =
    baseDesign.id === "classic"
      ? {
          ...baseDesign,
          background: theme.bgCream,
          accentBar: theme.accentRed,
          titleColor: theme.isDark ? theme.text : theme.darkGreen,
          subtitleColor: theme.muted,
          slotTextColor: theme.darkGreen,
        }
      : baseDesign.id === "vertical"
        ? {
            ...baseDesign,
            background: theme.card,
            accentBar: theme.accentGold,
            titleColor: theme.isDark ? theme.text : theme.darkGreen,
            subtitleColor: theme.muted,
            slotTextColor: theme.darkGreen,
          }
        : {
            ...baseDesign,
            background: theme.darkGreen,
            accentBar: theme.accentGold,
            titleColor: "#f8f3e9",
            subtitleColor: theme.accentGold,
            slotBg: theme.darkSoft,
            slotTextColor: theme.accentGold,
          };
  const canvas = document.createElement("canvas");
  canvas.width = design.width;
  canvas.height = design.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not supported in this browser.");

  const sinulogAssets =
    theme.id === "sinulog" ? await loadSinulogAssets() : { logo: null, nino: null, drum: null };

  // Background + top holiday accent bar
  ctx.fillStyle = design.background;
  ctx.fillRect(0, 0, design.width, design.height);
  ctx.fillStyle = design.accentBar;
  ctx.fillRect(0, 0, design.width, 18);

  if (theme.id === "sinulog") {
    drawSinulogBackdrop(
      ctx,
      design.width,
      design.height,
      design,
      1,
      design.id === "evergreen" || theme.isDark,
      sinulogAssets.logo
    );
  }

  const dateLabel = new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  // Compute exact 4:3 photo slots so neither Solo nor Duo/Group frames get chopped off.
  const slots: Array<{ x: number; y: number; w: number; h: number }> = [];
  if (design.layout === "horizontal") {
    const margin = 52;
    const gap = 24;
    const top = 178;
    const w = (design.width - margin * 2 - gap * 3) / 4;
    const h = Math.round((w * 3) / 4);
    for (let i = 0; i < 4; i++) {
      slots.push({ x: margin + i * (w + gap), y: top, w, h });
    }
    ctx.fillStyle = design.titleColor;
    ctx.font = "700 46px Georgia, serif";
    ctx.fillText("cl1ck", margin, 92);
    ctx.fillStyle = design.subtitleColor;
    ctx.font = "500 22px system-ui, sans-serif";
    ctx.fillText(theme.stripSubtitle, margin, 130);
    ctx.textAlign = "right";
    ctx.fillText(dateLabel, design.width - margin, 130);
    ctx.textAlign = "left";
  } else {
    const isSinulogVert = theme.id === "sinulog";
    const margin = isSinulogVert ? 104 : 52;
    const gap = isSinulogVert ? 34 : 26;
    const top = isSinulogVert ? 250 : 66;
    const w = design.width - margin * 2;
    const h = Math.round((w * 3) / 4);
    for (let i = 0; i < 4; i++) {
      slots.push({ x: margin, y: top + i * (h + gap), w, h });
    }
    ctx.textAlign = "center";
    if (isSinulogVert) {
      ctx.fillStyle = design.id === "evergreen" || theme.isDark ? "#ffd23f" : "#b91c1c";
      ctx.font = "700 58px Georgia, serif";
      ctx.fillText("cl1ck", design.width / 2, design.height - 152);
      ctx.fillStyle = design.subtitleColor;
      ctx.font = "600 20px system-ui, sans-serif";
      ctx.fillText(`Sinulog 2027 · Viva Pit Senyor! · ${dateLabel}`, design.width / 2, design.height - 102);
    } else {
      ctx.fillStyle = design.titleColor;
      ctx.font = "700 44px Georgia, serif";
      ctx.fillText("cl1ck", design.width / 2, design.height - 134);
      ctx.fillStyle = design.subtitleColor;
      ctx.font = "500 20px system-ui, sans-serif";
      ctx.fillText(`${theme.stripSubtitle} · ${dateLabel}`, design.width / 2, design.height - 90);
    }
    ctx.textAlign = "left";
  }

  for (let i = 0; i < slots.length; i++) {
    const { x, y, w, h } = slots[i];
    const src = photos[i];

    // Frame padding matches polaroid feel across layouts
    ctx.fillStyle = design.frameBg;
    if (design.layout === "horizontal") {
      ctx.fillRect(x - 12, y - 12, w + 24, h + 112);
    } else if (theme.id === "sinulog") {
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.12)";
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 5;
      roundedRectPath(ctx, x - 8, y - 8, w + 16, h + 16, 18);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.fillRect(x - 12, y - 12, w + 24, h + 24);
    }

    if (!src) {
      ctx.fillStyle = design.slotBg;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = design.slotTextColor;
      ctx.font = "700 38px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(String(i + 1).padStart(2, "0"), x + w / 2, y + h / 2 + 12);
      ctx.textAlign = "left";
      continue;
    }

    try {
      const img = await loadImage(src);
      const crop = coverCropRect(img.naturalWidth || img.width, img.naturalHeight || img.height, w, h);
      ctx.save();
      ctx.filter = filterCss;
      ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, x, y, w, h);
      ctx.restore();
    } catch {
      ctx.fillStyle = design.slotBg;
      ctx.fillRect(x, y, w, h);
    }

    if (design.layout === "horizontal") {
      ctx.fillStyle = "#8a8f84";
      ctx.font = "600 18px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(String(i + 1).padStart(2, "0"), x + w / 2, y + h + 62);
      ctx.textAlign = "left";
    }
  }

  if (theme.id === "sinulog") {
    drawSinulogStickers(
      ctx,
      design.width,
      design.height,
      design,
      1,
      design.id === "evergreen" || theme.isDark,
      sinulogAssets
    );
  }

  return canvas;
}

export async function saveStripJpeg(
  photos: Array<string | null>,
  filterCss: string,
  designId: StripDesignId,
  preRenderedDataUrl?: string | null
): Promise<void> {
  if (preRenderedDataUrl) {
    triggerDownload(stripFilename("jpg"), preRenderedDataUrl);
    return;
  }
  const canvas = await composeStrip(photos, filterCss, designId);
  await new Promise<void>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Could not create JPEG."));
          return;
        }
        const url = URL.createObjectURL(blob);
        triggerDownload(stripFilename("jpg"), url);
        revokeLater(url);
        resolve();
      },
      "image/jpeg",
      0.92
    );
  });
}

export async function saveStripPdf(
  photos: Array<string | null>,
  filterCss: string,
  designId: StripDesignId,
  preRenderedDataUrl?: string | null
): Promise<void> {
  const design = STRIP_DESIGNS.find((d) => d.id === designId) ?? STRIP_DESIGNS[0];
  const { jsPDF } = await import("jspdf");
  const dataUrl =
    preRenderedDataUrl ??
    (await composeStrip(photos, filterCss, designId)).toDataURL("image/jpeg", 0.92);
  const orientation = design.width >= design.height ? "landscape" : "portrait";
  const pdf = new jsPDF({
    orientation,
    unit: "px",
    format: [design.width, design.height],
  });
  pdf.addImage(dataUrl, "JPEG", 0, 0, design.width, design.height);
  pdf.save(stripFilename("pdf"));
}

export type GifStyle = "strip" | "plain";

export async function renderBoomerangGif(options: {
  photos: Array<string | null>;
  motionClips?: Array<string[] | null>;
  filterCss: string;
  designId: StripDesignId;
  style: GifStyle;
}): Promise<{ blob: Blob; url: string }> {
  const { photos, motionClips, filterCss, designId, style } = options;
  const heroSources = photos.filter((p): p is string => Boolean(p));
  if (heroSources.length < 2) {
    throw new Error("Capture at least 2 photos to create a boomerang GIF.");
  }

  const { GIFEncoder, quantize, applyPalette } = await import("gifenc");

  // Build ping-pong clip sequence per slot (filtering sparse slots if burst chunks arrive out of order).
  const cleanClips = [0, 1, 2, 3].map((slot) =>
    (motionClips?.[slot] ?? []).filter((u): u is string => Boolean(u))
  );
  const hasRealMotion = cleanClips.some((clip) => clip.length >= 2);
  const slotUrls: string[][] = [0, 1, 2, 3].map((slot) => {
    const clip = cleanClips[slot];
    if (clip.length >= 2) {
      const pingPong = [...clip];
      for (let i = clip.length - 2; i > 0; i--) pingPong.push(clip[i]);
      return pingPong;
    }
    const hero = photos[slot];
    return hero ? [hero] : [];
  });

  // Preload unique image URLs once so rendering stays fast.
  const imgCache = new Map<string, HTMLImageElement>();
  const uniqueUrls = new Set<string>();
  slotUrls.forEach((arr) => arr.forEach((u) => uniqueUrls.add(u)));
  heroSources.forEach((u) => uniqueUrls.add(u));
  await Promise.all(
    Array.from(uniqueUrls).map(async (u) => {
      try {
        imgCache.set(u, await loadImage(u));
      } catch {
        // Ignore broken individual frame.
      }
    })
  );

  // Determine canvas dimensions (scaled half-res for strip so GIF encodes fast & stays small).
  const baseDesign = STRIP_DESIGNS.find((d) => d.id === designId) ?? STRIP_DESIGNS[0];
  const theme = getCurrentClientTheme();
  const design: StripDesign =
    baseDesign.id === "classic"
      ? {
          ...baseDesign,
          background: theme.bgCream,
          accentBar: theme.accentRed,
          titleColor: theme.isDark ? theme.text : theme.darkGreen,
          subtitleColor: theme.muted,
          slotTextColor: theme.darkGreen,
        }
      : baseDesign.id === "vertical"
        ? {
            ...baseDesign,
            background: theme.card,
            accentBar: theme.accentGold,
            titleColor: theme.isDark ? theme.text : theme.darkGreen,
            subtitleColor: theme.muted,
            slotTextColor: theme.darkGreen,
          }
        : {
            ...baseDesign,
            background: theme.darkGreen,
            accentBar: theme.accentGold,
            titleColor: "#f8f3e9",
            subtitleColor: theme.accentGold,
            slotBg: theme.darkSoft,
            slotTextColor: theme.accentGold,
          };

  const scale = style === "strip" ? 0.5 : 1;
  const W = style === "strip" ? Math.round(design.width * scale) : 640;
  const H = style === "strip" ? Math.round(design.height * scale) : 480;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas is not supported in this browser.");

  // Compute slot geometry for both "strip" and borderless "plain" 2x2 grid.
  const slots: Array<{ x: number; y: number; w: number; h: number }> = [];
  if (style === "plain") {
    const cw = W / 2;
    const ch = H / 2;
    slots.push(
      { x: 0, y: 0, w: cw, h: ch },
      { x: cw, y: 0, w: cw, h: ch },
      { x: 0, y: ch, w: cw, h: ch },
      { x: cw, y: ch, w: cw, h: ch }
    );
  } else if (design.layout === "horizontal") {
    const margin = 52 * scale;
    const gap = 24 * scale;
    const top = 178 * scale;
    const w = (W - margin * 2 - gap * 3) / 4;
    const h = Math.round((w * 3) / 4);
    for (let i = 0; i < 4; i++) slots.push({ x: margin + i * (w + gap), y: top, w, h });
  } else {
    const isSinulogVert = theme.id === "sinulog";
    const margin = (isSinulogVert ? 104 : 52) * scale;
    const gap = (isSinulogVert ? 34 : 26) * scale;
    const top = (isSinulogVert ? 250 : 66) * scale;
    const w = W - margin * 2;
    const h = Math.round((w * 3) / 4);
    for (let i = 0; i < 4; i++) slots.push({ x: margin, y: top + i * (h + gap), w, h });
  }

  const dateLabel = new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const sinulogAssets =
    theme.id === "sinulog" ? await loadSinulogAssets() : { logo: null, nino: null, drum: null };

  function drawFrame(frameIdx: number, highlightSlot: number | null) {
    if (!ctx) return;
    if (style === "plain") {
      ctx.fillStyle = "#111111";
      ctx.fillRect(0, 0, W, H);
    } else {
      ctx.fillStyle = design.background;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = design.accentBar;
      ctx.fillRect(0, 0, W, Math.max(4, Math.round(18 * scale)));

      if (theme.id === "sinulog") {
        drawSinulogBackdrop(
          ctx,
          W,
          H,
          design,
          scale,
          design.id === "evergreen" || theme.isDark,
          sinulogAssets.logo
        );
      }

      if (design.layout === "horizontal") {
        const margin = 52 * scale;
        ctx.fillStyle = design.titleColor;
        ctx.font = `700 ${Math.round(46 * scale)}px Georgia, serif`;
        ctx.fillText("cl1ck", margin, 92 * scale);
        ctx.fillStyle = design.subtitleColor;
        ctx.font = `500 ${Math.round(22 * scale)}px system-ui, sans-serif`;
        ctx.fillText(theme.stripSubtitle, margin, 130 * scale);
        ctx.textAlign = "right";
        ctx.fillText(dateLabel, W - margin, 130 * scale);
        ctx.textAlign = "left";
      } else {
        ctx.textAlign = "center";
        if (theme.id === "sinulog") {
          ctx.fillStyle = design.id === "evergreen" || theme.isDark ? "#ffd23f" : "#b91c1c";
          ctx.font = `700 ${Math.round(58 * scale)}px Georgia, serif`;
          ctx.fillText("cl1ck", W / 2, H - 152 * scale);
          ctx.fillStyle = design.subtitleColor;
          ctx.font = `600 ${Math.round(20 * scale)}px system-ui, sans-serif`;
          ctx.fillText(`Sinulog 2027 · Viva Pit Senyor! · ${dateLabel}`, W / 2, H - 102 * scale);
        } else {
          ctx.fillStyle = design.titleColor;
          ctx.font = `700 ${Math.round(44 * scale)}px Georgia, serif`;
          ctx.fillText("cl1ck", W / 2, H - 134 * scale);
          ctx.fillStyle = design.subtitleColor;
          ctx.font = `500 ${Math.round(20 * scale)}px system-ui, sans-serif`;
          ctx.fillText(`${theme.stripSubtitle} · ${dateLabel}`, W / 2, H - 90 * scale);
        }
        ctx.textAlign = "left";
      }
    }

    for (let i = 0; i < slots.length; i++) {
      const { x, y, w, h } = slots[i];
      if (style === "strip") {
        ctx.fillStyle = design.frameBg;
        const pad = 12 * scale;
        if (design.layout === "horizontal") {
          ctx.fillRect(x - pad, y - pad, w + pad * 2, h + 112 * scale);
        } else {
          ctx.fillRect(x - pad, y - pad, w + pad * 2, h + pad * 2);
        }
      }

      const clip = slotUrls[i];
      const src = clip.length > 0 ? clip[frameIdx % clip.length] : null;
      const img = src ? imgCache.get(src) : undefined;
      if (!img) {
        ctx.fillStyle = design.slotBg;
        ctx.fillRect(x, y, w, h);
      } else {
        const crop = coverCropRect(img.naturalWidth || img.width, img.naturalHeight || img.height, w, h);
        ctx.save();
        ctx.filter = filterCss;
        if (clip.length < 2 && hasRealMotion) {
          // Subtle boomerang zoom pulse if this slot missed its burst frames over the network.
          const phase = (frameIdx % 4) / 3;
          const ping = phase <= 0.5 ? phase * 2 : (1 - phase) * 2;
          const zoom = 1 + 0.06 * ping;
          const zW = crop.sw / zoom;
          const zH = crop.sh / zoom;
          const zX = crop.sx + (crop.sw - zW) / 2;
          const zY = crop.sy + (crop.sh - zH) / 2;
          ctx.drawImage(img, zX, zY, zW, zH, x, y, w, h);
        } else {
          ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, x, y, w, h);
        }
        // If falling back to static images (no burst motion), use a gentle dim instead of harsh flashing.
        if (highlightSlot !== null && highlightSlot !== i) {
          ctx.fillStyle = "rgba(0,0,0,0.14)";
          ctx.fillRect(x, y, w, h);
        }
        ctx.restore();
      }

      if (style === "strip" && design.layout === "horizontal") {
        ctx.fillStyle = "#8a8f84";
        ctx.font = `600 ${Math.round(18 * scale)}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText(String(i + 1).padStart(2, "0"), x + w / 2, y + h + 62 * scale);
        ctx.textAlign = "left";
      }
    }

    if (style === "strip" && theme.id === "sinulog") {
      drawSinulogStickers(
        ctx,
        W,
        H,
        design,
        scale,
        design.id === "evergreen" || theme.isDark,
        sinulogAssets
      );
    }
  }

  const maxClipLen = Math.max(...slotUrls.map((c) => c.length), 1);
  const framePlan: Array<{ idx: number; highlight: number | null; delay: number }> = hasRealMotion
    ? Array.from({ length: maxClipLen }, (_, idx) => ({ idx, highlight: null, delay: 190 }))
    : [0, 1, 2, 3, 2, 1].map((slot, idx) => ({ idx, highlight: slot, delay: 320 }));

  const gif = GIFEncoder();
  for (let i = 0; i < framePlan.length; i++) {
    const step = framePlan[i];
    drawFrame(step.idx, step.highlight);
    const { data } = ctx.getImageData(0, 0, W, H);
    const palette = quantize(data, 256);
    const index = applyPalette(data, palette);
    gif.writeFrame(index, W, H, {
      palette,
      delay: step.delay,
      ...(i === 0 ? { repeat: 0 } : {}),
    });
  }
  gif.finish();

  const bytes = gif.bytes();
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const blob = new Blob([buffer], { type: "image/gif" });
  const url = URL.createObjectURL(blob);
  return { blob, url };
}

export function downloadBlobUrl(url: string, ext: "jpg" | "pdf" | "gif") {
  triggerDownload(stripFilename(ext), url);
}

export async function saveStripGif(
  photos: Array<string | null>,
  filterCss: string,
  designId: StripDesignId = "classic",
  style: GifStyle = "strip",
  motionClips?: Array<string[] | null>
): Promise<void> {
  const { url } = await renderBoomerangGif({
    photos,
    motionClips,
    filterCss,
    designId,
    style,
  });
  triggerDownload(stripFilename("gif"), url);
  revokeLater(url);
}

export async function printStrip(
  photos: Array<string | null>,
  filterCss: string,
  designId: StripDesignId,
  preRenderedDataUrl?: string | null
): Promise<{ ok: boolean; error?: string }> {
  const w = window.open("", "_blank");
  if (!w) {
    return {
      ok: false,
      error: "Popup blocked. Allow popups for this site to print, or save as PDF instead.",
    };
  }
  try {
    const dataUrl =
      preRenderedDataUrl ??
      (await composeStrip(photos, filterCss, designId)).toDataURL("image/jpeg", 0.92);
    w.document.open();
    w.document.write(
      `<!doctype html><html><head><title>cl1ck strip</title><style>
        body{margin:0;background:#f6f0e5;display:flex;justify-content:center;align-items:flex-start}
        img{max-width:100vw;max-height:100vh;height:auto;display:block}
      </style></head><body><img id="strip" alt="cl1ck photo strip" /></body></html>`
    );
    w.document.close();
    const img = w.document.getElementById("strip") as HTMLImageElement | null;
    if (!img) {
      w.close();
      return { ok: false, error: "Could not prepare print preview." };
    }
    img.onload = () => w.print();
    img.src = dataUrl;
    return { ok: true };
  } catch {
    w.close();
    return { ok: false, error: "Could not build the photo strip for printing." };
  }
}
