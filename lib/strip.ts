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
    const margin = 52 * scale;
    const gap = 26 * scale;
    const top = 66 * scale;
    const w = W - margin * 2;
    const h = Math.round((w * 3) / 4);
    for (let i = 0; i < 4; i++) slots.push({ x: margin, y: top + i * (h + gap), w, h });
  }

  const dateLabel = new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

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
        ctx.fillStyle = design.titleColor;
        ctx.font = `700 ${Math.round(44 * scale)}px Georgia, serif`;
        ctx.fillText("cl1ck", W / 2, H - 134 * scale);
        ctx.fillStyle = design.subtitleColor;
        ctx.font = `500 ${Math.round(20 * scale)}px system-ui, sans-serif`;
        ctx.fillText(`${theme.stripSubtitle} · ${dateLabel}`, W / 2, H - 90 * scale);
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
