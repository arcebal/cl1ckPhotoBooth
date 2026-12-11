import { createBrowserClient } from "@supabase/ssr";

// Returns a Supabase client when the project is configured, otherwise null.
// Kept separate so the app still builds and runs before keys are added.
export function supabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createBrowserClient(url, key);
}
