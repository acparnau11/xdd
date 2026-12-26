import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/config";
import { getServerClient } from "@/lib/supabase/server";

// Lee la sesión en cada petición: ruta bloqueante permitida (ver (shell)/layout.tsx).
export const instant = false;

export default async function RootPage() {
  if (!isSupabaseConfigured) redirect("/setup");

  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  redirect(user ? "/dashboard" : "/login");
}