import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/config";
import { getServerClient } from "@/lib/supabase/server";
import { Sidebar } from "@/components/shell/sidebar";

export default async function ShellLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!isSupabaseConfigured) redirect("/setup");

  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  return (
    <div className="min-h-dvh">
      <Sidebar />
      <main className="lg:pl-60">
        <div className="mx-auto max-w-6xl px-4 pt-4 pb-24 lg:px-8 lg:pt-8 lg:pb-8">
          {children}
        </div>
      </main>
    </div>
  );
}