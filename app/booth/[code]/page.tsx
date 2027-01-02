"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Room, RoomEvent, Track, type RemoteTrack, type RemoteParticipant } from "livekit-client";
import { AuthBar } from "@/components/auth-bar";
import { Cl1ckLogo } from "@/components/cl1ck-logo";
import { StripLightbox } from "@/components/strip-lightbox";
import { CameraIcon } from "@/components/icons";
import { ThemeMotif } from "@/components/theme-motif";
import { useToast } from "@/components/toast";
import { saveSessionToCloud } from "@/lib/supabase/sessions";
import {
  FILTERS,
  STRIP_DESIGNS,
  type GifStyle,
  type StripDesignId,
  composeStrip,
  coverCropRect,
  downloadBlobUrl,
  printStrip,
  renderBoomerangGif,
  saveStripGif,
  saveStripJpeg,
  saveStripPdf,
} from "@/lib/strip";

interface Tile {
  id: string;
  identity: string;
  label: string;
  isLocal: boolean;
  joinedAt: number;
  track: MediaStreamTrack | null;
}

/**
 * Deterministic left-to-right ordering: respects host's custom drag order first, then keeps
 * host leftmost and any newcomers in server join order so latecomers always append at the end.
 */
function sortTiles(
  list: Tile[],
  hostIdentity: string | null,
  customOrder: string[] = []
): Tile[] {
  const rank = new Map<string, number>();
  customOrder.forEach((id, idx) => rank.set(id, idx));
  return [...list].sort((a, b) => {
    const ra = rank.has(a.identity) ? rank.get(a.identity)! : Number.MAX_SAFE_INTEGER;
    const rb = rank.has(b.identity) ? rank.get(b.identity)! : Number.MAX_SAFE_INTEGER;
    if (ra !== rb) return ra - rb;
    const aHost = hostIdentity && a.identity === hostIdentity ? 0 : 1;
    const bHost = hostIdentity && b.identity === hostIdentity ? 0 : 1;
    if (aHost !== bHost) return aHost - bHost;
    if (a.joinedAt !== b.joinedAt) return a.joinedAt - b.joinedAt;
    return a.identity.localeCompare(b.identity);
  });
}

const BACKDROPS = [
  { id: "none", label: "None", css: "none", canvasA: "var(--t-dark)", canvasB: "var(--t-dark)" },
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
    css: "linear-gradient(145deg, #6e1f27 0%, #a0322b 55%, var(--t-gold) 100%)",
    canvasA: "#6e1f27",
    canvasB: "var(--t-gold)",
  },
  {
    id: "starry",
    label: "Starry",
    css: "linear-gradient(160deg, #0d2233 0%, var(--t-dark) 60%, var(--t-dark-soft) 100%)",
    canvasA: "#0d2233",
    canvasB: "var(--t-dark-soft)",
  },
] as const;

type BackdropId = (typeof BACKDROPS)[number]["id"];

type SyncMessage =
  | { type: "filter"; filterIndex: number }
  | { type: "design"; designId: StripDesignId }
  | { type: "activeShot"; slot: number }
  | { type: "timer"; enabled: boolean }
  | { type: "hostLock"; locked: boolean }
  | { type: "phase"; phase: "capture" | "preview" }
  | { type: "backdrop"; id: BackdropId }
  | { type: "seamless"; enabled: boolean }
  | { type: "hostId"; identity: string }
  | { type: "roomMode"; mode: "Duo" | "Group" }
  | { type: "tileOrder"; order: string[] }
  | { type: "previewTab"; tab: "strip" | "gif" }
  | { type: "gifStyle"; style: GifStyle }
  | { type: "syncRequest" }
  | { type: "countdown"; value: number | null }
  | { type: "clear"; slot: number }
  | { type: "reset" }
  | {
      type: "shotStart";
      id: string;
      slot: number;
      nextActiveShot: number;
      total: number;
      silent?: boolean;
      clipIndex?: number;
    }
  | { type: "shotChunk"; id: string; index: number; data: string };

const CHUNK_SIZE = 10_000;
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

/** Resolve CSS custom properties like var(--t-gold) because Canvas API cannot parse them. */
function resolveCanvasColor(value: string, fallback: string): string {
  const match = value.match(/^var\((--[^),\s]+)(?:\s*,\s*([^)]+))?\)$/);
  if (!match) return value;
  if (typeof document === "undefined") return match[2]?.trim() || fallback;
  const resolved = getComputedStyle(document.documentElement).getPropertyValue(match[1]).trim();
  return resolved || match[2]?.trim() || fallback;
}

