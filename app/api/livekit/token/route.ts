import { NextResponse } from "next/server";
import { AccessToken } from "livekit-server-sdk";

const ROOM_CODE_PATTERN = /^[a-z0-9]{4,16}$/i;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 20;

// shortcut: in-memory per-instance rate limit; upgrade to Upstash Redis for strict multi-region limits.
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  // Prune expired buckets opportunistically to keep memory bounded.
  if (rateBuckets.size > 500) {
    for (const [key, bucket] of rateBuckets) {
      if (bucket.resetAt <= now) rateBuckets.delete(key);
    }
  }

  const current = rateBuckets.get(ip);
  if (!current || current.resetAt <= now) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (current.count >= RATE_LIMIT_MAX) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }
  current.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export async function POST(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for") ?? "";
  const clientIp = forwarded.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
  const limit = checkRateLimit(clientIp);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many live room requests. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
    );
  }
  const url = (process.env.NEXT_PUBLIC_LIVEKIT_URL || process.env.LIVEKIT_URL || "").trim();
  const apiKey = (process.env.LIVEKIT_API_KEY || "").trim();
  const apiSecret = (process.env.LIVEKIT_API_SECRET || "").trim();

  if (!url || !apiKey || !apiSecret) {
    return NextResponse.json(
      { error: "LiveKit is not configured yet. Add LiveKit keys to .env.local." },
      { status: 503 }
    );
  }

  if (apiSecret.includes("•") || /[^\x20-\x7E]/.test(apiSecret)) {
    return NextResponse.json(
      {
        error:
          "LIVEKIT_API_SECRET contains masked dots instead of the real secret. Generate a new key in LiveKit Cloud and copy the secret value.",
      },
      { status: 500 }
    );
  }

  let body: { roomCode?: unknown; displayName?: unknown };
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }
    body = parsed as { roomCode?: unknown; displayName?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const rawCode = typeof body.roomCode === "string" ? body.roomCode.trim() : "";
  if (!ROOM_CODE_PATTERN.test(rawCode)) {
    return NextResponse.json({ error: "Invalid room code." }, { status: 400 });
  }

  const rawName = typeof body.displayName === "string" ? body.displayName.trim() : "";
  const name = rawName.slice(0, 32) || "Guest";
  const room = rawCode.toLowerCase();
  const identity = `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${crypto.randomUUID().slice(0, 6)}`;

  const token = new AccessToken(apiKey, apiSecret, {
    identity,
    name,
    ttl: "2h",
  });

  token.addGrant({
    roomJoin: true,
    room,
    canPublish: true,
    canSubscribe: true,
  });

  const jwt = await token.toJwt();
  return NextResponse.json({ token: jwt, url, room });
}
