import { NextResponse } from "next/server";
import { AccessToken } from "livekit-server-sdk";

const ROOM_CODE_PATTERN = /^[a-z0-9]{4,16}$/i;

export async function POST(request: Request) {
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
    body = (await request.json()) as { roomCode?: unknown; displayName?: unknown };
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