export default function BoothRoomPage() {
  const params = useParams<{ code: string }>();
  const searchParams = useSearchParams();
  const roomCode = String(params?.code ?? "").toLowerCase();
  const isHost = searchParams.get("host") === "1";
  const initialRoomMode: "Duo" | "Group" =
    searchParams.get("mode") === "group" ? "Group" : "Duo";
  const [roomMode, setRoomMode] = useState<"Duo" | "Group">(initialRoomMode);
  const initialName = (searchParams.get("name") ?? "").trim().slice(0, 32);
  const autoStart = isHost && searchParams.get("autostart") === "1" && Boolean(initialName);
  const [inviteUrl, setInviteUrl] = useState(`/booth/${roomCode}`);

  useEffect(() => {
    setInviteUrl(`${window.location.origin}/booth/${roomCode}`);
  }, [roomCode]);

  const { notify } = useToast();
  const [phase, setPhase] = useState<"capture" | "preview">("capture");
  const [stripPreviewUrl, setStripPreviewUrl] = useState<string | null>(null);
  const [stripZoomOpen, setStripZoomOpen] = useState(false);
  const [previewTab, setPreviewTab] = useState<"strip" | "gif">("strip");
  const [gifStyle, setGifStyle] = useState<GifStyle>("strip");
  const [gifPreviewUrl, setGifPreviewUrl] = useState<string | null>(null);
  const [gifRendering, setGifRendering] = useState(false);
  const [motionClips, setMotionClips] = useState<Array<string[] | null>>([null, null, null, null]);
  const [seamless, setSeamless] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [micBusy, setMicBusy] = useState(false);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [remoteAudioIds, setRemoteAudioIds] = useState<string[]>([]);
  const remoteAudioTracksRef = useRef<Map<string, MediaStreamTrack>>(new Map());
  const audioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const [displayName, setDisplayName] = useState(initialName);
  const autoStartedRef = useRef(false);
  const [connecting, setJoining] = useState(false);
  const [connected, setConnected] = useState(false);
  const [hasLeft, setHasLeft] = useState(false);
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [dragSourceId, setDragSourceId] = useState<string | null>(null);
  const [dragTargetId, setDragTargetId] = useState<string | null>(null);
  const tileOrderRef = useRef<string[]>([]);
  const dragSourceRef = useRef<string | null>(null);
  const dragTargetRef = useRef<string | null>(null);
  const [photos, setPhotos] = useState<Array<string | null>>([null, null, null, null]);
  const [activeShot, setActiveShot] = useState(0);
  const [filterIndex, setFilterIndex] = useState(0);
  const [designId, setDesignId] = useState<StripDesignId>("classic");
  const [exporting, setExporting] = useState(false);
  const [isFlashing, setIsFlashing] = useState(false);
  const [timerEnabled, setTimerEnabled] = useState(false);
  const [hostLock, setHostLock] = useState(true);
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
    seamless,
    phase,
    previewTab,
    gifStyle,
    roomMode,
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
      seamless,
      phase,
      previewTab,
      gifStyle,
      roomMode,
    };
  }, [
    photos,
    activeShot,
    filterIndex,
    designId,
    timerEnabled,
    hostLock,
    backdropId,
    seamless,
    phase,
    previewTab,
    gifStyle,
    roomMode,
  ]);

  const hostIdRef = useRef<string | null>(null);

  const motionClipsRef = useRef<Array<string[] | null>>(motionClips);
  const gifPreviewKeyRef = useRef<string>("");
  const gifUrlRef = useRef<string | null>(null);
  useEffect(() => {
    motionClipsRef.current = motionClips;
  }, [motionClips]);
  useEffect(() => {
    return () => {
      if (gifUrlRef.current) URL.revokeObjectURL(gifUrlRef.current);
    };
  }, []);

  const roomRef = useRef<Room | null>(null);
  const videoElsRef = useRef<Map<string, HTMLVideoElement>>(new Map());
  const countdownTimerRef = useRef<number | null>(null);
  const autoNextTimerRef = useRef<number | null>(null);
  const incomingShotsRef = useRef<
    Map<
      string,
      {
        slot: number;
        nextActiveShot: number;
        total: number;
        parts: string[];
        received: number;
        silent?: boolean;
        clipIndex?: number;
      }
    >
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

  function sendChunkedShot(
    slot: number,
    dataUrl: string,
    nextActiveShot: number,
    silent = false,
    clipIndex?: number
  ) {
    const shotId = crypto.randomUUID().slice(0, 8);
    const total = Math.ceil(dataUrl.length / CHUNK_SIZE);
    broadcast({ type: "shotStart", id: shotId, slot, nextActiveShot, total, silent, clipIndex });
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

  function toggleSeamless() {
    if (controlsLocked) return;
    const next = !seamless;
    setSeamless(next);
    broadcast({ type: "seamless", enabled: next });
  }

  function toggleHostLock() {
    if (!isHost) return;
    const next = !hostLock;
    setHostLock(next);
    broadcast({ type: "hostLock", locked: next });
  }

  function changePhase(next: "capture" | "preview") {
    if (controlsLocked) return;
    setPhase(next);
    broadcast({ type: "phase", phase: next });
  }

  function selectPreviewTab(tab: "strip" | "gif") {
    if (controlsLocked) return;
    setPreviewTab(tab);
    broadcast({ type: "previewTab", tab });
  }

  function selectGifStyle(style: GifStyle) {
    if (controlsLocked) return;
    setGifStyle(style);
    broadcast({ type: "gifStyle", style });
  }

  function swapTileOrder(sourceId: string, targetId: string) {
    if (!isHost || sourceId === targetId) return;
    const currentOrder = tiles.map((t) => t.identity);
    const fromIdx = currentOrder.indexOf(sourceId);
    const toIdx = currentOrder.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const nextOrder = [...currentOrder];
    nextOrder[fromIdx] = targetId;
    nextOrder[toIdx] = sourceId;
    tileOrderRef.current = nextOrder;
    setTiles((prev) => sortTiles(prev, hostIdRef.current, nextOrder));
    broadcast({ type: "tileOrder", order: nextOrder });
  }

  function clearDragState() {
    dragSourceRef.current = null;
    dragTargetRef.current = null;
    setDragSourceId(null);
    setDragTargetId(null);
  }

  function handleTilePointerDown(e: React.PointerEvent<HTMLDivElement>, identity: string) {
    if (!isHost || tiles.length < 2) return;
    dragSourceRef.current = identity;
    dragTargetRef.current = null;
    setDragSourceId(identity);
    setDragTargetId(null);
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handleTilePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const src = dragSourceRef.current;
    if (!src) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const hit = el?.closest("[data-tile-identity]") as HTMLElement | null;
    const targetId = hit?.dataset.tileIdentity ?? null;
    const nextTarget = targetId && targetId !== src ? targetId : null;
    if (nextTarget !== dragTargetRef.current) {
      dragTargetRef.current = nextTarget;
      setDragTargetId(nextTarget);
    }
  }

  function handleTilePointerUp() {
    const src = dragSourceRef.current;
    const tgt = dragTargetRef.current;
    clearDragState();
    if (src && tgt && src !== tgt) {
      swapTileOrder(src, tgt);
    }
  }

  function selectShot(slot: number) {
    setPreviewSlot(photos[slot] ? (previewSlot === slot ? null : slot) : null);
    if (!controlsLocked) {
      setActiveShot(slot);
      broadcast({ type: "activeShot", slot });
    }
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
    setMotionClips((prev) => {
      const next = [...prev];
      next[slot] = null;
      return next;
    });
    setActiveShot(slot);
    if (previewSlot === slot) setPreviewSlot(null);
    setPhase("capture");
    setStripPreviewUrl(null);
    broadcast({ type: "clear", slot });
  }

  function cancelCountdown(shouldBroadcast = false) {
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    if (autoNextTimerRef.current !== null) {
      window.clearTimeout(autoNextTimerRef.current);
      autoNextTimerRef.current = null;
    }
    setCountdown(null);
    if (shouldBroadcast) broadcast({ type: "countdown", value: null });
  }

  function resetAll() {
    if (controlsLocked) return;
    cancelCountdown(true);
    setPhotos([null, null, null, null]);
    setMotionClips([null, null, null, null]);
    setActiveShot(0);
    setPreviewSlot(null);
    setPhase("capture");
    setStripPreviewUrl(null);
    setPreviewTab("strip");
    if (gifUrlRef.current) {
      URL.revokeObjectURL(gifUrlRef.current);
      gifUrlRef.current = null;
    }
    setGifPreviewUrl(null);
    setFeedback(null);
    broadcast({ type: "reset" });
  }

  const activeFilter = FILTERS[filterIndex] ?? FILTERS[0];
  const completed = photos.filter(Boolean).length;

  const stripPreviewKeyRef = useRef<string>("");

  useEffect(() => {
    if (phase !== "preview" || completed < 4) return;
    let cancelled = false;
    const key = `${designId}|${activeFilter.css}`;
    composeStrip(photos, activeFilter.css, designId)
      .then((canvas) => {
        if (!cancelled) {
          stripPreviewKeyRef.current = key;
          setStripPreviewUrl(canvas.toDataURL("image/jpeg", 0.92));
        }
      })
      .catch(() => {
        if (!cancelled) notify("error", "Could not render strip preview.");
      });
    return () => {
      cancelled = true;
    };
  }, [phase, photos, activeFilter.css, designId, completed, notify]);

  // Render live animated Boomerang GIF whenever user switches to the Boomerang preview tab.
  useEffect(() => {
    if (phase !== "preview" || previewTab !== "gif" || completed < 4) return;
    let cancelled = false;
    const key = `${gifStyle}|${designId}|${activeFilter.css}`;
    setGifRendering(true);
    renderBoomerangGif({
      photos,
      motionClips,
      filterCss: activeFilter.css,
      designId,
      style: gifStyle,
    })
      .then(({ url }) => {
        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        if (gifUrlRef.current) URL.revokeObjectURL(gifUrlRef.current);
        gifUrlRef.current = url;
        gifPreviewKeyRef.current = key;
        setGifPreviewUrl(url);
      })
      .catch(() => {
        if (!cancelled) notify("error", "Could not render boomerang GIF preview.");
      })
      .finally(() => {
        if (!cancelled) setGifRendering(false);
      });
    return () => {
      cancelled = true;
    };
  }, [phase, previewTab, gifStyle, designId, activeFilter.css, photos, motionClips, completed, notify]);

  function stopAndDisconnect(room: Room | null) {
    if (!room) return;
    room.localParticipant.trackPublications.forEach((pub) => {
      pub.track?.stop();
    });
    remoteAudioTracksRef.current.clear();
    audioElsRef.current.forEach((el) => {
      el.srcObject = null;
    });
    setRemoteAudioIds([]);
    setMicOn(false);
    void room.disconnect();
  }

  // Keep remote voice tracks attached across capture <-> preview switches.
  useEffect(() => {
    remoteAudioIds.forEach((id) => {
      const el = audioElsRef.current.get(id);
      const track = remoteAudioTracksRef.current.get(id);
      if (!el) return;
      el.muted = !speakerOn;
      if (track) {
        const current = el.srcObject as MediaStream | null;
        if (!current || current.getAudioTracks()[0]?.id !== track.id) {
          el.srcObject = new MediaStream([track]);
        }
        void el.play().catch(() => {
          // Autoplay may wait for next user tap on mobile Safari.
        });
      }
    });
  }, [remoteAudioIds, speakerOn]);

  async function toggleMic() {
    const room = roomRef.current;
    if (!room || micBusy) return;
    setMicBusy(true);
    try {
      await room.startAudio().catch(() => {});
      const next = !micOn;
      await room.localParticipant.setMicrophoneEnabled(next, {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      });
      setMicOn(next);
    } catch {
      notify("error", "Couldn't access your microphone. Check browser permissions.");
    } finally {
      setMicBusy(false);
    }
  }

  async function toggleSpeaker() {
    const room = roomRef.current;
    const next = !speakerOn;
    setSpeakerOn(next);
    if (room && next) {
      await room.startAudio().catch(() => {});
      audioElsRef.current.forEach((el) => {
        el.muted = false;
        void el.play().catch(() => {});
      });
    }
  }

  useEffect(() => {
    return () => {
      if (countdownTimerRef.current !== null) {
        window.clearInterval(countdownTimerRef.current);
      }
      stopAndDisconnect(roomRef.current);
      roomRef.current = null;
    };
  }, []);

  // Sync MediaStreamTrack objects into mounted <video> elements (also on return from preview).
  useEffect(() => {
    if (phase !== "capture") return;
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
  }, [tiles, phase]);

  async function connectToRoom(nameToUse: string) {
    if (connecting || connected) return;
    setHasLeft(false);
    setJoining(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/livekit/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomCode, displayName: nameToUse.trim() || "Guest" }),
      });
      const data = (await res.json()) as { token?: string; url?: string; error?: string };
      if (!res.ok || !data.token || !data.url) {
        throw new Error(data.error ?? "Could not join room.");
      }

      const room = new Room();
      roomRef.current = room;

      const updateRemote = (track: RemoteTrack, participant: RemoteParticipant, add: boolean) => {
        if (track.kind === Track.Kind.Audio) {
          if (add && track.mediaStreamTrack) {
            remoteAudioTracksRef.current.set(participant.identity, track.mediaStreamTrack);
          } else {
            remoteAudioTracksRef.current.delete(participant.identity);
          }
          setRemoteAudioIds(Array.from(remoteAudioTracksRef.current.keys()));
          return;
        }
        if (track.kind !== Track.Kind.Video) return;
        setTiles((prev) => {
          const rest = prev.filter((t) => t.id !== participant.identity);
          if (!add) return sortTiles(rest, hostIdRef.current, tileOrderRef.current);
          return sortTiles(
            [
              ...rest,
              {
                id: participant.identity,
                identity: participant.identity,
                label: participant.name || "Friend",
                isLocal: false,
                joinedAt: participant.joinedAt?.getTime() ?? Number.MAX_SAFE_INTEGER,
                track: track.mediaStreamTrack ?? null,
              },
            ],
            hostIdRef.current,
            tileOrderRef.current
          );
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
        if (remoteAudioTracksRef.current.delete(participant.identity)) {
          setRemoteAudioIds(Array.from(remoteAudioTracksRef.current.keys()));
        }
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
          } else if (msg.type === "phase" && (msg.phase === "capture" || msg.phase === "preview")) {
            setPhase(msg.phase);
          } else if (msg.type === "backdrop" && msg.id) {
            setBackdropId(msg.id);
          } else if (msg.type === "seamless" && typeof msg.enabled === "boolean") {
            setSeamless(msg.enabled);
          } else if (msg.type === "hostId" && typeof msg.identity === "string") {
            hostIdRef.current = msg.identity;
            setTiles((prev) => sortTiles(prev, hostIdRef.current, tileOrderRef.current));
          } else if (msg.type === "roomMode" && (msg.mode === "Duo" || msg.mode === "Group")) {
            setRoomMode(msg.mode);
          } else if (msg.type === "tileOrder" && Array.isArray(msg.order)) {
            const clean = msg.order.filter((id): id is string => typeof id === "string");
            tileOrderRef.current = clean;
            setTiles((prev) => sortTiles(prev, hostIdRef.current, clean));
          } else if (msg.type === "previewTab" && (msg.tab === "strip" || msg.tab === "gif")) {
            setPreviewTab(msg.tab);
          } else if (msg.type === "gifStyle" && (msg.style === "strip" || msg.style === "plain")) {
            setGifStyle(msg.style);
          } else if (msg.type === "syncRequest" && isHost) {
            // Reply with full current booth state for late-joining guests.
            const state = latestStateRef.current;
            if (hostIdRef.current) {
              broadcast({ type: "hostId", identity: hostIdRef.current });
            }
            broadcast({ type: "roomMode", mode: state.roomMode });
            if (tileOrderRef.current.length > 0) {
              broadcast({ type: "tileOrder", order: tileOrderRef.current });
            }
            broadcast({ type: "filter", filterIndex: state.filterIndex });
            broadcast({ type: "design", designId: state.designId });
            broadcast({ type: "timer", enabled: state.timerEnabled });
            broadcast({ type: "hostLock", locked: state.hostLock });
            broadcast({ type: "backdrop", id: state.backdropId });
            broadcast({ type: "seamless", enabled: state.seamless });
            broadcast({ type: "activeShot", slot: state.activeShot });
            state.photos.forEach((dataUrl, slot) => {
              if (dataUrl) {
                sendChunkedShot(slot, dataUrl, state.activeShot, true);
                const clip = motionClipsRef.current[slot];
                if (clip && clip.length > 1) {
                  clip.slice(1).forEach((frame, offset) => {
                    sendChunkedShot(slot, frame, state.activeShot, true, offset + 1);
                  });
                }
              }
            });
            broadcast({ type: "gifStyle", style: state.gifStyle });
            broadcast({ type: "previewTab", tab: state.previewTab });
            broadcast({ type: "phase", phase: state.phase });
          } else if (msg.type === "countdown") {
            setCountdown(msg.value);
          } else if (msg.type === "clear" && typeof msg.slot === "number") {
            setPhotos((prev) => {
              const next = [...prev];
              next[msg.slot] = null;
              return next;
            });
            setMotionClips((prev) => {
              const next = [...prev];
              next[msg.slot] = null;
              return next;
            });
            setActiveShot(msg.slot);
            setPreviewSlot((cur) => (cur === msg.slot ? null : cur));
            setPhase("capture");
            setStripPreviewUrl(null);
          } else if (msg.type === "reset") {
            setPhotos([null, null, null, null]);
            setMotionClips([null, null, null, null]);
            setActiveShot(0);
            setPreviewSlot(null);
            setPhase("capture");
            setStripPreviewUrl(null);
          } else if (msg.type === "shotStart") {
            if (!Number.isInteger(msg.total) || msg.total < 1 || msg.total > 200) return;
            incomingShotsRef.current.set(msg.id, {
              slot: msg.slot,
              nextActiveShot: msg.nextActiveShot,
              total: msg.total,
              parts: new Array<string>(msg.total),
              received: 0,
              silent: msg.silent,
              clipIndex: msg.clipIndex,
            });
          } else if (msg.type === "shotChunk") {
            const entry = incomingShotsRef.current.get(msg.id);
            if (
              !entry ||
              !Number.isInteger(msg.index) ||
              msg.index < 0 ||
              msg.index >= entry.total ||
              entry.parts[msg.index] !== undefined
            ) {
              return;
            }
            entry.parts[msg.index] = msg.data;
            entry.received += 1;
            if (entry.received === entry.total) {
              const dataUrl = entry.parts.join("");
              incomingShotsRef.current.delete(msg.id);
              if (!dataUrl.startsWith("data:image/jpeg;base64,")) return;
              if (typeof entry.clipIndex === "number" && entry.clipIndex >= 1 && entry.clipIndex <= 4) {
                setMotionClips((prev) => {
                  const next = [...prev];
                  const hero = latestStateRef.current.photos[entry.slot];
                  const existing = next[entry.slot] ? [...next[entry.slot]!] : hero ? [hero] : [];
                  existing[entry.clipIndex!] = dataUrl;
                  next[entry.slot] = existing;
                  motionClipsRef.current = next;
                  return next;
                });
                return;
              }
              setPhotos((prev) => {
                const next = [...prev];
                next[entry.slot] = dataUrl;
                latestStateRef.current.photos = next;
                return next;
              });
              // Keep hero synced as frame 0 even if burst chunks arrived first.
              setMotionClips((prev) => {
                const existing = prev[entry.slot];
                if (!existing) return prev;
                const next = [...prev];
                const updated = [...existing];
                updated[0] = dataUrl;
                next[entry.slot] = updated;
                motionClipsRef.current = next;
                return next;
              });
              setActiveShot(entry.nextActiveShot);
              if (!entry.silent) {
                triggerFlash();
                setFeedback({ kind: "info", text: `Shared shot ${entry.slot + 1} captured!` });
              }
            }
          }
        } catch {
          // Ignore malformed payloads.
        }
      });
      room.on(RoomEvent.Disconnected, () => {
        setConnected(false);
        setTiles([]);
        remoteAudioTracksRef.current.clear();
        setRemoteAudioIds([]);
        setMicOn(false);
      });

      await room.connect(data.url, data.token);
      await room.localParticipant.setCameraEnabled(true);
      await room.startAudio().catch(() => {});
      try {
        await room.localParticipant.setMicrophoneEnabled(true, {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        });
        setMicOn(true);
      } catch {
        setMicOn(false);
        notify("info", "Microphone off or blocked — camera is still live.");
      }

      const localPub = room.localParticipant.getTrackPublication(Track.Source.Camera);
      const localTrack = localPub?.track?.mediaStreamTrack ?? null;
      const localIdentity = room.localParticipant.identity;
      if (isHost) hostIdRef.current = localIdentity;
      const localTile: Tile = {
        id: "local",
        identity: localIdentity,
        label: `${displayName.trim() || "You"}${isHost ? " (Host)" : ""}`,
        isLocal: true,
        joinedAt: room.localParticipant.joinedAt?.getTime() ?? Date.now(),
        track: localTrack,
      };

      // Merge remote participants already in the room so guests always see & hear the host.
      const existingRemotes: Tile[] = [];
      room.remoteParticipants.forEach((participant) => {
        participant.videoTrackPublications.forEach((pub) => {
          if (pub.track?.mediaStreamTrack) {
            existingRemotes.push({
              id: participant.identity,
              identity: participant.identity,
              label: participant.name || "Friend",
              isLocal: false,
              joinedAt: participant.joinedAt?.getTime() ?? Number.MAX_SAFE_INTEGER,
              track: pub.track.mediaStreamTrack,
            });
          }
        });
        participant.audioTrackPublications.forEach((pub) => {
          if (pub.track?.mediaStreamTrack) {
            remoteAudioTracksRef.current.set(participant.identity, pub.track.mediaStreamTrack);
          }
        });
      });
      setRemoteAudioIds(Array.from(remoteAudioTracksRef.current.keys()));

      setTiles((prev) => {
        const merged = new Map<string, Tile>();
        merged.set("local", localTile);
        prev.forEach((t) => {
          if (t.id !== "local") merged.set(t.id, t);
        });
        existingRemotes.forEach((t) => merged.set(t.id, t));
        return sortTiles(Array.from(merged.values()), hostIdRef.current, tileOrderRef.current);
      });
      setConnected(true);
      if (isHost) {
        broadcast({ type: "hostId", identity: localIdentity });
        broadcast({ type: "roomMode", mode: latestStateRef.current.roomMode });
      } else {
        broadcast({ type: "syncRequest" });
      }
      setFeedback({
        kind: "info",
        text: isHost
          ? "Booth started! Share the invite link so your partner or friends can join."
          : "You joined the live booth!",
      });
    } catch (err) {
      stopAndDisconnect(roomRef.current);
      roomRef.current = null;
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not connect to live booth.",
      });
    } finally {
      setJoining(false);
    }
  }

  function joinRoom(event: React.FormEvent) {
    event.preventDefault();
    void connectToRoom(displayName);
  }

  // Skip the full-page host lobby when launching directly from the landing modal.
  // Short delay avoids React Strict Mode double-mounting the webcam in dev ("Device in use").
  useEffect(() => {
    if (!autoStart || autoStartedRef.current || connected || connecting) return;
    const timer = window.setTimeout(() => {
      autoStartedRef.current = true;
      void connectToRoom(initialName);
    }, 80);
    return () => window.clearTimeout(timer);
  }, [autoStart, initialName, connected, connecting]);

  function leaveRoom() {
    stopAndDisconnect(roomRef.current);
    roomRef.current = null;
    setConnected(false);
    setHasLeft(true);
    setTiles([]);
    setFeedback(null);
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/booth/${roomCode}`);
      notify("success", "Invite link copied! Send it to your partner or friends.");
    } catch {
      notify("error", "Could not copy link. Copy the address bar without ?host=1.");
    }
  }

  function startCountdownForSlot(slot: number) {
    let remaining = 3;
    setActiveShot(slot);
    latestStateRef.current.activeShot = slot;
    broadcast({ type: "activeShot", slot });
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
      const nextPhotos = captureCombinedShot(slot);
      if (!nextPhotos) return;
      const hasEmpty = nextPhotos.some((p) => p === null);
      if (latestStateRef.current.timerEnabled && hasEmpty) {
        const after = nextPhotos.findIndex((p, i) => i > slot && p === null);
        const first = nextPhotos.findIndex((p) => p === null);
        const nextSlot = after !== -1 ? after : first !== -1 ? first : slot;
        autoNextTimerRef.current = window.setTimeout(() => {
          autoNextTimerRef.current = null;
          startCountdownForSlot(nextSlot);
        }, 650);
      }
    }, 1000);
  }

  function handleShutter() {
    if (countdown !== null || autoNextTimerRef.current !== null) {
      cancelCountdown(true);
      return;
    }
    // If inspecting a captured shot, "Retake" returns to live view without snapping yet.
    if (previewSlot !== null) {
      setActiveShot(previewSlot);
      setPreviewSlot(null);
      return;
    }
    if (!timerEnabled) {
      captureCombinedShot();
      return;
    }
    startCountdownForSlot(latestStateRef.current.activeShot);
  }

  function renderCombinedFrame(
    W: number,
    H: number,
    quality: number
  ): string | null {
    const activeVideos = tiles
      .map((tile) => ({
        tile,
        el: videoElsRef.current.get(tile.id),
      }))
      .filter((item): item is { tile: Tile; el: HTMLVideoElement } =>
        Boolean(item.el && item.el.videoWidth > 0 && item.el.videoHeight > 0)
      );

    if (activeVideos.length === 0) return null;

    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const isSeamless = latestStateRef.current.seamless && activeVideos.length >= 2;
    const bgId = latestStateRef.current.backdropId;
    const bg = BACKDROPS.find((b) => b.id === bgId) ?? BACKDROPS[0];

    if (bg.id !== "none") {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, resolveCanvasColor(bg.canvasA, "#173f31"));
      grad.addColorStop(1, resolveCanvasColor(bg.canvasB, "#f0ca61"));
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = resolveCanvasColor("var(--t-dark)", "#173f31");
    }
    ctx.fillRect(0, 0, W, H);

    const cols = activeVideos.length;
    if (isSeamless) {
      // Overlap touching edges and feather with an alpha gradient so the hard cut melts away.
      const baseCellW = W / cols;
      const overlap = baseCellW * 0.14;
      const temp = document.createElement("canvas");
      const tctx = temp.getContext("2d");

      activeVideos.forEach(({ el }, i) => {
        const leftOverlap = i > 0 ? overlap : 0;
        const rightOverlap = i < cols - 1 ? overlap : 0;
        const x = i * baseCellW - leftOverlap;
        const cellW = baseCellW + leftOverlap + rightOverlap;
        const crop = coverCropRect(el.videoWidth, el.videoHeight, cellW, H);

        if (tctx && (leftOverlap > 0 || rightOverlap > 0)) {
          temp.width = Math.ceil(cellW);
          temp.height = H;
          tctx.clearRect(0, 0, temp.width, temp.height);
          tctx.save();
          tctx.translate(cellW, 0);
          tctx.scale(-1, 1);
          tctx.drawImage(el, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, cellW, H);
          tctx.restore();

          // Soft linear alpha mask on inner touching edges.
          tctx.save();
          tctx.globalCompositeOperation = "destination-in";
          const mask = tctx.createLinearGradient(0, 0, cellW, 0);
          const leftStop = leftOverlap > 0 ? (leftOverlap * 1.4) / cellW : 0;
          const rightStop = rightOverlap > 0 ? 1 - (rightOverlap * 1.4) / cellW : 1;
          mask.addColorStop(0, leftOverlap > 0 ? "rgba(0,0,0,0)" : "rgba(0,0,0,1)");
          if (leftOverlap > 0) mask.addColorStop(Math.min(leftStop, 0.45), "rgba(0,0,0,1)");
          if (rightOverlap > 0) mask.addColorStop(Math.max(rightStop, 0.55), "rgba(0,0,0,1)");
          mask.addColorStop(1, rightOverlap > 0 ? "rgba(0,0,0,0)" : "rgba(0,0,0,1)");
          tctx.fillStyle = mask;
          tctx.fillRect(0, 0, temp.width, H);
          tctx.restore();

          ctx.drawImage(temp, x, 0);
        } else {
          ctx.save();
          ctx.translate(x + cellW, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(el, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, cellW, H);
          ctx.restore();
        }
      });

      // Shared warm vignette across the whole combined frame to unify different room lighting.
      const vig = ctx.createRadialGradient(W / 2, H / 2, W * 0.25, W / 2, H / 2, W * 0.68);
      vig.addColorStop(0, "rgba(255,244,224,0.06)");
      vig.addColorStop(1, "rgba(0,0,0,0.28)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);
    } else {
      const pad = bg.id !== "none" ? Math.round(W * 0.025) : 0;
      const cellW = (W - pad * (cols + 1)) / cols;
      const cellH = H - pad * 2;
      activeVideos.forEach(({ el }, i) => {
        const x = pad + i * (cellW + pad);
        const y = pad;
        const crop = coverCropRect(el.videoWidth, el.videoHeight, cellW, cellH);
        ctx.save();
        if (pad > 0) {
          ctx.beginPath();
          ctx.roundRect(x, y, cellW, cellH, Math.round(W * 0.022));
          ctx.clip();
        }
        ctx.translate(x + cellW, y);
        ctx.scale(-1, 1);
        ctx.drawImage(el, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, cellW, cellH);
        ctx.restore();
      });
    }

    return canvas.toDataURL("image/jpeg", quality);
  }

  function recordMotionBurst(slot: number, heroUrl: string, nextSlot: number) {
    // Capture 2 compact follow-up frames (fits in 1 DataChannel packet each) so every guest gets real motion.
    const frames: string[] = [heroUrl];
    window.setTimeout(() => {
      const f1 = renderCombinedFrame(280, 210, 0.46);
      if (f1) {
        frames.push(f1);
        sendChunkedShot(slot, f1, nextSlot, true, 1);
      }
      window.setTimeout(() => {
        const f2 = renderCombinedFrame(280, 210, 0.46);
        if (f2) {
          frames.push(f2);
          sendChunkedShot(slot, f2, nextSlot, true, 2);
        }
        const nextClips = [...motionClipsRef.current];
        nextClips[slot] = frames;
        motionClipsRef.current = nextClips;
        setMotionClips(nextClips);
      }, 150);
    }, 150);
  }

  function captureCombinedShot(slotOverride?: number): Array<string | null> | null {
    const dataUrl = renderCombinedFrame(800, 600, 0.68);
    if (!dataUrl) {
      setFeedback({ kind: "error", text: "Waiting for camera video before taking a shot." });
      return null;
    }

    const slot = slotOverride ?? latestStateRef.current.activeShot;
    const next = [...latestStateRef.current.photos];
    next[slot] = dataUrl;
    const after = next.findIndex((p, i) => i > slot && p === null);
    const first = next.findIndex((p) => p === null);
    const nextSlot = after !== -1 ? after : first !== -1 ? first : slot;

    latestStateRef.current.photos = next;
    latestStateRef.current.activeShot = nextSlot;
    setPhotos(next);
    setActiveShot(nextSlot);
    triggerFlash();
    setFeedback({ kind: "info", text: `Saved shared shot ${slot + 1}.` });
    sendChunkedShot(slot, dataUrl, nextSlot);
    recordMotionBurst(slot, dataUrl, nextSlot);
    return next;
  }

  async function runExport(action: "jpeg" | "pdf" | "gif" | "print" | "cloud") {
    if (completed < 4 || exporting) return;
    setExporting(true);
    setFeedback(null);
    const currentKey = `${designId}|${activeFilter.css}`;
    const gifKey = `${gifStyle}|${designId}|${activeFilter.css}`;
    const cachedStrip =
      stripPreviewUrl && stripPreviewKeyRef.current === currentKey ? stripPreviewUrl : null;
    try {
      if (action === "jpeg") {
        await saveStripJpeg(photos, activeFilter.css, designId, cachedStrip);
      } else if (action === "pdf") {
        await saveStripPdf(photos, activeFilter.css, designId, cachedStrip);
      } else if (action === "gif") {
        if (gifPreviewUrl && gifPreviewKeyRef.current === gifKey) {
          downloadBlobUrl(gifPreviewUrl, "gif");
        } else {
          await saveStripGif(photos, activeFilter.css, designId, gifStyle, motionClips);
        }
      } else if (action === "cloud") {
        const result = await saveSessionToCloud({
          mode: roomMode === "Group" ? "group" : "duo",
          filterId: activeFilter.id,
          filterCss: activeFilter.css,
          designId,
          photos,
          preRenderedStripDataUrl: cachedStrip,
        });
        if (!result.ok) {
          notify("error", result.error ?? "Sign in first to save your strip to the cloud.");
        } else {
          notify("success", "Saved to your account (My strips · 30 days).");
        }
      } else {
        const res = await printStrip(photos, activeFilter.css, designId, cachedStrip);
        if (!res.ok && res.error) notify("error", res.error);
      }
    } catch {
      notify("error", "Could not export strip. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[var(--t-bg)] text-[var(--t-text)]">
      <div className="theme-stripe pointer-events-none absolute inset-x-0 top-0 h-2" />
      <ThemeMotif className="pointer-events-none absolute -right-12 bottom-8 h-52 w-52 text-[var(--t-primary)]/10" />

      <header className="relative z-40 mx-auto flex w-full max-w-[1160px] flex-wrap items-center justify-between gap-2.5 px-5 pb-5 pt-7 sm:px-9">
        <Link href="/" className="flex shrink-0 items-center">
          <Cl1ckLogo className="h-9 sm:h-11" />
        </Link>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <span className="hidden max-w-[130px] truncate rounded-full border border-[var(--t-card-border)] bg-[var(--t-card)] px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--t-muted)] sm:inline-block sm:max-w-none">
            Code: {roomCode}
          </span>
          <button
            type="button"
            onClick={copyLink}
            className="shrink-0 whitespace-nowrap rounded-full border border-[var(--t-secondary)] bg-[var(--t-secondary)] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[var(--t-secondary)] sm:px-3.5"
          >
            Copy link
          </button>
          <AuthBar />
        </div>
      </header>

      <section className="relative z-10 mx-auto w-full max-w-[920px] px-5 pb-14 sm:px-9">
        <div className="overflow-hidden rounded-[28px] bg-[var(--t-dark)] p-4 shadow-[0_30px_80px_rgba(0,0,0,.22)] sm:p-6">
          {!connected ? (
            autoStart ? (
              <div className="mx-auto flex max-w-md flex-col items-center justify-center py-20 text-center text-white">
                <span className="inline-block rounded-full bg-[var(--t-gold)]/20 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[var(--t-gold)]">
                  {roomMode} booth ·{" "}
                  {hasLeft
                    ? "Session ended"
                    : feedback?.kind === "error"
                      ? "Could not start"
                      : "Starting"}
                </span>
                <h1 className="font-display mt-3 text-3xl font-bold">
                  {hasLeft
                    ? "You left the live booth"
                    : feedback?.kind === "error"
                      ? "Camera couldn't connect"
                      : "Opening your live booth…"}
                </h1>
                <p className="mt-2 text-xs text-white/75">
                  {hasLeft
                    ? "Rejoin this room anytime or head back home."
                    : feedback?.kind === "error"
                      ? feedback.text
                      : "Connecting cameras and preparing your shared frame."}
                </p>
                {hasLeft || feedback?.kind === "error" ? (
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => void connectToRoom(displayName || initialName)}
                      className="rounded-full bg-[var(--t-primary)] px-6 py-2.5 text-xs font-extrabold text-white transition hover:bg-[var(--t-primary)]"
                    >
                      {hasLeft ? "Rejoin booth" : "Try again"}
                    </button>
                    <Link
                      href="/"
                      className="rounded-full border border-white/25 px-5 py-2.5 text-xs font-bold text-white/85 transition hover:bg-white/10"
                    >
                      Back to home
                    </Link>
                  </div>
                ) : (
                  <div className="mt-6 h-2 w-32 overflow-hidden rounded-full bg-white/15">
                    <div className="h-full w-1/2 animate-pulse rounded-full bg-[var(--t-gold)]" />
                  </div>
                )}
              </div>
            ) : (
            <form onSubmit={joinRoom} className="mx-auto max-w-md py-8 text-center text-white">
              <span className="inline-block rounded-full bg-[var(--t-gold)]/20 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[var(--t-gold)]">
                {isHost ? `You're the host · ${roomMode}` : "Invited guest"}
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
                <div className="mt-5 flex items-center gap-2 rounded-xl border border-white/15 bg-[var(--t-dark-soft)] p-2 text-left">
                  <span className="min-w-0 flex-1 truncate px-2 text-[11px] font-medium text-white/80">
                    {inviteUrl}
                  </span>
                  <button
                    type="button"
                    onClick={copyLink}
                    className="shrink-0 rounded-lg bg-[var(--t-gold)] px-3 py-1.5 text-[11px] font-extrabold text-[var(--t-dark)] transition hover:bg-[var(--t-gold)]"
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
                className="mt-4 w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-white/45 outline-none focus:border-[var(--t-gold)]"
              />
              <button
                type="submit"
                disabled={connecting}
                className="mt-3 w-full rounded-xl bg-[var(--t-primary)] py-3 text-sm font-extrabold text-white transition hover:bg-[var(--t-primary)] disabled:opacity-50"
              >
                {connecting ? "Connecting..." : isHost ? "Start booth" : "Join booth"}
              </button>
              <div className="mt-3 min-h-[36px]">
                {feedback && (
                  <p
                    role={feedback.kind === "error" ? "alert" : "status"}
                    className={`rounded-xl px-3 py-2 text-xs ${
                      feedback.kind === "error"
                        ? "bg-[#7d2529]/75 text-white"
                        : "bg-[var(--t-dark-soft)] text-[var(--t-gold)]"
                    }`}
                  >
                    {feedback.text}
                  </p>
                )}
              </div>
            </form>
            )
          ) : phase === "capture" ? (
            <>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1 text-white/75 sm:mb-4">
                <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em]">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-[#e6484f]" />
                  {tiles.length} in frame · {tiles.length >= 3 ? "Group" : roomMode}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold">
                  <button
                    type="button"
                    disabled={micBusy}
                    aria-pressed={micOn}
                    onClick={() => void toggleMic()}
                    className={`rounded-full border px-2.5 py-0.5 transition disabled:opacity-50 ${
                      micOn
                        ? "border-[var(--t-gold)] bg-[var(--t-gold)] text-[var(--t-dark)]"
                        : "border-white/25 text-white/80 hover:border-white/50 hover:text-white"
                    }`}
                  >
                    {micOn ? "Mic on" : "Mic off"}
                  </button>
                  <button
                    type="button"
                    aria-pressed={speakerOn}
                    onClick={() => void toggleSpeaker()}
                    className={`rounded-full border px-2.5 py-0.5 transition ${
                      speakerOn
                        ? "border-white/25 text-white/80 hover:border-white/50 hover:text-white"
                        : "border-[var(--t-primary)] bg-[var(--t-primary)]/80 text-white"
                    }`}
                  >
                    {speakerOn ? "Sound on" : "Muted"}
                  </button>
                  <button
                    type="button"
                    onClick={leaveRoom}
                    className="rounded-full border border-white/25 px-2.5 py-0.5 text-white/80 transition hover:border-white/50 hover:text-white"
                  >
                    Leave room
                  </button>
                  <span className="hidden sm:inline">Shot {activeShot + 1} of 4</span>
                </div>
              </div>

              <div className="grid gap-3 sm:gap-4 md:grid-cols-[minmax(0,1fr)_124px]">
                <div
                  className="relative aspect-[4/3] overflow-hidden rounded-[18px] bg-[var(--t-dark-soft)]"
                  style={
                    activeBackdrop.id !== "none" ? { background: activeBackdrop.css } : undefined
                  }
                >
                  <div
                    className={`relative h-full w-full ${
                      seamless && tiles.length >= 2
                        ? "flex"
                        : `grid ${activeBackdrop.id !== "none" ? "gap-3 p-3" : ""}`
                    }`}
                    style={
                      seamless && tiles.length >= 2
                        ? undefined
                        : { gridTemplateColumns: `repeat(${Math.max(tiles.length, 1)}, minmax(0, 1fr))` }
                    }
                  >
                    {tiles.map((tile, i) => {
                      const isSeamless = seamless && tiles.length >= 2;
                      const canReorder = isHost && tiles.length >= 2;
                      const isDragging = dragSourceId === tile.identity;
                      const isDropTarget = dragTargetId === tile.identity;
                      const maskLeft = isSeamless && i > 0;
                      const maskRight = isSeamless && i < tiles.length - 1;
                      const maskGrad =
                        maskLeft && maskRight
                          ? "linear-gradient(to right, transparent 0%, black 18%, black 82%, transparent 100%)"
                          : maskLeft
                            ? "linear-gradient(to right, transparent 0%, black 22%, black 100%)"
                            : maskRight
                              ? "linear-gradient(to right, black 0%, black 78%, transparent 100%)"
                              : undefined;
                      return (
                        <div
                          key={tile.id}
                          data-tile-identity={tile.identity}
                          onPointerDown={
                            canReorder ? (e) => handleTilePointerDown(e, tile.identity) : undefined
                          }
                          onPointerMove={canReorder ? handleTilePointerMove : undefined}
                          onPointerUp={canReorder ? handleTilePointerUp : undefined}
                          onPointerCancel={canReorder ? clearDragState : undefined}
                          className={`relative h-full overflow-hidden transition-shadow ${
                            canReorder ? "cursor-grab touch-none select-none active:cursor-grabbing" : ""
                          } ${
                            isSeamless
                              ? "flex-1"
                              : `w-full ${activeBackdrop.id !== "none" ? "rounded-2xl ring-2 ring-white/45 shadow-lg" : ""}`
                          } ${
                            isDragging
                              ? "z-20 ring-4 ring-[var(--t-gold)]"
                              : isDropTarget
                                ? "z-10 ring-4 ring-white/85"
                                : ""
                          }`}
                          style={
                            isSeamless
                              ? {
                                  marginLeft: maskLeft ? "-7%" : undefined,
                                  marginRight: maskRight ? "-7%" : undefined,
                                  WebkitMaskImage: maskGrad,
                                  maskImage: maskGrad,
                                }
                              : undefined
                          }
                        >
                          <video
                            autoPlay
                            muted={tile.isLocal}
                            playsInline
                            ref={(el) => {
                              if (el) videoElsRef.current.set(tile.id, el);
                              else videoElsRef.current.delete(tile.id);
                            }}
                            className="pointer-events-none h-full w-full object-cover"
                            style={{ filter: activeFilter.css, transform: "scaleX(-1)" }}
                          />
                          {canReorder && (
                            <span
                              title="Drag to reorder cameras"
                              className={`pointer-events-none absolute top-2.5 rounded-full bg-[var(--t-dark-soft)]/75 px-2 py-0.5 text-[10px] font-bold tracking-widest text-white/90 ${
                                isSeamless && maskLeft ? "right-2.5" : "left-2.5"
                              }`}
                            >
                              ⋮⋮
                            </span>
                          )}
                          <span
                            className={`pointer-events-none absolute bottom-2.5 rounded-full bg-[var(--t-dark-soft)]/75 px-2.5 py-0.5 text-[10px] font-semibold text-white ${
                              isSeamless && maskLeft ? "right-2.5" : "left-2.5"
                            }`}
                          >
                            {tile.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  {seamless && tiles.length >= 2 && (
                    <div
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          "radial-gradient(circle at 50% 50%, rgba(255,244,224,0.06) 35%, rgba(0,0,0,0.32) 100%)",
                      }}
                    />
                  )}
                  {previewSlot !== null && photos[previewSlot] && (
                    <div className="absolute inset-0 z-10 bg-[var(--t-dark-soft)]">
                      <img
                        src={photos[previewSlot]!}
                        alt={`Preview shot ${previewSlot + 1}`}
                        className="h-full w-full object-cover"
                        style={{ filter: activeFilter.css }}
                      />
                      <button
                        type="button"
                        onClick={() => setPreviewSlot(null)}
                        className="absolute right-3 top-3 rounded-full bg-[var(--t-dark-soft)]/85 px-3 py-1.5 text-[11px] font-bold text-white backdrop-blur transition hover:bg-[var(--t-dark)]"
                      >
                        Back to live
                      </button>
                      <span className="absolute bottom-3 left-3 rounded-full bg-[var(--t-dark-soft)]/80 px-3 py-1 text-[10px] font-semibold text-[var(--t-gold)]">
                        Shot {previewSlot + 1} preview
                      </span>
                    </div>
                  )}
                  {countdown !== null && (
                    <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center bg-[var(--t-dark-soft)]/45 backdrop-blur-[2px]">
                      <span className="font-display text-8xl font-bold text-[var(--t-gold)] drop-shadow-lg">
                        {countdown}
                      </span>
                    </div>
                  )}
                  {isFlashing && <div className="absolute inset-0 z-30 bg-white" />}
                  <div className="pointer-events-none absolute inset-3 rounded-xl border border-white/25" />
                </div>

                <div className="grid grid-cols-4 gap-2 md:grid-cols-1 md:grid-rows-4">
                  {photos.map((photo, index) => (
                    <div key={index} className="group relative aspect-[4/3]">
                      <button
                        type="button"
                        aria-label={photo ? `Preview shot ${index + 1}` : `Select shot ${index + 1}`}
                        onClick={() => selectShot(index)}
                        className={`h-full w-full overflow-hidden rounded-xl border-2 transition ${
                          previewSlot === index
                            ? "border-[var(--t-gold)] ring-2 ring-[var(--t-gold)]/40"
                            : index === activeShot
                              ? "border-[var(--t-gold)] shadow-[0_0_0_2px_rgba(240,202,97,.2)]"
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
                          <span className="grid h-full w-full place-items-center bg-[var(--t-dark-soft)] text-xs font-bold text-white/55">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                        )}
                      </button>
                      {photo && !controlsLocked && (
                        <button
                          type="button"
                          aria-label={`Clear shot ${index + 1}`}
                          onClick={() => clearShot(index)}
                          className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-[var(--t-dark-soft)]/85 text-[11px] font-bold text-white opacity-90 transition hover:bg-[var(--t-primary)] sm:opacity-0 sm:group-hover:opacity-100"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  ))}
                </div>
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
                      disabled={controlsLocked}
                      aria-pressed={i === filterIndex}
                      onClick={() => selectFilter(i)}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition disabled:opacity-45 sm:px-3 ${
                        i === filterIndex
                          ? "border-[var(--t-gold)] bg-[var(--t-gold)] text-[var(--t-dark)]"
                          : "border-white/20 text-white/65 hover:text-white"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5 sm:border-l sm:border-white/15 sm:pl-2.5">
                    <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/50">
                      Timer
                    </span>
                    <button
                      type="button"
                      disabled={controlsLocked}
                      aria-pressed={timerEnabled}
                      onClick={toggleTimer}
                      className={`rounded-full border px-3 py-1 text-[11px] font-bold transition disabled:opacity-45 ${
                        timerEnabled
                          ? "border-[var(--t-gold)] bg-[var(--t-gold)] text-[var(--t-dark)]"
                          : "border-white/20 text-white/65 hover:text-white"
                      }`}
                    >
                      3s auto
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
                          ? "border-[var(--t-gold)] bg-[var(--t-gold)] text-[var(--t-dark)]"
                          : "border-white/20 text-white/65 hover:text-white"
                      }`}
                    >
                      {bg.label}
                    </button>
                  ))}
                  <span className="mx-0.5 hidden h-4 w-px bg-white/15 sm:inline-block" />
                  <button
                    type="button"
                    disabled={controlsLocked}
                    aria-pressed={seamless}
                    onClick={toggleSeamless}
                    className={`rounded-full border px-3 py-1 text-[11px] font-bold transition disabled:opacity-45 ${
                      seamless
                        ? "border-[var(--t-gold)] bg-[var(--t-gold)] text-[var(--t-dark)]"
                        : "border-white/20 text-white/65 hover:text-white"
                    }`}
                  >
                    Seamless
                  </button>
                </div>
                {isHost ? (
                  <button
                    type="button"
                    aria-pressed={hostLock}
                    onClick={toggleHostLock}
                    className={`rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                      hostLock
                        ? "border-[var(--t-primary)] bg-[var(--t-primary)] text-white"
                        : "border-white/20 text-white/65 hover:text-white"
                    }`}
                  >
                    {hostLock ? "Host locked" : "Host lock"}
                  </button>
                ) : (
                  controlsLocked && (
                    <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-[var(--t-gold)]">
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
                      : "bg-[var(--t-dark-soft)] text-[var(--t-gold)]"
                  }`}
                >
                  {feedback.text}
                </p>
              )}

              <button
                type="button"
                disabled={controlsLocked}
                onClick={handleShutter}
                className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--t-primary)] text-sm font-extrabold text-white transition hover:bg-[var(--t-primary)] disabled:opacity-55"
              >
                <CameraIcon className="h-5 w-5" />
                {countdown !== null
                  ? `Shot ${activeShot + 1} in ${countdown}… (tap to stop)`
                  : controlsLocked
                    ? "Waiting for host shutter..."
                    : previewSlot !== null
                      ? `Retake shot ${previewSlot + 1}`
                      : timerEnabled
                        ? `Start 3s auto (${activeShot + 1}/4)`
                        : `Take shared shot (${activeShot + 1}/4)`}
              </button>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 px-1">
                <span className="text-[10px] font-semibold text-white/45">
                  {completed}/4 memories captured
                </span>
                <div className="flex gap-1.5">
                  {photos.map((photo, index) => (
                    <span
                      key={index}
                      className={`h-1.5 rounded-full transition-all ${
                        photo
                          ? "w-5 bg-[var(--t-gold)]"
                          : index === activeShot
                            ? "w-5 bg-white/55"
                            : "w-1.5 bg-white/20"
                      }`}
                    />
                  ))}
                </div>
              </div>

              {completed === 4 && (
                <button
                  type="button"
                  disabled={controlsLocked}
                  onClick={() => changePhase("preview")}
                  className="anim-stagger-rise mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--t-gold)] px-4 text-sm font-extrabold text-[var(--t-dark)] shadow-[0_10px_24px_rgba(240,202,97,.25)] transition hover:bg-[var(--t-gold)] disabled:opacity-55"
                >
                  {controlsLocked ? "Waiting for host to open preview..." : "Preview strip & export →"}
                </button>
              )}
            </>
          ) : (
            <div className="anim-stagger-rise">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 px-1 text-white/80">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={controlsLocked}
                    onClick={() => changePhase("capture")}
                    className="shrink-0 whitespace-nowrap rounded-full border border-white/25 px-3 py-1 text-xs font-bold transition hover:border-white/50 hover:text-white disabled:opacity-45"
                  >
                    ← Back to shots
                  </button>
                  <button
                    type="button"
                    disabled={micBusy}
                    aria-pressed={micOn}
                    onClick={() => void toggleMic()}
                    className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold transition disabled:opacity-50 ${
                      micOn
                        ? "border-[var(--t-gold)] bg-[var(--t-gold)] text-[var(--t-dark)]"
                        : "border-white/25 text-white/80 hover:border-white/50 hover:text-white"
                    }`}
                  >
                    {micOn ? "Mic on" : "Mic off"}
                  </button>
                  <button
                    type="button"
                    aria-pressed={speakerOn}
                    onClick={() => void toggleSpeaker()}
                    className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                      speakerOn
                        ? "border-white/25 text-white/80 hover:border-white/50 hover:text-white"
                        : "border-[var(--t-primary)] bg-[var(--t-primary)]/80 text-white"
                    }`}
                  >
                    {speakerOn ? "Sound on" : "Muted"}
                  </button>
                </div>
                <div className="flex rounded-full border border-white/20 bg-black/25 p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    disabled={controlsLocked}
                    aria-pressed={previewTab === "strip"}
                    onClick={() => selectPreviewTab("strip")}
                    className={`rounded-full px-3 py-1 transition disabled:opacity-45 ${
                      previewTab === "strip"
                        ? "bg-[var(--t-gold)] text-[var(--t-dark)]"
                        : "text-white/70 hover:text-white"
                    }`}
                  >
                    Static strip
                  </button>
                  <button
                    type="button"
                    disabled={controlsLocked}
                    aria-pressed={previewTab === "gif"}
                    onClick={() => selectPreviewTab("gif")}
                    className={`rounded-full px-3 py-1 transition disabled:opacity-45 ${
                      previewTab === "gif"
                        ? "bg-[var(--t-gold)] text-[var(--t-dark)]"
                        : "text-white/70 hover:text-white"
                    }`}
                  >
                    Boomerang
                  </button>
                </div>
              </div>

                  <div className="grid gap-4 md:grid-cols-[1.45fr_1fr]">
                    <div
                      className="flex h-[380px] items-center justify-center overflow-hidden rounded-[18px] p-5 sm:h-[420px]"
                      style={{
                        background:
                          "radial-gradient(circle at 50% 42%, rgba(240,202,97,0.14), transparent 60%), var(--t-dark-soft)",
                      }}
                    >
                      {previewTab === "gif" ? (
                        gifRendering || !gifPreviewUrl ? (
                          <span className="text-xs text-white/60">Rendering boomerang GIF…</span>
                        ) : (
                          <button
                            type="button"
                            aria-label="View full boomerang GIF"
                            onClick={() => setStripZoomOpen(true)}
                            className="group relative flex max-h-full max-w-full cursor-zoom-in items-center justify-center"
                          >
                            <img
                              src={gifPreviewUrl}
                              alt="Animated boomerang GIF preview"
                              className="max-h-[340px] max-w-full rounded-lg object-contain shadow-[0_18px_40px_rgba(0,0,0,.38)] sm:max-h-[380px]"
                            />
                            <span className="pointer-events-none absolute bottom-2 right-2 rounded-full bg-black/70 px-2.5 py-1 text-[10px] font-bold text-white opacity-0 transition group-hover:opacity-100">
                              Click to enlarge
                            </span>
                          </button>
                        )
                      ) : stripPreviewUrl ? (
                        <button
                          type="button"
                          aria-label="View full photo strip"
                          onClick={() => setStripZoomOpen(true)}
                          className="group relative flex max-h-full max-w-full cursor-zoom-in items-center justify-center"
                        >
                          <img
                            src={stripPreviewUrl}
                            alt="Composed photo strip preview"
                            className="max-h-[340px] max-w-full rounded-lg object-contain shadow-[0_18px_40px_rgba(0,0,0,.38)] sm:max-h-[380px]"
                          />
                          <span className="pointer-events-none absolute bottom-2 right-2 rounded-full bg-black/70 px-2.5 py-1 text-[10px] font-bold text-white opacity-0 transition group-hover:opacity-100">
                            Click to enlarge
                          </span>
                        </button>
                      ) : (
                        <span className="text-xs text-white/60">Rendering strip preview…</span>
                      )}
                    </div>

                    <div className="flex flex-col justify-between gap-4 rounded-[18px] bg-[var(--t-dark-soft)] p-4">
                      <div className="space-y-4">
                        {previewTab === "gif" && (
                          <div>
                            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-white/55">
                              Boomerang style
                            </p>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                disabled={controlsLocked}
                                aria-pressed={gifStyle === "strip"}
                                onClick={() => selectGifStyle("strip")}
                                className={`flex-1 rounded-full border px-3 py-1 text-[11px] font-bold transition disabled:opacity-45 ${
                                  gifStyle === "strip"
                                    ? "border-[var(--t-gold)] bg-[var(--t-gold)] text-[var(--t-dark)]"
                                    : "border-white/20 text-white/70 hover:border-white/40 hover:text-white"
                                }`}
                              >
                                Strip GIF
                              </button>
                              <button
                                type="button"
                                disabled={controlsLocked}
                                aria-pressed={gifStyle === "plain"}
                                onClick={() => selectGifStyle("plain")}
                                className={`flex-1 rounded-full border px-3 py-1 text-[11px] font-bold transition disabled:opacity-45 ${
                                  gifStyle === "plain"
                                    ? "border-[var(--t-gold)] bg-[var(--t-gold)] text-[var(--t-dark)]"
                                    : "border-white/20 text-white/70 hover:border-white/40 hover:text-white"
                                }`}
                              >
                                Plain 2×2
                              </button>
                            </div>
                          </div>
                        )}

                        {(previewTab === "strip" || gifStyle === "strip") && (
                          <div>
                            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-white/55">
                              Strip design
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {STRIP_DESIGNS.map((design) => {
                                const selected = design.id === designId;
                                return (
                                  <button
                                    key={design.id}
                                    type="button"
                                    disabled={controlsLocked}
                                    aria-pressed={selected}
                                    onClick={() => selectDesign(design.id)}
                                    className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold transition disabled:opacity-45 ${
                                      selected
                                        ? "border-[var(--t-gold)] bg-[var(--t-gold)] text-[var(--t-dark)]"
                                        : "border-white/20 text-white/70 hover:border-white/40 hover:text-white"
                                    }`}
                                  >
                                    <span
                                      className={`h-2.5 w-2.5 rounded-full border ${
                                        selected ? "border-[var(--t-dark)]/40" : "border-white/50"
                                      }`}
                                      style={{ backgroundColor: design.background }}
                                    />
                                    {design.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        <div>
                          <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-white/55">
                            Filter
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {FILTERS.map((f, i) => (
                              <button
                                key={f.id}
                                type="button"
                                disabled={controlsLocked}
                                aria-pressed={i === filterIndex}
                                onClick={() => selectFilter(i)}
                                className={`rounded-full border px-3 py-1 text-[11px] font-bold transition disabled:opacity-45 ${
                                  i === filterIndex
                                    ? "border-[var(--t-gold)] bg-[var(--t-gold)] text-[var(--t-dark)]"
                                    : "border-white/20 text-white/70 hover:border-white/40 hover:text-white"
                                }`}
                              >
                                {f.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div>
                        <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-white/55">
                          Export
                        </p>
                        {previewTab === "gif" ? (
                          <button
                            type="button"
                            disabled={exporting || gifRendering}
                            onClick={() => runExport("gif")}
                            className="min-h-11 w-full rounded-xl bg-[var(--t-primary)] px-3 text-xs font-extrabold text-white transition hover:bg-[var(--t-primary)] disabled:opacity-50"
                          >
                            {exporting || gifRendering ? "Creating GIF..." : "Save Boomerang GIF"}
                          </button>
                        ) : (
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              disabled={exporting}
                              onClick={() => runExport("jpeg")}
                              className="min-h-11 rounded-xl bg-[var(--t-secondary)] px-3 text-xs font-extrabold text-white transition hover:bg-[var(--t-secondary)] disabled:opacity-50"
                            >
                              {exporting ? "Working..." : "Save JPEG"}
                            </button>
                            <button
                              type="button"
                              disabled={exporting}
                              onClick={() => runExport("pdf")}
                              className="min-h-11 rounded-xl bg-[var(--t-primary)] px-3 text-xs font-extrabold text-white transition hover:bg-[var(--t-primary)] disabled:opacity-50"
                            >
                              {exporting ? "Working..." : "Save PDF"}
                            </button>
                            <button
                              type="button"
                              disabled={exporting}
                              onClick={() => runExport("print")}
                              className="min-h-11 rounded-xl border border-white/25 px-3 text-xs font-extrabold text-white transition hover:bg-white/15 disabled:opacity-50"
                            >
                              Print
                            </button>
                            <button
                              type="button"
                              disabled={exporting}
                              onClick={() => runExport("cloud")}
                              className="min-h-11 rounded-xl border border-[var(--t-gold)]/60 bg-[var(--t-gold)]/15 px-3 text-xs font-extrabold text-[var(--t-gold)] transition hover:bg-[var(--t-gold)]/25 disabled:opacity-50"
                            >
                              {exporting ? "Working..." : "Save to cloud"}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
            </div>
          )}
        </div>
      </section>

      {stripZoomOpen && (previewTab === "gif" ? gifPreviewUrl : stripPreviewUrl) && (
        <StripLightbox
          src={(previewTab === "gif" ? gifPreviewUrl : stripPreviewUrl) as string}
          alt={previewTab === "gif" ? "Animated boomerang GIF" : "Composed photo strip"}
          caption={
            previewTab === "gif"
              ? `${roomMode} · boomerang · ${gifStyle} · ${activeFilter.label}`
              : `${roomMode} · ${designId} · ${activeFilter.label}`
          }
          onClose={() => setStripZoomOpen(false)}
        />
      )}

      {/* Hidden remote voice audio elements kept mounted across capture & preview phases */}
      <div className="hidden" aria-hidden="true">
        {remoteAudioIds.map((id) => (
          <audio
            key={id}
            autoPlay
            playsInline
            muted={!speakerOn}
            ref={(el) => {
              if (el) audioElsRef.current.set(id, el);
              else audioElsRef.current.delete(id);
            }}
          />
        ))}
      </div>
    </main>
  );
}
