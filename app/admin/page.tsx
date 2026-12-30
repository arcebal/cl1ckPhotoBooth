import { notFound } from "next/navigation";
import { AdminArchive } from "@/components/admin-archive";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  if (!adminEmail) {
    notFound();
  }

  const supabase = await supabaseServer();
  if (!supabase) {
    notFound();
  }

  const { data } = await supabase.auth.getUser();
  const user = data.user;
  const userEmail = user?.email?.trim().toLowerCase();

  // Return a real HTTP 404 for guests, unverified accounts, and non-owners so no admin UI leaks.
  if (!user || !user.email_confirmed_at || userEmail !== adminEmail) {
    notFound();
  }

  return <AdminArchive />;
}
