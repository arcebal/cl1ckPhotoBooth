"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Room, RoomEvent, Track, type RemoteTrack, type RemoteParticipant } from "livekit-client";
import { CameraIcon, Snowflake } from "@/components/icons";
import {
  FILTERS,
  STRIP_DESIGNS,
  type StripDesignId,
  coverCropRect,
  printStrip,
  saveStripJpeg,
  saveStripPdf,
} from "@/lib/strip";

interface Tile {
  id: string;
  label: string;
  isLocal: boolean;
  track: MediaStreamTrack | null;
}

const BACKDROPS = [
  { id: "none", label: "None", css: "none", canvasA: "#173f31", canvasB: "#173f31" },
  {
    id: "snowy",
    label: "Snowy",
    css: "linear-gradient(145deg, #d9e6dc 0%, #f1eadc 60%, #e8d9c7 100%)",
    canvasA: "#d9e6dc",
    canvasB: "#e8d9c7",
  },
  {
    id: "hearth",
    label: "Hearth",
    css: "linear-gradient(145deg, #6e1f27 0%, #a0322b 55%, #d4a940 100%)",
    canvasA: "#6e1f27",
    canvasB: "#d4a940",
  },
  {
    id: "starry",
    label: "Starry",
    css: "linear-gradient(160deg, #0d2233 0%, #173f31 60%, #244b3e 100%)",
    canvasA: "#0d2233",
    canvasB: "#244b3e",
  },
] as const;

type BackdropId = (typeof BACKDROPS)[number]["id"];

type SyncMessage =
  | { type: "filter"; filterIndex: number }
  | { type: "design"; designId: StripDesignId }
  | { type: "activeShot"; slot: number }
  | { type: "timer"; enabled: boolean }
  | { type: "hostLock"; locked: boolean }
  | { type: "backdrop"; id: BackdropId }
  | { type: "syncRequest" }
  | { type: "countdown"; value: number | null }
  | { type: "clear"; slot: number }
  | { type: "reset" }
  | { type: "shotStart"; id: string; slot: number; nextActiveShot: number; total: number }
  | { type: "shotChunk"; id: string; index: number; data: string };

