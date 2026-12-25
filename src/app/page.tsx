import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/config";
import { getServerClient } from "@/lib/supabase/server";

export default async function RootPage() {
  if (!isSupabaseConfigured) redirect("/setup");

  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  redirect(user ? "/dashboard" : "/login");
}