"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AuthBar } from "@/components/auth-bar";
import { Cl1ckLogo } from "@/components/cl1ck-logo";
import { StripLightbox } from "@/components/strip-lightbox";
import { ThemeMotif } from "@/components/theme-motif";
import { supabaseClient } from "@/lib/supabase/client";

interface SavedStripItem {
  sessionId: string;
  stripId: string;
  designId: string;
  mode: string;
  storagePath: string;
  signedUrl: string | null;
  createdAt: string;
  expiresAt: string;
}

function daysRemaining(expiresAt: string): number {
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

function formatStripFile(createdAt: string): string {
  const d = new Date(createdAt);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `cl1ck - ${yyyy}-${mm}-${dd}.jpg`;
}

export default function MyStripsPage() {
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [items, setItems] = useState<SavedStripItem[]>([]);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [viewing, setViewing] = useState<SavedStripItem | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "error" | "info"; text: string } | null>(null);

  const loadStrips = useCallback(async () => {
    const client = supabaseClient();
    if (!client) {
      setLoading(false);
      return;
    }

    const { data: userData } = await client.auth.getUser();
    if (!userData.user) {
      setSignedIn(false);
      setItems([]);
      setLoading(false);
      return;
    }
    setSignedIn(true);

    const { data: sessions, error } = await client
      .from("sessions")
      .select("id, mode, created_at, expires_at, strips(id, design_id, storage_path)")
      .order("created_at", { ascending: false });

    if (error) {
      setFeedback({ kind: "error", text: error.message });
      setLoading(false);
      return;
    }

    const rowsWithStrip = (sessions ?? []).flatMap((row) => {
      const stripRows = Array.isArray(row.strips) ? row.strips : [];
      const strip = stripRows[0];
      return strip ? [{ row, strip }] : [];
    });

    const paths = rowsWithStrip.map((entry) => entry.strip.storage_path as string);
    const signedMap = new Map<string, string>();
    if (paths.length > 0) {
      const { data: urlList } = await client.storage
        .from("cl1ck-media")
        .createSignedUrls(paths, 3600);
      for (const entry of urlList ?? []) {
        if (entry.path && entry.signedUrl) {
          signedMap.set(entry.path, entry.signedUrl);
        }
      }
    }

    const built: SavedStripItem[] = rowsWithStrip.map(({ row, strip }) => {
      const storagePath = strip.storage_path as string;
      return {
        sessionId: row.id as string,
        stripId: strip.id as string,
        designId: (strip.design_id as string) ?? "classic",
        mode: (row.mode as string) ?? "solo",
        storagePath,
        signedUrl: signedMap.get(storagePath) ?? null,
        createdAt: row.created_at as string,
        expiresAt: row.expires_at as string,
      };
    });

    setItems(built);
    setLoading(false);
  }, []);

  // Load strips on mount AND refresh automatically when signing in/out via AuthBar.
  useEffect(() => {
    void loadStrips();
    const client = supabaseClient();
    if (!client) return;
    const { data: sub } = client.auth.onAuthStateChange(() => {
      setLoading(true);
      setFeedback(null);
      void loadStrips();
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, [loadStrips]);

  async function handleDownload(item: SavedStripItem) {
    if (!item.signedUrl) return;
    setFeedback(null);
    try {
      const res = await fetch(item.signedUrl);
      if (!res.ok) throw new Error("Download failed.");
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = formatStripFile(item.createdAt);
      a.click();
      URL.revokeObjectURL(blobUrl);
    } catch {
      setFeedback({ kind: "error", text: "Could not download strip. Please try again." });
    }
  }

  async function handleDelete(item: SavedStripItem) {
    if (confirmId !== item.sessionId) {
      setConfirmId(item.sessionId);
      return;
    }

    const client = supabaseClient();
    if (!client || deletingId) return;
    setDeletingId(item.sessionId);
    setFeedback(null);

    try {
      const { data: userData } = await client.auth.getUser();
      if (!userData.user) throw new Error("Please sign in again.");

      const folder = `${userData.user.id}/${item.sessionId}`;
      const { data: files, error: listError } = await client.storage.from("cl1ck-media").list(folder);
      if (listError) throw new Error(`Storage error: ${listError.message}`);
      if (files && files.length > 0) {
        const paths = files.map((f) => `${folder}/${f.name}`);
        const { error: removeError } = await client.storage.from("cl1ck-media").remove(paths);
        if (removeError) throw new Error(`Could not remove files: ${removeError.message}`);
      }

      const { error } = await client.from("sessions").delete().eq("id", item.sessionId);
      if (error) throw error;

      setItems((prev) => prev.filter((x) => x.sessionId !== item.sessionId));
      setConfirmId(null);
      setFeedback({ kind: "info", text: "Strip deleted." });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not delete strip.",
      });
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[var(--t-bg)] text-[var(--t-text)]">
      <div className="theme-stripe pointer-events-none absolute inset-x-0 top-0 h-2" />
      <ThemeMotif className="pointer-events-none absolute -right-12 bottom-8 h-52 w-52 text-[var(--t-primary)]/10" />

      <header className="relative z-40 mx-auto flex w-full max-w-[1200px] items-center justify-between px-5 pb-5 pt-7 sm:px-9">
        <Link href="/" className="flex items-center">
          <Cl1ckLogo className="h-10 sm:h-11" />
        </Link>
        <AuthBar />
      </header>

      <section className="relative z-10 mx-auto w-full max-w-[1200px] px-5 pb-16 sm:px-9">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[var(--t-primary)]">
              Cloud gallery
            </p>
            <h1 className="font-display mt-1 text-4xl font-semibold tracking-[-0.04em]">
              My saved strips
            </h1>
            <p className="mt-1 text-sm text-[var(--t-muted)]">
              Saved strips are kept for 30 days. Download your favourites first.
            </p>
          </div>
          <Link
            href="/"
            className="rounded-xl bg-[var(--t-secondary)] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[var(--t-secondary)]"
          >
            Back to home
          </Link>
        </div>

        {feedback && (
          <p
            role={feedback.kind === "error" ? "alert" : "status"}
            className={`mb-5 rounded-xl px-4 py-2.5 text-xs font-semibold ${
              feedback.kind === "error"
                ? "bg-[var(--t-primary)]/10 text-[#8f1822]"
                : "bg-[var(--t-secondary)]/10 text-[var(--t-dark)]"
            }`}
          >
            {feedback.text}
          </p>
        )}

        {loading ? (
          <div className="rounded-2xl border border-[var(--t-card-border)] bg-[var(--t-card)] p-10 text-center text-sm text-[var(--t-muted)]">
            Loading your strips...
          </div>
        ) : !signedIn ? (
          <div className="rounded-2xl border border-[var(--t-card-border)] bg-[var(--t-card)] p-10 text-center">
            <p className="font-display text-2xl font-bold text-[var(--t-text)]">
              Sign in to view your strips
            </p>
            <p className="mt-2 text-sm text-[var(--t-muted)]">
              Use the Sign in button in the top-right corner to access your saved cloud strips.
            </p>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-[var(--t-card-border)] bg-[var(--t-card)] p-10 text-center">
            <p className="font-display text-2xl font-bold text-[var(--t-text)]">
              No saved strips yet
            </p>
            <p className="mt-2 text-sm text-[var(--t-muted)]">
              Take 4 shots in the booth and click <strong>Save to cloud</strong> to keep them here.
            </p>
            <Link
              href="/"
              className="mt-5 inline-block rounded-xl bg-[var(--t-primary)] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[var(--t-primary)]"
            >
              Open photo booth
            </Link>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => {
              const daysLeft = daysRemaining(item.expiresAt);
              const isConfirming = confirmId === item.sessionId;
              return (
                <article
                  key={item.sessionId}
                  className="overflow-hidden rounded-2xl border border-[var(--t-card-border)] bg-[var(--t-card)] shadow-sm"
                >
                  <div className="group relative aspect-[16/9] bg-[#e9e1d2]">
                    {item.signedUrl ? (
                      <button
                        type="button"
                        aria-label={`View ${item.designId} photo strip`}
                        onClick={() => setViewing(item)}
                        className="relative h-full w-full cursor-zoom-in"
                      >
                        <img
                          src={item.signedUrl}
                          alt={`Saved ${item.designId} photo strip`}
                          className="h-full w-full object-contain"
                        />
                        <span className="pointer-events-none absolute bottom-2 right-2 rounded-full bg-black/65 px-2.5 py-1 text-[10px] font-bold text-white opacity-0 transition group-hover:opacity-100">
                          Click to view
                        </span>
                      </button>
                    ) : (
                      <div className="grid h-full w-full place-items-center text-xs text-[#69756c]">
                        Preview unavailable
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 p-4">
                    <div>
                      <p className="text-xs font-extrabold capitalize text-[var(--t-text)]">
                        {item.mode} · {item.designId}
                      </p>
                      <p className="text-[11px] text-[var(--t-muted)]">
                        {new Date(item.createdAt).toLocaleDateString()} · {daysLeft}d left
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {item.signedUrl && (
                        <button
                          type="button"
                          onClick={() => void handleDownload(item)}
                          className="rounded-lg bg-[var(--t-secondary)] px-3 py-1.5 text-[11px] font-extrabold text-white transition hover:bg-[var(--t-secondary)]"
                        >
                          Download
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={deletingId === item.sessionId}
                        onClick={() => void handleDelete(item)}
                        className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition disabled:opacity-50 ${
                          isConfirming
                            ? "bg-[var(--t-primary)] text-white"
                            : "border border-[var(--t-card-border)] text-[#8f1822] hover:bg-[var(--t-primary)]/10"
                        }`}
                      >
                        {deletingId === item.sessionId
                          ? "..."
                          : isConfirming
                            ? "Confirm"
                            : "Delete"}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {viewing?.signedUrl && (
        <StripLightbox
          src={viewing.signedUrl}
          alt={`Saved ${viewing.designId} photo strip`}
          caption={`${viewing.mode} · ${viewing.designId} · ${new Date(viewing.createdAt).toLocaleDateString()}`}
          onClose={() => setViewing(null)}
        />
      )}
    </main>
  );
}
