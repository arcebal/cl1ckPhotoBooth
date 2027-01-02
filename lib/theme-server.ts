import { createClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";
import { cookies } from "next/headers";
import {
  ACTIVE_THEME,
  EVENT_THEMES,
  SINULOG_PREVIEW_COOKIE,
  resolveThemeForTime,
  type EventTheme,
  type EventThemeId,
  type SinulogPreviewMode,
} from "@/lib/theme";

const fetchActiveThemeId = unstable_cache(
  async (): Promise<EventThemeId> => {
    const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
    const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
    if (!url || !anonKey) return ACTIVE_THEME.id;

    try {
      const client = createClient(url, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await client
        .from("site_settings")
        .select("active_theme")
        .eq("id", "default")
        .maybeSingle();

      if (error || !data?.active_theme) return ACTIVE_THEME.id;
      const id = data.active_theme as EventThemeId;
      return EVENT_THEMES[id] ? id : ACTIVE_THEME.id;
    } catch {
      return ACTIVE_THEME.id;
    }
  },
  ["active-theme"],
  { tags: ["active-theme"], revalidate: 60 }
);

export async function getActiveTheme(): Promise<EventTheme> {
  const id = await fetchActiveThemeId();
  let previewMode: SinulogPreviewMode = "auto";
  if (id === "sinulog") {
    try {
      const store = await cookies();
      const raw = store.get(SINULOG_PREVIEW_COOKIE)?.value;
      if (raw === "day" || raw === "night") previewMode = raw;
    } catch {
      // Ignore outside request context.
    }
  }
  return resolveThemeForTime(id, new Date(), previewMode);
}
