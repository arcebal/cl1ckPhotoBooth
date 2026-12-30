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

export async function GET() {
  const auth = await authorizeAdmin();
  if ("error" in auth) return auth.error;
  const { admin } = auth;

  const { data: sessions, error } = await admin
    .from("sessions")
    .select("id, owner_id, mode, filter_id, design_id, created_at, expires_at, strips(id, design_id, storage_path)")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const items = [];
  for (const row of sessions ?? []) {
    const strips = Array.isArray(row.strips) ? row.strips : [];
    const strip = strips[0];
    let signedUrl: string | null = null;
    if (strip?.storage_path) {
      const { data: signed } = await admin.storage
        .from("cl1ck-media")
        .createSignedUrl(strip.storage_path, 3600);
      signedUrl = signed?.signedUrl ?? null;
    }
    items.push({
      sessionId: row.id as string,
      ownerId: row.owner_id as string,
      mode: row.mode as string,
      filterId: row.filter_id as string,
      designId: (strip?.design_id as string) ?? (row.design_id as string) ?? "classic",
      createdAt: row.created_at as string,
      expiresAt: row.expires_at as string,
      signedUrl,
    });
  }

  return NextResponse.json({ sessions: items });
}

export async function DELETE(request: Request) {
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

  let deletedFiles = 0;
  let deletedSessions = 0;

  for (const row of rows ?? []) {
    const folder = `${row.owner_id}/${row.id}`;
    const { data: files, error: listError } = await admin.storage.from("cl1ck-media").list(folder);
    if (listError) {
      return NextResponse.json(
        { error: `Storage list failed: ${listError.message}`, deletedSessions, deletedFiles },
        { status: 500 }
      );
    }
    if (files && files.length > 0) {
      const paths = files.map((file) => `${folder}/${file.name}`);
      const { error: removeError } = await admin.storage.from("cl1ck-media").remove(paths);
      if (removeError) {
        return NextResponse.json(
          { error: `Storage delete failed: ${removeError.message}`, deletedSessions, deletedFiles },
          { status: 500 }
        );
      }
      deletedFiles += paths.length;
    }

    const { error: delError } = await admin.from("sessions").delete().eq("id", row.id);
    if (delError) {
      return NextResponse.json(
        { error: `Database delete failed: ${delError.message}`, deletedSessions, deletedFiles },
        { status: 500 }
      );
    }
    deletedSessions += 1;
  }

  return NextResponse.json({ ok: true, deletedSessions, deletedFiles });
}
