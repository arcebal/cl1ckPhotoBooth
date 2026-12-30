import { createClient } from "@supabase/supabase-js";
import { ACTIVE_THEME, EVENT_THEMES, type EventTheme, type EventThemeId } from "@/lib/theme";

export async function getActiveTheme(): Promise<EventTheme> {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
  if (!url || !anonKey) return ACTIVE_THEME;

  try {
    const client = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await client
      .from("site_settings")
      .select("active_theme")
      .eq("id", "default")
      .maybeSingle();

    if (error || !data?.active_theme) return ACTIVE_THEME;
    const id = data.active_theme as EventThemeId;
    return EVENT_THEMES[id] ?? ACTIVE_THEME;
  } catch {
    return ACTIVE_THEME;
  }
}
