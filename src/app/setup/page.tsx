import { missingEnvVars } from "@/lib/config";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/config";

export const metadata = { title: "Configuración" };

export default function SetupPage() {
  if (isSupabaseConfigured) redirect("/dashboard");
  const missing = missingEnvVars();

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-6 px-4 py-10">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">
          Configuración inicial requerida
        </h1>
        <p className="mt-1 text-sm text-ash">
          La aplicación necesita un proyecto Supabase para almacenar tus datos de
          forma privada y persistente. No se simula ninguna persistencia: hasta
          que configures Supabase, no hay datos que guardar.
        </p>
      </header>

      <section className="rounded-xl border border-edge bg-graphite/70 p-5">
        <h2 className="text-sm font-semibold text-accent">Variables faltantes</h2>
        {missing.length === 0 ? (
          <p className="mt-2 text-xs text-ok">Todas configuradas. Reinicia el servidor de desarrollo.</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-1">
            {missing.map((v) => (
              <li key={v} className="font-mono text-xs text-bad">{v}</li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3 text-sm text-ash">
        <h2 className="text-sm font-semibold text-bone">Pasos</h2>
        <ol className="list-decimal space-y-2 pl-5">
          <li>
            Crea un proyecto gratuito en{" "}
            <a href="https://supabase.com" className="text-accent underline underline-offset-4" target="_blank" rel="noreferrer">
              supabase.com
            </a>{" "}
            (región eu-central si prefieres datos en la UE).
          </li>
          <li>
            En el dashboard de Supabase abre <strong className="text-bone">SQL Editor</strong> y pega el
            contenido completo de <code className="rounded bg-steel px-1 font-mono text-xs">supabase/migrations/0001_schema.sql</code>. Ejecútalo.
          </li>
          <li>
            Copia la <strong className="text-bone">URL</strong> y la{" "}
            <strong className="text-bone">anon key</strong> desde Settings → API.
          </li>
          <li>
            Crea <code className="rounded bg-steel px-1 font-mono text-xs">.env.local</code> en la raíz del
            proyecto con:
            <pre className="mt-2 overflow-x-auto rounded-lg border border-edge bg-void p-3 font-mono text-xs text-bone">
{`NEXT_PUBLIC_SUPABASE_URL=https://TU-PROYECTO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu-anon-key`}
            </pre>
          </li>
          <li>Reinicia <code className="rounded bg-steel px-1 font-mono text-xs">npm run dev</code> y crea tu cuenta en /signup.</li>
        </ol>
      </section>

      <p className="text-xs text-dim">
        Seguridad: la anon key es pública por diseño; el acceso a tus datos lo
        protegen las políticas RLS (auth.uid() = user_id). Las claves de servicio
        y las de IA van solo en servidor, nunca con prefijo NEXT_PUBLIC.
      </p>
    </main>
  );
}