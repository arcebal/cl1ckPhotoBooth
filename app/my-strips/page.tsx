"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AuthBar } from "@/components/auth-bar";
import { CameraIcon, Snowflake } from "@/components/icons";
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

export default function MyStripsPage() {
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [items, setItems] = useState<SavedStripItem[]>([]);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "error" | "info"; text: string } | null>(null);

  async function loadStrips() {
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

    const built: SavedStripItem[] = [];
    for (const row of sessions ?? []) {
      const stripRows = Array.isArray(row.strips) ? row.strips : [];
      const strip = stripRows[0];
      if (!strip) continue;

      const { data: urlData } = await client.storage
        .from("cl1ck-media")
        .createSignedUrl(strip.storage_path, 3600);

      built.push({
        sessionId: row.id as string,
        stripId: strip.id as string,
        designId: (strip.design_id as string) ?? "classic",
        mode: (row.mode as string) ?? "solo",
        storagePath: strip.storage_path as string,
        signedUrl: urlData?.signedUrl ?? null,
        createdAt: row.created_at as string,
        expiresAt: row.expires_at as string,
      });
    }

    setItems(built);
    setLoading(false);
  }

  useEffect(() => {
    loadStrips();
  }, []);

  async function handleDelete(item: SavedStripItem) {
    const client = supabaseClient();
    if (!client || deletingId) return;
    setDeletingId(item.sessionId);
    setFeedback(null);

    try {
      const { data: userData } = await client.auth.getUser();
      if (!userData.user) throw new Error("Please sign in again.");

      const folder = `${userData.user.id}/${item.sessionId}`;
      const { data: files } = await client.storage.from("cl1ck-media").list(folder);
      if (files && files.length > 0) {
        const paths = files.map((f) => `${folder}/${f.name}`);
        await client.storage.from("cl1ck-media").remove(paths);
      }

      const { error } = await client.from("sessions").delete().eq("id", item.sessionId);
      if (error) throw error;

      setItems((prev) => prev.filter((x) => x.sessionId !== item.sessionId));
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
    <main className="relative min-h-screen overflow-hidden bg-[#f6f0e5] text-[#173f31]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-2 bg-[repeating-linear-gradient(90deg,#b11f2a_0_46px,#f6f0e5_46px_58px,#1d6048_58px_104px,#f6f0e5_104px_116px)]" />
      <Snowflake className="pointer-events-none absolute -right-12 bottom-8 h-52 w-52 text-[#b11f2a]/7" />

      <header className="relative z-40 mx-auto flex w-full max-w-[1200px] items-center justify-between px-5 pb-5 pt-7 sm:px-9">
        <Link href="/" className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-[#b3212d] text-[#fffaf1] shadow-sm">
            <CameraIcon className="h-5 w-5" />
          </span>
          <span className="font-display text-[23px] font-bold tracking-[-0.03em]">cl1ck</span>
        </Link>
        <AuthBar />
      </header>

      <section className="relative z-10 mx-auto w-full max-w-[1200px] px-5 pb-16 sm:px-9">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#b3212d]">
              Cloud gallery
            </p>
            <h1 className="font-display mt-1 text-4xl font-semibold tracking-[-0.04em]">
              My saved strips
            </h1>
            <p className="mt-1 text-sm text-[#5b6b60]">
              Saved strips are automatically removed after 30 days. Download your favourites first.
            </p>
          </div>
          <Link
            href="/"
            className="rounded-xl bg-[#1d6048] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#174f39]"
          >
            Back to booth
          </Link>
        </div>

        {feedback && (
          <p
            role={feedback.kind === "error" ? "alert" : "status"}
            className={`mb-5 rounded-xl px-4 py-2.5 text-xs font-semibold ${
              feedback.kind === "error"
                ? "bg-[#b3212d]/10 text-[#8f1822]"
                : "bg-[#1d6048]/10 text-[#173f31]"
            }`}
          >
            {feedback.text}
          </p>
        )}

        {loading ? (
          <div className="rounded-2xl border border-[#d9cfbe] bg-white/60 p-10 text-center text-sm text-[#5b6b60]">
            Loading your strips...
          </div>
        ) : !signedIn ? (
          <div className="rounded-2xl border border-[#d9cfbe] bg-white/70 p-10 text-center">
            <p className="font-display text-2xl font-bold">Sign in to view your strips</p>
            <p className="mt-2 text-sm text-[#5b6b60]">
              Use the Sign in button in the top-right corner to access your saved cloud strips.
            </p>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-[#d9cfbe] bg-white/70 p-10 text-center">
            <p className="font-display text-2xl font-bold">No saved strips yet</p>
            <p className="mt-2 text-sm text-[#5b6b60]">
              Take 4 shots in the booth and click <strong>Save to cloud</strong> to keep them here.
            </p>
            <Link
              href="/"
              className="mt-5 inline-block rounded-xl bg-[#b3212d] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[#9e1924]"
            >
              Open photo booth
            </Link>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => {
              const daysLeft = daysRemaining(item.expiresAt);
              return (
                <article
                  key={item.sessionId}
                  className="overflow-hidden rounded-2xl border border-[#d9cfbe] bg-[#fffdf8] shadow-sm"
                >
                  <div className="aspect-[16/9] bg-[#e9e1d2]">
                    {item.signedUrl ? (
                      <img
                        src={item.signedUrl}
                        alt={`Saved ${item.designId} photo strip`}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <div className="grid h-full w-full place-items-center text-xs text-[#69756c]">
                        Preview unavailable
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 p-4">
                    <div>
                      <p className="text-xs font-extrabold capitalize text-[#173f31]">
                        {item.mode} · {item.designId}
                      </p>
                      <p className="text-[11px] text-[#69756c]">
                        {new Date(item.createdAt).toLocaleDateString()} · {daysLeft}d left
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {item.signedUrl && (
                        <a
                          href={item.signedUrl}
                          download={`cl1ck-strip-${item.designId}.jpg`}
                          className="rounded-lg bg-[#1d6048] px-3 py-1.5 text-[11px] font-extrabold text-white transition hover:bg-[#174f39]"
                        >
                          Download
                        </a>
                      )}
                      <button
                        type="button"
                        disabled={deletingId === item.sessionId}
                        onClick={() => handleDelete(item)}
                        className="rounded-lg border border-[#d9cfbe] px-3 py-1.5 text-[11px] font-bold text-[#8f1822] transition hover:bg-[#b3212d]/10 disabled:opacity-50"
                      >
                        {deletingId === item.sessionId ? "..." : "Delete"}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