const CHUNK_SIZE = 10_000;
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export default function BoothRoomPage() {
  const params = useParams<{ code: string }>();
  const searchParams = useSearchParams();
  const roomCode = String(params?.code ?? "").toLowerCase();
  const isHost = searchParams.get("host") === "1";
  const [inviteUrl, setInviteUrl] = useState(`/booth/${roomCode}`);

  useEffect(() => {
    setInviteUrl(`${window.location.origin}/booth/${roomCode}`);
  }, [roomCode]);

  const [displayName, setDisplayName] = useState("");
  const [joining, setJoining] = useState(false);
  const [connected, setConnected] = useState(false);
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [photos, setPhotos] = useState<Array<string | null>>([null, null, null, null]);
  const [activeShot, setActiveShot] = useState(0);
  const [filterIndex, setFilterIndex] = useState(0);
  const [designId, setDesignId] = useState<StripDesignId>("classic");
  const [exporting, setExporting] = useState(false);
  const [isFlashing, setIsFlashing] = useState(false);
  const [timerEnabled, setTimerEnabled] = useState(false);
  const [hostLock, setHostLock] = useState(false);
  const [backdropId, setBackdropId] = useState<BackdropId>("none");
  const [countdown, setCountdown] = useState<number | null>(null);
  const [previewSlot, setPreviewSlot] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "error" | "info"; text: string } | null>(null);

  const controlsLocked = hostLock && !isHost;
  const activeBackdrop = BACKDROPS.find((b) => b.id === backdropId) ?? BACKDROPS[0];

  // Keep latest state accessible inside LiveKit DataReceived listener for late-joiner sync.
  const latestStateRef = useRef({
    photos,
    activeShot,
    filterIndex,
    designId,
    timerEnabled,
    hostLock,
    backdropId,
  });
  useEffect(() => {
    latestStateRef.current = {
      photos,
      activeShot,
      filterIndex,
      designId,
      timerEnabled,
      hostLock,
      backdropId,
    };
  }, [photos, activeShot, filterIndex, designId, timerEnabled, hostLock, backdropId]);

  const roomRef = useRef<Room | null>(null);
  const videoElsRef = useRef<Map<string, HTMLVideoElement>>(new Map());
  const countdownTimerRef = useRef<number | null>(null);
  const incomingShotsRef = useRef<
    Map<string, { slot: number; nextActiveShot: number; total: number; parts: string[]; received: number }>
  >(new Map());

  function broadcast(msg: SyncMessage) {
    const room = roomRef.current;
    if (!room) return;
    const payload = textEncoder.encode(JSON.stringify(msg));
    room.localParticipant.publishData(payload, { reliable: true }).catch(() => {
      // Ignore transient data-channel errors so local UI stays responsive.
    });
  }

  function triggerFlash() {
    setIsFlashing(true);
    window.setTimeout(() => setIsFlashing(false), 180);
  }

  function sendChunkedShot(slot: number, dataUrl: string, nextActiveShot: number) {
    const shotId = crypto.randomUUID().slice(0, 8);
    const total = Math.ceil(dataUrl.length / CHUNK_SIZE);
    broadcast({ type: "shotStart", id: shotId, slot, nextActiveShot, total });
    for (let index = 0; index < total; index++) {
      broadcast({
        type: "shotChunk",
        id: shotId,
        index,
        data: dataUrl.slice(index * CHUNK_SIZE, (index + 1) * CHUNK_SIZE),
      });
    }
  }

  function selectFilter(index: number) {
    if (controlsLocked) return;
    setFilterIndex(index);
    broadcast({ type: "filter", filterIndex: index });
  }

  function selectDesign(id: StripDesignId) {
    if (controlsLocked) return;
    setDesignId(id);
    broadcast({ type: "design", designId: id });
  }

  function selectBackdrop(id: BackdropId) {
    if (controlsLocked) return;
    setBackdropId(id);
    broadcast({ type: "backdrop", id });
  }

  function toggleHostLock() {
    if (!isHost) return;
    const next = !hostLock;
    setHostLock(next);
    broadcast({ type: "hostLock", locked: next });
  }

  function selectShot(slot: number) {
    setActiveShot(slot);
    setPreviewSlot(photos[slot] ? (previewSlot === slot ? null : slot) : null);
    if (!controlsLocked) broadcast({ type: "activeShot", slot });
  }

  function toggleTimer() {
    if (controlsLocked) return;
    const next = !timerEnabled;
    setTimerEnabled(next);
    broadcast({ type: "timer", enabled: next });
  }

  function clearShot(slot: number) {
    if (controlsLocked) return;
    setPhotos((prev) => {
      const next = [...prev];
      next[slot] = null;
      return next;
    });
    setActiveShot(slot);
    if (previewSlot === slot) setPreviewSlot(null);
    broadcast({ type: "clear", slot });
  }

  function resetAll() {
    if (controlsLocked) return;
    setPhotos([null, null, null, null]);
    setActiveShot(0);
    setPreviewSlot(null);
    setFeedback(null);
    broadcast({ type: "reset" });
  }

  const activeFilter = FILTERS[filterIndex] ?? FILTERS[0];
  const completed = photos.filter(Boolean).length;

  useEffect(() => {
    return () => {
      if (countdownTimerRef.current !== null) {
        window.clearInterval(countdownTimerRef.current);
      }
      roomRef.current?.disconnect();
      roomRef.current = null;
    };
  }, []);

  // Sync MediaStreamTrack objects into mounted <video> elements.
  useEffect(() => {
    tiles.forEach((tile) => {
      const el = videoElsRef.current.get(tile.id);
      if (!el) return;
      if (tile.track) {
        const current = el.srcObject as MediaStream | null;
        if (!current || current.getVideoTracks()[0]?.id !== tile.track.id) {
          el.srcObject = new MediaStream([tile.track]);
        }
      } else {
        el.srcObject = null;
      }
    });
  }, [tiles]);

  async function joinRoom(event: React.FormEvent) {
    event.preventDefault();
    if (joining || connected) return;
    setJoining(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/livekit/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomCode, displayName: displayName.trim() || "Guest" }),
      });
      const data = (await res.json()) as { token?: string; url?: string; error?: string };
      if (!res.ok || !data.token || !data.url) {
        throw new Error(data.error ?? "Could not join room.");
      }

      const room = new Room();
      roomRef.current = room;

      const updateRemote = (track: RemoteTrack, participant: RemoteParticipant, add: boolean) => {
        if (track.kind !== Track.Kind.Video) return;
        setTiles((prev) => {
          const rest = prev.filter((t) => t.id !== participant.identity);
          if (!add) return rest;
          return [
            ...rest,
            {
              id: participant.identity,
              label: participant.name || "Friend",
              isLocal: false,
              track: track.mediaStreamTrack ?? null,
            },
          ];
        });
      };

      room.on(RoomEvent.TrackSubscribed, (track, _pub, participant) => {
        updateRemote(track, participant, true);
      });
      room.on(RoomEvent.TrackUnsubscribed, (track, _pub, participant) => {
        updateRemote(track, participant, false);
      });
      room.on(RoomEvent.ParticipantDisconnected, (participant) => {
        setTiles((prev) => prev.filter((t) => t.id !== participant.identity));
      });
      room.on(RoomEvent.DataReceived, (payload) => {
        try {
          const msg = JSON.parse(textDecoder.decode(payload)) as SyncMessage;
          if (msg.type === "filter" && typeof msg.filterIndex === "number") {
            setFilterIndex(msg.filterIndex);
          } else if (msg.type === "design" && msg.designId) {
            setDesignId(msg.designId);
          } else if (msg.type === "activeShot" && typeof msg.slot === "number") {
            setActiveShot(msg.slot);
          } else if (msg.type === "timer" && typeof msg.enabled === "boolean") {
            setTimerEnabled(msg.enabled);
          } else if (msg.type === "hostLock" && typeof msg.locked === "boolean") {
            setHostLock(msg.locked);
          } else if (msg.type === "backdrop" && msg.id) {
            setBackdropId(msg.id);
          } else if (msg.type === "syncRequest" && isHost) {
            // Reply with full current booth state for late-joining guests.
            const state = latestStateRef.current;
            broadcast({ type: "filter", filterIndex: state.filterIndex });
            broadcast({ type: "design", designId: state.designId });
            broadcast({ type: "timer", enabled: state.timerEnabled });
            broadcast({ type: "hostLock", locked: state.hostLock });
            broadcast({ type: "backdrop", id: state.backdropId });
            broadcast({ type: "activeShot", slot: state.activeShot });
            state.photos.forEach((dataUrl, slot) => {
              if (dataUrl) sendChunkedShot(slot, dataUrl, state.activeShot);
            });
          } else if (msg.type === "countdown") {
            setCountdown(msg.value);
          } else if (msg.type === "clear" && typeof msg.slot === "number") {
            setPhotos((prev) => {
              const next = [...prev];
              next[msg.slot] = null;
              return next;
            });
            setActiveShot(msg.slot);
            setPreviewSlot((cur) => (cur === msg.slot ? null : cur));
          } else if (msg.type === "reset") {
            setPhotos([null, null, null, null]);
            setActiveShot(0);
            setPreviewSlot(null);
          } else if (msg.type === "shotStart") {
            incomingShotsRef.current.set(msg.id, {
              slot: msg.slot,
              nextActiveShot: msg.nextActiveShot,
              total: msg.total,
              parts: new Array<string>(msg.total),
              received: 0,
            });
          } else if (msg.type === "shotChunk") {
            const entry = incomingShotsRef.current.get(msg.id);
            if (!entry || entry.parts[msg.index] !== undefined) return;
            entry.parts[msg.index] = msg.data;
            entry.received += 1;
            if (entry.received === entry.total) {
              const dataUrl = entry.parts.join("");
              incomingShotsRef.current.delete(msg.id);
              setPhotos((prev) => {
                const next = [...prev];
                next[entry.slot] = dataUrl;
                return next;
              });
              setActiveShot(entry.nextActiveShot);
              triggerFlash();
              setFeedback({ kind: "info", text: `Shared shot ${entry.slot + 1} captured!` });
            }
          }
        } catch {
          // Ignore malformed payloads.
        }
      });
      room.on(RoomEvent.Disconnected, () => {
        setConnected(false);
        setTiles([]);
      });

      await room.connect(data.url, data.token);
      await room.localParticipant.setCameraEnabled(true);

      const localPub = room.localParticipant.getTrackPublication(Track.Source.Camera);
      const localTrack = localPub?.track?.mediaStreamTrack ?? null;
      const localTile: Tile = {
        id: "local",
        label: `${displayName.trim() || "You"}${isHost ? " (Host)" : ""}`,
        isLocal: true,
        track: localTrack,
      };

      // Merge remote participants already in the room so guests always see the host.
      const existingRemotes: Tile[] = [];
      room.remoteParticipants.forEach((participant) => {
        participant.videoTrackPublications.forEach((pub) => {
          if (pub.track?.mediaStreamTrack) {
            existingRemotes.push({
              id: participant.identity,
              label: participant.name || "Friend",
              isLocal: false,
              track: pub.track.mediaStreamTrack,
            });
          }
        });
      });

      setTiles((prev) => {
        const merged = new Map<string, Tile>();
        merged.set("local", localTile);
        prev.forEach((t) => {
          if (t.id !== "local") merged.set(t.id, t);
        });
        existingRemotes.forEach((t) => merged.set(t.id, t));
        return Array.from(merged.values());
      });
      setConnected(true);
      if (!isHost) {
        broadcast({ type: "syncRequest" });
      }
      setFeedback({
        kind: "info",
        text: isHost
          ? "Booth started! Share the invite link so your partner or friends can join."
          : "You joined the live booth!",
      });
    } catch (err) {
      roomRef.current?.disconnect();
      roomRef.current = null;
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not connect to live booth.",
      });
    } finally {
      setJoining(false);
    }
  }

  function leaveRoom() {
    roomRef.current?.disconnect();
    roomRef.current = null;
    setConnected(false);
    setTiles([]);
    setFeedback(null);
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/booth/${roomCode}`);
      setFeedback({ kind: "info", text: "Invite link copied — send it to your partner or friends!" });
    } catch {
      setFeedback({ kind: "error", text: "Could not copy link. Copy the address bar without ?host=1." });
    }
  }

  function handleShutter() {
    if (countdown !== null) return;
    setPreviewSlot(null);
    if (!timerEnabled) {
      captureCombinedShot();
      return;
    }
    let remaining = 3;
    setCountdown(remaining);
    broadcast({ type: "countdown", value: remaining });
    countdownTimerRef.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining > 0) {
        setCountdown(remaining);
        broadcast({ type: "countdown", value: remaining });
        return;
      }
      if (countdownTimerRef.current !== null) {
        window.clearInterval(countdownTimerRef.current);
        countdownTimerRef.current = null;
      }
      setCountdown(null);
      broadcast({ type: "countdown", value: null });
      captureCombinedShot();
    }, 1000);
  }

  function captureCombinedShot() {
    const activeVideos = tiles
      .map((tile) => ({
        tile,
        el: videoElsRef.current.get(tile.id),
      }))
      .filter((item): item is { tile: Tile; el: HTMLVideoElement } =>
        Boolean(item.el && item.el.videoWidth > 0 && item.el.videoHeight > 0)
      );

    if (activeVideos.length === 0) {
      setFeedback({ kind: "error", text: "Waiting for camera video before taking a shot." });
      return;
    }

    // Combine all participants side-by-side into a single 800x600 frame so it
    // stays crisp for strip slots AND small enough to sync over LiveKit DataChannel.
    const W = 800;
    const H = 600;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (activeBackdrop.id !== "none") {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, activeBackdrop.canvasA);
      grad.addColorStop(1, activeBackdrop.canvasB);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = "#173f31";
    }
    ctx.fillRect(0, 0, W, H);

    const cols = activeVideos.length;
    const pad = activeBackdrop.id !== "none" ? 20 : 0;
    const cellW = (W - pad * (cols + 1)) / cols;
    const cellH = H - pad * 2;

    activeVideos.forEach(({ tile, el }, i) => {
      const x = pad + i * (cellW + pad);
      const y = pad;
      const crop = coverCropRect(el.videoWidth, el.videoHeight, cellW, cellH);
      ctx.save();
      if (pad > 0) {
        ctx.beginPath();
        ctx.roundRect(x, y, cellW, cellH, 18);
        ctx.clip();
      }
      if (tile.isLocal) {
        ctx.translate(x + cellW, y);
        ctx.scale(-1, 1);
        ctx.drawImage(el, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, cellW, cellH);
      } else {
        ctx.drawImage(el, crop.sx, crop.sy, crop.sw, crop.sh, x, y, cellW, cellH);
      }
      ctx.restore();
    });

    const dataUrl = canvas.toDataURL("image/jpeg", 0.68);
    const next = [...photos];
    next[activeShot] = dataUrl;
    const after = next.findIndex((p, i) => i > activeShot && p === null);
    const first = next.findIndex((p) => p === null);
    const nextSlot = after !== -1 ? after : first !== -1 ? first : activeShot;

    setPhotos(next);
    setActiveShot(nextSlot);
    triggerFlash();
    setFeedback({ kind: "info", text: `Saved shared shot ${activeShot + 1}.` });
    sendChunkedShot(activeShot, dataUrl, nextSlot);
  }

  async function runExport(action: "jpeg" | "pdf" | "print") {
    if (completed < 4 || exporting) return;
    setExporting(true);
    setFeedback(null);
    try {
      if (action === "jpeg") {
        await saveStripJpeg(photos, activeFilter.css, designId);
        setFeedback({ kind: "info", text: "JPEG strip saved." });
      } else if (action === "pdf") {
        await saveStripPdf(photos, activeFilter.css, designId);
        setFeedback({ kind: "info", text: "PDF strip saved." });
      } else {
        const res = await printStrip(photos, activeFilter.css, designId);
        if (!res.ok && res.error) setFeedback({ kind: "error", text: res.error });
      }
    } catch {
      setFeedback({ kind: "error", text: "Could not export strip." });
    } finally {
      setExporting(false);
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#f6f0e5] text-[#173f31]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-2 bg-[repeating-linear-gradient(90deg,#b11f2a_0_46px,#f6f0e5_46px_58px,#1d6048_58px_104px,#f6f0e5_104px_116px)]" />
      <Snowflake className="pointer-events-none absolute -right-12 bottom-8 h-52 w-52 text-[#b11f2a]/7" />

      <header className="relative z-10 mx-auto flex w-full max-w-[1200px] items-center justify-between px-5 pb-5 pt-7 sm:px-9">
        <Link href="/" className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-[#b3212d] text-[#fffaf1] shadow-sm">
            <CameraIcon className="h-5 w-5" />
          </span>
          <span className="font-display text-[23px] font-bold tracking-[-0.03em]">cl1ck</span>
        </Link>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-[#d9cfbe] bg-white/60 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-[#5f705f]">
            Code: {roomCode}
          </span>
          <button
            type="button"
            onClick={copyLink}
            className="rounded-full border border-[#1d6048] bg-[#1d6048] px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#174f39]"
          >
            Copy link
          </button>
        </div>
      </header>

      <section className="relative z-10 mx-auto w-full max-w-[1000px] px-5 pb-14 sm:px-9">
        <div className="overflow-hidden rounded-[28px] bg-[#183d31] p-4 shadow-[0_30px_80px_rgba(58,60,42,.18)] sm:p-6">
          {!connected ? (
            <form onSubmit={joinRoom} className="mx-auto max-w-md py-8 text-center text-white">
              <span className="inline-block rounded-full bg-[#f0ca61]/20 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#f0ca61]">
                {isHost ? "You're the host" : "Invited guest"}
              </span>
              <h1 className="font-display mt-3 text-3xl font-bold">
                {isHost ? "Your live booth is ready" : "You're invited to cl1ck"}
              </h1>
              <p className="mt-2 text-xs leading-5 text-white/75">
                {isHost
                  ? "Send this invite link to your partner or friends so they join as guests, then enter your name and start the booth."
                  : "Enter your name below to join the host's live photo booth. Everyone in the room appears together in every shot."}
              </p>

              {isHost && (
                <div className="mt-5 flex items-center gap-2 rounded-xl border border-white/15 bg-[#102c23] p-2 text-left">
                  <span className="min-w-0 flex-1 truncate px-2 text-[11px] font-medium text-white/80">
                    {inviteUrl}
                  </span>
                  <button
                    type="button"
                    onClick={copyLink}
                    className="shrink-0 rounded-lg bg-[#f0ca61] px-3 py-1.5 text-[11px] font-extrabold text-[#173f31] transition hover:bg-[#f5d87e]"
                  >
                    Copy
                  </button>
                </div>
              )}

              <input
                type="text"
                required
                maxLength={32}
                placeholder={isHost ? "Your name (host)" : "Your name"}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-4 w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-white/45 outline-none focus:border-[#f0ca61]"
              />
              <button
                type="submit"
                disabled={joining}
                className="mt-3 w-full rounded-xl bg-[#b3212d] py-3 text-sm font-extrabold text-white transition hover:bg-[#9e1924] disabled:opacity-50"
              >
                {joining ? "Connecting..." : isHost ? "Start booth" : "Join booth"}
              </button>
              <div className="mt-3 min-h-[36px]">
                {feedback && (
                  <p
                    role={feedback.kind === "error" ? "alert" : "status"}
                    className={`rounded-xl px-3 py-2 text-xs ${
                      feedback.kind === "error"
                        ? "bg-[#7d2529]/75 text-white"
                        : "bg-[#244b3e] text-[#f0ca61]"
                    }`}
                  >
                    {feedback.text}
                  </p>
                )}
              </div>
            </form>
          ) : (
            <>
              <div className="mb-3 flex items-center justify-between text-[11px] text-white/75">
                <span className="flex items-center gap-2 font-bold uppercase tracking-[0.14em]">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-[#e6484f]" />
                  {tiles.length} in frame
                </span>
                <button
                  type="button"
                  onClick={leaveRoom}
                  className="rounded-full border border-white/25 px-3 py-1 font-bold hover:border-white/50 hover:text-white"
                >
                  Leave room
                </button>
              </div>

              <div
                className="relative aspect-[4/3] overflow-hidden rounded-[18px] bg-[#102c23]"
                style={
                  activeBackdrop.id !== "none" ? { background: activeBackdrop.css } : undefined
                }
              >
                <div
                  className={`grid h-full w-full ${activeBackdrop.id !== "none" ? "gap-3 p-3" : ""}`}
                  style={{ gridTemplateColumns: `repeat(${Math.max(tiles.length, 1)}, minmax(0, 1fr))` }}
                >
                  {tiles.map((tile) => (
                    <div
                      key={tile.id}
                      className={`relative h-full w-full overflow-hidden ${
                        activeBackdrop.id !== "none" ? "rounded-2xl ring-2 ring-white/45 shadow-lg" : ""
                      }`}
                    >
                      <video
                        autoPlay
                        muted={tile.isLocal}
                        playsInline
                        ref={(el) => {
                          if (el) videoElsRef.current.set(tile.id, el);
                          else videoElsRef.current.delete(tile.id);
                        }}
                        className={`h-full w-full object-cover ${tile.isLocal ? "scale-x-[-1]" : ""}`}
                        style={{ filter: activeFilter.css }}
                      />
                      <span className="absolute bottom-2.5 left-2.5 rounded-full bg-[#102c23]/75 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                        {tile.label}
                      </span>
                    </div>
                  ))}
                </div>
                {previewSlot !== null && photos[previewSlot] && (
                  <div className="absolute inset-0 z-10 bg-[#102c23]">
                    <img
                      src={photos[previewSlot]!}
                      alt={`Preview shot ${previewSlot + 1}`}
                      className="h-full w-full object-cover"
                      style={{ filter: activeFilter.css }}
                    />
                    <button
                      type="button"
                      onClick={() => setPreviewSlot(null)}
                      className="absolute right-3 top-3 rounded-full bg-[#102c23]/85 px-3 py-1.5 text-[11px] font-bold text-white backdrop-blur transition hover:bg-[#173f31]"
                    >
                      Back to live
                    </button>
                    <span className="absolute bottom-3 left-3 rounded-full bg-[#102c23]/80 px-3 py-1 text-[10px] font-semibold text-[#f0ca61]">
                      Shot {previewSlot + 1} preview
                    </span>
                  </div>
                )}
                {countdown !== null && (
                  <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center bg-[#102c23]/45 backdrop-blur-[2px]">
                    <span className="font-display text-8xl font-bold text-[#f0ca61] drop-shadow-lg">
                      {countdown}
                    </span>
                  </div>
                )}
                {isFlashing && <div className="absolute inset-0 z-30 bg-white" />}
              </div>

              <div className="mt-4 grid grid-cols-4 gap-2">
                {photos.map((photo, index) => (
                  <div key={index} className="group relative aspect-[4/3]">
                    <button
                      type="button"
                      aria-label={photo ? `Preview shot ${index + 1}` : `Select shot ${index + 1}`}
                      onClick={() => selectShot(index)}
                      className={`h-full w-full overflow-hidden rounded-xl border-2 transition ${
                        previewSlot === index
                          ? "border-[#f0ca61] ring-2 ring-[#f0ca61]/40"
                          : index === activeShot
                            ? "border-[#f0ca61]"
                            : "border-white/10 opacity-75 hover:opacity-100"
                      }`}
                    >
                      {photo ? (
                        <img
                          src={photo}
                          alt={`Shared shot ${index + 1}`}
                          className="h-full w-full object-cover"
                          style={{ filter: activeFilter.css }}
                        />
                      ) : (
                        <span className="grid h-full w-full place-items-center bg-[#244b3e] text-xs font-bold text-white/55">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                      )}
                    </button>
                    {photo && !controlsLocked && (
                      <button
                        type="button"
                        aria-label={`Clear shot ${index + 1}`}
                        onClick={() => clearShot(index)}
                        className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-[#102c23]/85 text-[11px] font-bold text-white opacity-90 transition hover:bg-[#b3212d] sm:opacity-0 sm:group-hover:opacity-100"
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white/50">
                    Filter
                  </span>
                  {FILTERS.map((f, i) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => selectFilter(i)}
                      className={`rounded-full border px-3 py-1 text-[11px] font-bold ${
                        i === filterIndex
                          ? "border-[#f0ca61] bg-[#f0ca61] text-[#173f31]"
                          : "border-white/20 text-white/65 hover:text-white"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    aria-pressed={timerEnabled}
                    onClick={toggleTimer}
                    className={`rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                      timerEnabled
                        ? "border-[#f0ca61] bg-[#f0ca61] text-[#173f31]"
                        : "border-white/20 text-white/65 hover:text-white"
                    }`}
                  >
                    3s timer
                  </button>
                </div>
                {completed > 0 && !controlsLocked && (
                  <button
                    type="button"
                    onClick={resetAll}
                    className="rounded-full px-2.5 py-1 text-[11px] font-bold text-white/60 transition hover:bg-white/10 hover:text-white"
                  >
                    Start over
                  </button>
                )}
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white/50">
                    Backdrop
                  </span>
                  {BACKDROPS.map((bg) => (
                    <button
                      key={bg.id}
                      type="button"
                      disabled={controlsLocked}
                      aria-pressed={bg.id === backdropId}
                      onClick={() => selectBackdrop(bg.id)}
                      className={`rounded-full border px-3 py-1 text-[11px] font-bold transition disabled:opacity-45 ${
                        bg.id === backdropId
                          ? "border-[#f0ca61] bg-[#f0ca61] text-[#173f31]"
                          : "border-white/20 text-white/65 hover:text-white"
                      }`}
                    >
                      {bg.label}
                    </button>
                  ))}
                </div>
                {isHost ? (
                  <button
                    type="button"
                    aria-pressed={hostLock}
                    onClick={toggleHostLock}
                    className={`rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                      hostLock
                        ? "border-[#b3212d] bg-[#b3212d] text-white"
                        : "border-white/20 text-white/65 hover:text-white"
                    }`}
                  >
                    {hostLock ? "Host locked" : "Host lock"}
                  </button>
                ) : (
                  controlsLocked && (
                    <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-[#f0ca61]">
                      Host is controlling
                    </span>
                  )
                )}
              </div>

              {feedback && (
                <p
                  role={feedback.kind === "error" ? "alert" : "status"}
                  className={`mt-3 rounded-xl px-3 py-2 text-center text-xs ${
                    feedback.kind === "error"
                      ? "bg-[#7d2529]/75 text-white"
                      : "bg-[#244b3e] text-[#f0ca61]"
                  }`}
                >
                  {feedback.text}
                </p>
              )}

              <button
                type="button"
                disabled={countdown !== null || controlsLocked}
                onClick={handleShutter}
                className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#b3212d] text-sm font-extrabold text-white transition hover:bg-[#9e1924] disabled:opacity-55"
              >
                <CameraIcon className="h-5 w-5" />
                {countdown !== null
                  ? `Capturing in ${countdown}...`
                  : controlsLocked
                    ? "Waiting for host shutter..."
                    : `Take shared shot (${activeShot + 1}/4)`}
              </button>

              <div className="mt-4 flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white/50">
                  Strip
                </span>
                {STRIP_DESIGNS.map((design) => (
                  <button
                    key={design.id}
                    type="button"
                    onClick={() => selectDesign(design.id)}
                    className={`rounded-full border px-3 py-1 text-[11px] font-bold ${
                      design.id === designId
                        ? "border-[#f0ca61] bg-[#f0ca61] text-[#173f31]"
                        : "border-white/20 text-white/65 hover:text-white"
                    }`}
                  >
                    {design.label}
                  </button>
                ))}
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={completed < 4 || exporting}
                  onClick={() => runExport("jpeg")}
                  className="min-h-11 rounded-xl bg-[#1d6048] text-xs font-extrabold text-white transition hover:bg-[#174f39] disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white/55"
                >
                  Save JPEG
                </button>
                <button
                  type="button"
                  disabled={completed < 4 || exporting}
                  onClick={() => runExport("pdf")}
                  className="min-h-11 rounded-xl bg-[#b3212d] text-xs font-extrabold text-white transition hover:bg-[#9e1924] disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white/55"
                >
                  Save PDF
                </button>
                <button
                  type="button"
                  disabled={completed < 4 || exporting}
                  onClick={() => runExport("print")}
                  className="min-h-11 rounded-xl border border-white/25 text-xs font-extrabold text-white transition hover:bg-white/15 disabled:cursor-not-allowed disabled:border-white/15 disabled:text-white/55"
                >
                  Print
                </button>
              </div>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
