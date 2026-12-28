import { getServerClient } from "@/lib/supabase/server";
import { aiModel, isAiConfigured, missingAiEnvVars } from "@/lib/ai/config";
import { CoachChat } from "@/components/coach/chat";
import { Card, CardBody, CardHeader } from "@/components/ui/card";

export const metadata = { title: "AI Coach" };

/**
 * Coach Mode (Fase 4): chat con la IA anclado a los datos reales del usuario.
 * Sin configuración de IA, la página lo dice honestamente (nunca simula).
 */
export default async function Page() {
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  if (!isAiConfigured()) {
    const missing = missingAiEnvVars();
    return (
      <div className="flex flex-col gap-6">
        <header>
          <h1 className="text-xl font-semibold tracking-tight">AI Coach</h1>
          <p className="mt-0.5 text-xs text-ash">
            Asistente de IA conectado a tus datos reales.
          </p>
        </header>
        <Card>
          <CardHeader title="IA no configurada" subtitle="Faltan variables de entorno del servidor" />
          <CardBody className="flex flex-col gap-3 text-xs text-ash">
            <p>
              Para activar el Coach Mode edita <code className="rounded bg-carbon px-1.5 py-0.5 text-bone">.env.local</code> y añade:
            </p>
            <ul className="flex flex-col gap-1">
              {missing.map((name) => (
                <li key={name} className="rounded-lg border border-edge bg-carbon/60 px-3 py-2">
                  <code className="text-bone">{name}</code>
                </li>
              ))}
              <li className="rounded-lg border border-edge bg-carbon/60 px-3 py-2 text-dim">
                Con <code className="text-bone">AI_PROVIDER=anthropic</code> y{" "}
                <code className="text-bone">AI_MODEL</code> con un ID de modelo válido (p. ej. claude-sonnet-5-6).
              </li>
            </ul>
            <p className="text-dim">Reinicia el servidor de desarrollo después de cambiar las variables. La clave nunca se muestra en la UI ni en logs.</p>
          </CardBody>
        </Card>
      </div>
    );
  }

  // Historial reciente (últimos 40 mensajes user/assistant, en orden cronológico)
  const { data: history } = await supabase
    .from("ai_conversations")
    .select("role, content")
    .eq("user_id", user.id)
    .in("role", ["user", "assistant"])
    .order("created_at", { ascending: false })
    .limit(40);

  const initialMessages = ((history ?? []) as { role: string; content: string }[])
    .reverse()
    .map((h) => ({ role: h.role as "user" | "assistant", content: h.content }));

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">AI Coach</h1>
          <p className="mt-0.5 text-xs text-ash">
            Chat con IA anclado a tus datos reales. El modelo solo conoce lo que la app le proporciona;
            no sustituye a un profesional médico.
          </p>
        </div>
        <p className="text-[11px] text-dim">modelo: {aiModel}</p>
      </header>
      <CoachChat initialMessages={initialMessages} />
    </div>
  );
}