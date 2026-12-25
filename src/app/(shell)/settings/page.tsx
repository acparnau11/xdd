import { getServerClient } from "@/lib/supabase/server";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ProfileForm } from "@/components/settings/profile-form";
import { LogoutButton } from "@/components/shell/logout-button";

export const metadata = { title: "Ajustes" };

export default async function SettingsPage() {
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("user_id", user!.id)
    .maybeSingle();

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Ajustes</h1>
        <p className="mt-0.5 text-xs text-ash">
          Perfil deportivo y sesión. Sesión activa: {user?.email}
        </p>
      </header>

      <Card>
        <CardHeader
          title="Perfil deportivo"
          subtitle="Estos datos alimentan TMB, TDEE, macros objetivo y el contexto del AI Coach."
        />
        <CardBody>
          <ProfileForm profile={profile} />
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Sesión" />
        <CardBody className="flex items-center justify-between gap-3">
          <p className="text-xs text-ash">
            Tus datos se sincronizan con Supabase. Cierra sesión para proteger tu
            información en dispositivos compartidos.
          </p>
          <LogoutButton />
        </CardBody>
      </Card>
    </div>
  );
}