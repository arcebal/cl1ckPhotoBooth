import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function authorizeAdmin() {
  const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();

  if (!supabaseUrl || !serviceRoleKey) {
    return { error: NextResponse.json({ error: "Not found" }, { status: 404 }) };
  }

  const userClient = await supabaseServer();
  if (!userClient) {
    return { error: NextResponse.json({ error: "Not found" }, { status: 404 }) };
  }

  const { data: userData } = await userClient.auth.getUser();
  const user = userData.user;
  if (!user || !user.email_confirmed_at) {
    return { error: NextResponse.json({ error: "Not found" }, { status: 404 }) };
  }

  const signedInEmail = user.email?.trim().toLowerCase();
  const { data: profile } = await userClient
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  const isRoleAdmin = profile?.role === "admin";
  const isEnvOwner = Boolean(adminEmail && signedInEmail === adminEmail);

  // Return 404 (not 401/403) and require verified email + admin role or owner email.
  if (!isRoleAdmin && !isEnvOwner) {
    return { error: NextResponse.json({ error: "Not found" }, { status: 404 }) };
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return { admin };
}

export async function GET(request: Request) {
  const auth = await authorizeAdmin();
  if ("error" in auth) return auth.error;
  const { admin } = auth;

  const url = new URL(request.url);
  const rawPage = Number.parseInt(url.searchParams.get("page") ?? "1", 10);
  const rawLimit = Number.parseInt(url.searchParams.get("limit") ?? "30", 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : 30;
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  const { data: sessions, count, error } = await admin
    .from("sessions")
    .select(
      "id, owner_id, mode, filter_id, design_id, created_at, expires_at, strips(id, design_id, storage_path)",
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .range(from, to);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const rows = sessions ?? [];
  const pathsToSign: string[] = [];
  for (const row of rows) {
    const strips = Array.isArray(row.strips) ? row.strips : [];
    const path = strips[0]?.storage_path as string | undefined;
    if (path) pathsToSign.push(path);
  }

  // Batch all signed URLs in a single Storage request instead of one round-trip per strip.
  const signedMap = new Map<string, string>();
  if (pathsToSign.length > 0) {
    const { data: signedList } = await admin.storage
      .from("cl1ck-media")
      .createSignedUrls(pathsToSign, 3600);
    for (const entry of signedList ?? []) {
      if (entry.path && entry.signedUrl) {
        signedMap.set(entry.path, entry.signedUrl);
      }
    }
  }

  const items = rows.map((row) => {
    const strips = Array.isArray(row.strips) ? row.strips : [];
    const strip = strips[0];
    const storagePath = strip?.storage_path as string | undefined;
    return {
      sessionId: row.id as string,
      ownerId: row.owner_id as string,
      mode: row.mode as string,
      filterId: row.filter_id as string,
      designId: (strip?.design_id as string) ?? (row.design_id as string) ?? "classic",
      createdAt: row.created_at as string,
      expiresAt: row.expires_at as string,
      signedUrl: storagePath ? (signedMap.get(storagePath) ?? null) : null,
    };
  });

  const total = count ?? items.length;
  return NextResponse.json({
    sessions: items,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
}

export async function DELETE(request: Request) {
  const secFetchSite = request.headers.get("sec-fetch-site");
  const origin = request.headers.get("origin");
  if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }
  if (origin) {
    const reqOrigin = new URL(request.url).origin;
    if (origin !== reqOrigin) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }
  }

  const auth = await authorizeAdmin();
  if ("error" in auth) return auth.error;
  const { admin } = auth;

  let body: { sessionIds?: unknown };
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }
    body = parsed as { sessionIds?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const ids = Array.isArray(body.sessionIds)
    ? body.sessionIds.filter((id): id is string => typeof id === "string" && UUID_PATTERN.test(id))
    : [];

  if (ids.length === 0) {
    return NextResponse.json({ error: "Provide at least one valid session ID." }, { status: 400 });
  }

  const { data: rows, error: fetchError } = await admin
    .from("sessions")
    .select("id, owner_id")
    .in("id", ids);

  if (fetchError) {
    return NextResponse.json({ error: fetchError.message }, { status: 500 });
  }

  const targetRows = rows ?? [];
  const listed = await Promise.all(
    targetRows.map(async (row) => {
      const folder = `${row.owner_id}/${row.id}`;
      const { data: files, error: listError } = await admin.storage.from("cl1ck-media").list(folder);
      if (listError) throw new Error(`Storage list failed: ${listError.message}`);
      return (files ?? []).map((file) => `${folder}/${file.name}`);
    })
  ).catch((err: unknown) => {
    return err instanceof Error ? err : new Error("Storage list failed.");
  });

  if (listed instanceof Error) {
    return NextResponse.json(
      { error: listed.message, deletedSessions: 0, deletedFiles: 0 },
      { status: 500 }
    );
  }

  const allPaths = listed.flat();
  if (allPaths.length > 0) {
    const { error: removeError } = await admin.storage.from("cl1ck-media").remove(allPaths);
    if (removeError) {
      return NextResponse.json(
        { error: `Storage delete failed: ${removeError.message}`, deletedSessions: 0, deletedFiles: 0 },
        { status: 500 }
      );
    }
  }

  const targetIds = targetRows.map((row) => row.id as string);
  if (targetIds.length > 0) {
    const { error: delError } = await admin.from("sessions").delete().in("id", targetIds);
    if (delError) {
      return NextResponse.json(
        { error: `Database delete failed: ${delError.message}`, deletedSessions: 0, deletedFiles: allPaths.length },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({
    ok: true,
    deletedSessions: targetIds.length,
    deletedFiles: allPaths.length,
  });
}
