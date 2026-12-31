"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";

interface StripLightboxProps {
  src: string;
  alt: string;
  caption?: string;
  onClose: () => void;
}

/**
 * Full-screen viewer for inspecting composed photo strips at original aspect ratio.
 */
export function StripLightbox({ src, alt, caption, onClose }: StripLightboxProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={alt}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[150] flex flex-col items-center justify-center bg-black/80 p-4 backdrop-blur-sm sm:p-8"
    >
      <button
        type="button"
        aria-label="Close strip viewer"
        onClick={onClose}
        className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/15 text-xl font-bold text-white transition hover:bg-white/25"
      >
        ×
      </button>

      <img
        src={src}
        alt={alt}
        className="max-h-[84vh] max-w-[92vw] rounded-xl bg-white object-contain shadow-[0_24px_80px_rgba(0,0,0,0.55)]"
      />

      {caption && (
        <p className="mt-3 rounded-full bg-white/10 px-4 py-1.5 text-xs font-semibold text-white/90 backdrop-blur">
          {caption}
        </p>
      )}
    </div>,
    document.body
  );
}
