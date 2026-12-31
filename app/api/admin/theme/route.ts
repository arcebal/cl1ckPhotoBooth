import { createClient } from "@supabase/supabase-js";
import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { EVENT_THEMES, type EventThemeId } from "@/lib/theme";

const VALID_THEMES = Object.keys(EVENT_THEMES) as EventThemeId[];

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

  const { data, error } = await auth.admin
    .from("site_settings")
    .select("active_theme")
    .eq("id", "default")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: "Could not load theme setting." }, { status: 500 });
  }

  return NextResponse.json({ activeTheme: data?.active_theme ?? "christmas" });
}

export async function POST(request: Request) {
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

  let body: { theme?: unknown };
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }
    body = parsed as { theme?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const theme = typeof body.theme === "string" ? body.theme.trim() : "";
  if (!VALID_THEMES.includes(theme as EventThemeId)) {
    return NextResponse.json({ error: "Invalid theme." }, { status: 400 });
  }

  const { error } = await auth.admin
    .from("site_settings")
    .upsert({ id: "default", active_theme: theme, updated_at: new Date().toISOString() });

  if (error) {
    return NextResponse.json({ error: "Could not update theme." }, { status: 500 });
  }

  revalidateTag("active-theme", { expire: 0 });
  return NextResponse.json({ ok: true, activeTheme: theme });
}
