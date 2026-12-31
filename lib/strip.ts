import { ACTIVE_THEME, EVENT_THEMES, type EventTheme, type EventThemeId } from "@/lib/theme";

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
  a.click();
}

function stripFilename(ext: "jpg" | "pdf"): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `cl1ck - ${yyyy}-${mm}-${dd}.${ext}`;
}

function getCurrentClientTheme(): EventTheme {
  if (typeof document !== "undefined") {
    const id = document.documentElement.dataset.theme as EventThemeId | undefined;
    if (id && EVENT_THEMES[id]) return EVENT_THEMES[id];
  }
  return ACTIVE_THEME;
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

  // Background + top holiday accent bar
  ctx.fillStyle = design.background;
  ctx.fillRect(0, 0, design.width, design.height);
  ctx.fillStyle = design.accentBar;
  ctx.fillRect(0, 0, design.width, 18);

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
    const margin = 52;
    const gap = 26;
    const top = 66;
    const w = design.width - margin * 2;
    const h = Math.round((w * 3) / 4);
    for (let i = 0; i < 4; i++) {
      slots.push({ x: margin, y: top + i * (h + gap), w, h });
    }
    ctx.textAlign = "center";
    ctx.fillStyle = design.titleColor;
    ctx.font = "700 44px Georgia, serif";
    ctx.fillText("cl1ck", design.width / 2, design.height - 134);
    ctx.fillStyle = design.subtitleColor;
    ctx.font = "500 20px system-ui, sans-serif";
    ctx.fillText(`${theme.stripSubtitle} · ${dateLabel}`, design.width / 2, design.height - 90);
    ctx.textAlign = "left";
  }

  for (let i = 0; i < slots.length; i++) {
    const { x, y, w, h } = slots[i];
    const src = photos[i];

    // Frame padding matches polaroid feel across layouts
    ctx.fillStyle = design.frameBg;
    if (design.layout === "horizontal") {
      ctx.fillRect(x - 12, y - 12, w + 24, h + 112);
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
        URL.revokeObjectURL(url);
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
