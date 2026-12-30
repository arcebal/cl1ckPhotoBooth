"use client";

import { createContext, useCallback, useContext, useState } from "react";

export type ToastKind = "success" | "error" | "info";

interface ToastItem {
  id: string;
  kind: ToastKind;
  text: string;
}

interface ToastContextValue {
  notify: (kind: ToastKind, text: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (kind: ToastKind, text: string) => {
      const id = crypto.randomUUID().slice(0, 8);
      setToasts((prev) => [...prev.slice(-3), { id, kind, text }]);
      window.setTimeout(() => dismiss(id), kind === "error" ? 5000 : 3500);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed bottom-5 left-4 right-4 z-[200] flex flex-col items-center gap-2 sm:left-auto sm:right-5 sm:items-end"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.kind === "error" ? "alert" : "status"}
            className={`anim-stagger-rise pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl border px-4 py-3 text-xs font-bold shadow-[0_14px_36px_rgba(16,44,35,.22)] backdrop-blur ${
              toast.kind === "error"
                ? "border-[#8f1822] bg-[var(--t-primary)] text-white"
                : toast.kind === "success"
                  ? "border-[#2a5948] bg-[var(--t-dark)] text-[var(--t-gold)]"
                  : "border-[var(--t-card-border)] bg-[#fffdf8] text-[var(--t-dark)]"
            }`}
          >
            <span
              className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-black ${
                toast.kind === "error"
                  ? "bg-white/20 text-white"
                  : toast.kind === "success"
                    ? "bg-[var(--t-gold)] text-[var(--t-dark)]"
                    : "bg-[var(--t-secondary)] text-white"
              }`}
            >
              {toast.kind === "error" ? "!" : toast.kind === "success" ? "✓" : "i"}
            </span>
            <span className="flex-1 leading-4">{toast.text}</span>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => dismiss(toast.id)}
              className="shrink-0 rounded-full px-1 text-sm opacity-75 transition hover:opacity-100"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      notify: () => {
        // Fallback no-op outside provider.
      },
    };
  }
  return ctx;
}
