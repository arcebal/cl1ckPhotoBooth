import { notFound } from "next/navigation";
import { AdminArchive } from "@/components/admin-archive";
import { supabaseServer } from "@/lib/supabase/server";
import { getActiveTheme } from "@/lib/theme-server";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();

  const supabase = await supabaseServer();
  if (!supabase) {
    notFound();
  }

  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user || !user.email_confirmed_at) {
    notFound();
  }

  const userEmail = user.email?.trim().toLowerCase();
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  const isRoleAdmin = profile?.role === "admin";
  const isEnvOwner = Boolean(adminEmail && userEmail === adminEmail);

  // Return a real HTTP 404 for guests, unverified accounts, and non-admins so no admin UI leaks.
  if (!isRoleAdmin && !isEnvOwner) {
    notFound();
  }

  const activeTheme = await getActiveTheme();
  return <AdminArchive initialTheme={activeTheme.id} />;
}
