import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/config";

/**
 * Proxy (ex-middleware en Next 16): se limita a REFRESCAR la sesión de
 * Supabase en cada petición y propagar las cookies actualizadas.
 *
 * Las redirecciones de autenticación viven en los layouts server-side
 * ((shell)/layout.tsx), no aquí: una sola fuente de verdad evita bucles.
 */
export async function proxy(request: NextRequest) {
  if (!isSupabaseConfigured) return NextResponse.next();

  let response = NextResponse.next({ request: { headers: request.headers } });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet) => {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request: { headers: request.headers } });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // getUser() valida el JWT contra el servidor de Auth y dispara el refresco
  // de tokens; las cookies nuevas viajan en la response construida arriba.
  await supabase.auth.getUser();

  return response;
}

export const config = {
  matcher: [
    /*
     * Excluye assets estáticos y de Next para no interceptar peticiones internas.
     */
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};