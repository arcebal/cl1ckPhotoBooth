"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthBar } from "@/components/auth-bar";
import { Cl1ckLogo } from "@/components/cl1ck-logo";
import { Snowflake } from "@/components/icons";
import { EVENT_THEMES, type EventThemeId } from "@/lib/theme";

interface AdminSession {
  sessionId: string;
  ownerId: string;
  mode: string;
  filterId: string;
  designId: string;
  createdAt: string;
  expiresAt: string;
  signedUrl: string | null;
}

async function fetchAsDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Read error"));
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export function AdminArchive() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState<AdminSession[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [activeTheme, setActiveTheme] = useState<EventThemeId>("christmas");
  const [savingTheme, setSavingTheme] = useState(false);
  const [status, setStatus] = useState<{ kind: "error" | "info"; text: string } | null>(null);

  async function loadTheme() {
    try {
      const res = await fetch("/api/admin/theme");
      if (!res.ok) return;
      const data = (await res.json()) as { activeTheme?: EventThemeId };
      if (data.activeTheme) setActiveTheme(data.activeTheme);
    } catch {
      // Non-fatal; defaults to christmas.
    }
  }

  async function changeTheme(themeId: EventThemeId) {
    if (savingTheme || themeId === activeTheme) return;
    setSavingTheme(true);
    setStatus(null);
    try {
      const res = await fetch("/api/admin/theme", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: themeId }),
      });
      const data = (await res.json()) as { activeTheme?: EventThemeId; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not update theme.");
      setActiveTheme(data.activeTheme ?? themeId);
      setStatus({ kind: "info", text: `Live event theme switched to ${EVENT_THEMES[data.activeTheme ?? themeId].name}.` });
      router.refresh();
    } catch (err) {
      setStatus({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not update theme.",
      });
    } finally {
      setSavingTheme(false);
    }
  }

  async function load() {
    setLoading(true);
    setStatus(null);
    try {
      const res = await fetch("/api/admin/sessions");
      const data = (await res.json()) as { sessions?: AdminSession[]; error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Could not load admin sessions.");
      }
      setSessions(data.sessions ?? []);
    } catch (err) {
      setStatus({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not load admin sessions.",
      });
      setSessions([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    void loadTheme();
  }, []);

  function toggle(id: string) {
    setConfirmDelete(false);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setConfirmDelete(false);
    if (selected.size === sessions.length) setSelected(new Set());
    else setSelected(new Set(sessions.map((s) => s.sessionId)));
  }

  async function exportSelectedPdf() {
    const targets = sessions.filter((s) => selected.has(s.sessionId) && s.signedUrl);
    if (targets.length === 0 || busy) return;
    setBusy(true);
    setStatus(null);
    try {
      const { jsPDF } = await import("jspdf");
      const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      let added = 0;

      for (const item of targets) {
        const dataUrl = await fetchAsDataUrl(item.signedUrl!);
        if (!dataUrl) continue;
        if (added > 0) pdf.addPage();
        pdf.setFontSize(14);
        pdf.text(`cl1ck archive · ${item.mode} · ${item.designId}`, 40, 48);
        pdf.setFontSize(10);
        pdf.text(
          `Created: ${new Date(item.createdAt).toLocaleString()}   |   Session: ${item.sessionId}`,
          40,
          66
        );
        pdf.addImage(dataUrl, "JPEG", 40, 90, pageW - 80, pageH - 140, undefined, "FAST");
        added += 1;
      }

      if (added === 0) throw new Error("No strip images could be loaded for PDF export.");
      const stamp = new Date().toISOString().slice(0, 10);
      pdf.save(`cl1ck-archive-${stamp}.pdf`);
      setStatus({ kind: "info", text: `Exported ${added} strip(s) to PDF.` });
    } catch (err) {
      setStatus({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not export PDF archive.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function deleteSelected() {
    const ids = Array.from(selected);
    if (ids.length === 0 || busy) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }

    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch("/api/admin/sessions", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionIds: ids }),
      });
      const data = (await res.json()) as {
        deletedSessions?: number;
        deletedFiles?: number;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? "Delete failed.");

      setSessions((prev) => prev.filter((s) => !selected.has(s.sessionId)));
      setSelected(new Set());
      setConfirmDelete(false);
      setStatus({
        kind: "info",
        text: `Deleted ${data.deletedSessions ?? 0} session(s) and ${data.deletedFiles ?? 0} storage file(s).`,
      });
    } catch (err) {
      setStatus({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not delete selected sessions.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[var(--t-bg)] text-[var(--t-text)]">
      <div className="theme-stripe pointer-events-none absolute inset-x-0 top-0 h-2" />
      <Snowflake className="pointer-events-none absolute -right-12 bottom-8 h-52 w-52 text-[var(--t-primary)]/10" />

      <header className="relative z-40 mx-auto flex w-full max-w-[1200px] items-center justify-between px-5 pb-5 pt-7 sm:px-9">
        <Link href="/" className="flex items-center">
          <Cl1ckLogo className="h-10 sm:h-11" />
        </Link>
        <AuthBar />
      </header>

      <section className="relative z-10 mx-auto w-full max-w-[1200px] px-5 pb-16 sm:px-9">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[var(--t-primary)]">
              Owner only
            </p>
            <h1 className="font-display mt-1 text-4xl font-semibold tracking-[-0.04em]">
              Admin archive
            </h1>
            <p className="mt-1 text-sm text-[var(--t-muted)]">
              Export saved strips to a single PDF archive before deleting them from Supabase Storage.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={sessions.length === 0 || busy}
              onClick={toggleAll}
              className="rounded-xl border border-[var(--t-card-border)] bg-[var(--t-card)] px-3.5 py-2 text-xs font-bold text-[var(--t-text)] disabled:opacity-40"
            >
              {selected.size === sessions.length && sessions.length > 0 ? "Clear selection" : "Select all"}
            </button>
            <button
              type="button"
              disabled={selected.size === 0 || busy}
              onClick={exportSelectedPdf}
              className="rounded-xl bg-[var(--t-secondary)] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[var(--t-secondary)] disabled:opacity-40"
            >
              {busy ? "Working..." : `Export PDF (${selected.size})`}
            </button>
            <button
              type="button"
              disabled={selected.size === 0 || busy}
              onClick={deleteSelected}
              className={`rounded-xl px-4 py-2 text-xs font-extrabold text-white transition disabled:opacity-40 ${
                confirmDelete ? "bg-[#7d151d]" : "bg-[var(--t-primary)] hover:bg-[var(--t-primary)]"
              }`}
            >
              {confirmDelete ? `Confirm delete (${selected.size})` : `Delete (${selected.size})`}
            </button>
          </div>
        </div>

        {status && (
          <p
            role={status.kind === "error" ? "alert" : "status"}
            className={`mb-5 rounded-xl px-4 py-2.5 text-xs font-semibold ${
              status.kind === "error"
                ? "bg-[var(--t-primary)]/10 text-[#8f1822]"
                : "bg-[var(--t-secondary)]/10 text-[var(--t-dark)]"
            }`}
          >
            {status.text}
          </p>
        )}

        {/* Event Theme Manager */}
        <div className="mb-6 rounded-2xl border border-[var(--t-card-border)] bg-[var(--t-card)] p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold text-[var(--t-text)]">Event theme</h2>
              <p className="text-xs text-[var(--t-muted)]">
                Switch the active holiday/event theme displayed on the landing page.
              </p>
            </div>
            <span className="rounded-full bg-[#f1dfb0] px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#6d4f10]">
              Active: {activeTheme}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {(Object.values(EVENT_THEMES)).map((theme) => {
              const selected = theme.id === activeTheme;
              return (
                <button
                  key={theme.id}
                  type="button"
                  disabled={savingTheme}
                  aria-pressed={selected}
                  onClick={() => void changeTheme(theme.id)}
                  className={`flex flex-col items-start rounded-xl border-2 p-3 text-left transition disabled:opacity-50 ${
                    selected
                      ? "border-[var(--t-secondary)] bg-[#f4faf6] shadow-sm"
                      : "border-[var(--t-card-border)] bg-white hover:border-[#aab5a8]"
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-black/10"
                      style={{ backgroundColor: theme.primaryGreen }}
                    />
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-black/10"
                      style={{ backgroundColor: theme.accentRed }}
                    />
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-black/10"
                      style={{ backgroundColor: theme.accentGold }}
                    />
                  </div>
                  <span className="mt-2 text-xs font-extrabold text-[var(--t-dark)]">
                    {theme.name}
                  </span>
                  <span className="text-[10px] text-[#69756c]">{theme.statusPill}</span>
                </button>
              );
            })}
          </div>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-[var(--t-card-border)] bg-[var(--t-card)] p-10 text-center text-sm text-[var(--t-muted)]">
            Loading sessions...
          </div>
        ) : sessions.length === 0 ? (
          <div className="rounded-2xl border border-[var(--t-card-border)] bg-[var(--t-card)] p-10 text-center text-sm text-[var(--t-muted)]">
            No sessions saved yet.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {sessions.map((item) => {
              const checked = selected.has(item.sessionId);
              return (
                <label
                  key={item.sessionId}
                  className={`block cursor-pointer overflow-hidden rounded-2xl border-2 bg-[var(--t-card)] transition ${
                    checked ? "border-[var(--t-secondary)] shadow-md" : "border-[var(--t-card-border)]"
                  }`}
                >
                  <div className="relative aspect-[16/9] bg-[#e9e1d2]">
                    {item.signedUrl ? (
                      <img
                        src={item.signedUrl}
                        alt={`Session ${item.sessionId}`}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <div className="grid h-full w-full place-items-center text-xs text-[#69756c]">
                        No strip uploaded
                      </div>
                    )}
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(item.sessionId)}
                      className="absolute left-3 top-3 h-4 w-4 accent-[var(--t-secondary)]"
                    />
                  </div>
                  <div className="p-3.5">
                    <p className="text-xs font-extrabold capitalize">
                      {item.mode} · {item.designId}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#69756c]">
                      {new Date(item.createdAt).toLocaleString()}
                    </p>
                    <p className="mt-0.5 truncate text-[10px] text-[#8a8f84]">
                      ID: {item.sessionId}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
