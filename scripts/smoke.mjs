/**
 * Smoke test de runtime contra el servidor de producción (next start).
 *
 * 1. Sin sesión: todas las rutas responden sin 5xx (las protegidas redirigen).
 * 2. Con sesión: crea un usuario desechable vía admin API (service role),
 *    fuerza la cookie de sesión en el formato base64url que espera
 *    @supabase/ssr, inserta datos de ejemplo vía REST (RLS como ese usuario)
 *    y comprueba que las páginas clave renderizan con contenido real.
 * 3. Storage: sube/borra un objeto en el bucket privado 'photos' como ese
 *    usuario (valida la policy de storage).
 * 4. Limpieza: borra el usuario de prueba (cascade borra sus datos).
 *
 * Uso: next start -p 3117 (en otro proceso) y luego:
 *   node scripts/smoke.mjs [http://localhost:3117]
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const APP = process.argv[2] ?? "http://localhost:3117";

const env = {};
for (const line of readFileSync(join(root, ".env.local"), "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim();
}
const BASE = env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE = env.SUPABASE_SERVICE_ROLE_KEY;
if (!BASE || !ANON || !SERVICE) {
  console.error("Faltan claves en .env.local");
  process.exit(1);
}

let failures = 0;
const check = (ok, label, extra = "") => {
  console.log(`${ok ? "✓" : "✗"} ${label}${extra ? ` — ${extra}` : ""}`);
  if (!ok) failures++;
};

// ---------------------------------------------------------------------------
// 1. Smoke sin sesión
// ---------------------------------------------------------------------------
console.log(`\n== Sin sesión (${APP}) ==`);
const PROTECTED = [
  "/",
  "/dashboard",
  "/nutrition",
  "/physique",
  "/intelligence",
  "/training",
  "/training/analysis",
  "/reports",
  "/planner",
  "/health",
  "/recovery",
  "/cardio",
  "/journal",
  "/settings",
  "/coach",
  "/calculators",
];
const PUBLIC = ["/login", "/signup", "/setup"];

for (const route of [...PUBLIC, ...PROTECTED]) {
  try {
    const res = await fetch(APP + route, { redirect: "manual" });
    const body = route === "/login" ? "" : await res.text();
    const crashed = /Application error|Internal Server Error|Unhandled/i.test(body);
    const okStatus = res.status < 500;
    const isPublic = PUBLIC.includes(route);
    // Sin sesión las protegidas redirigen: 3xx en dev; en prod el redirect
    // viaja embebido en el stream RSC (200 + NEXT_REDIRECT).
    const redirected = isPublic || res.status >= 300 && res.status < 400 || /NEXT_REDIRECT/.test(body);
    check(okStatus && !crashed && redirected, `${route} → ${res.status}`, crashed ? "CRASH" : !redirected ? "¿ruta protegida sin redirect?" : "");
  } catch (err) {
    check(false, `${route}`, String(err?.message ?? err));
  }
}

// ---------------------------------------------------------------------------
// 2. Usuario desechable + sesión
// ---------------------------------------------------------------------------
console.log("\n== Con sesión (usuario desechable) ==");
const stamp = Date.now();
const email = `smoke-${stamp}@smoke.local`;
const password = `Sm0ke-${stamp}!a`;

const adminHeaders = {
  apikey: SERVICE,
  Authorization: `Bearer ${SERVICE}`,
  "Content-Type": "application/json",
};

let userId = null;
try {
  const res = await fetch(`${BASE}/auth/v1/admin/users`, {
    method: "POST",
    headers: adminHeaders,
    body: JSON.stringify({
      email,
      password,
      email_confirm: true,
      user_metadata: { display_name: "Smoke Test" },
    }),
  });
  if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
  const user = await res.json();
  userId = user.id;
  check(true, `usuario creado ${email}`);
} catch (err) {
  check(false, "crear usuario de prueba", String(err?.message ?? err));
}

let session = null;
if (userId) {
  try {
    const res = await fetch(`${BASE}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: ANON, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
    session = await res.json();
    check(true, "login password grant OK");
  } catch (err) {
    check(false, "login password grant", String(err?.message ?? err));
  }
}

// Cookie en el formato de @supabase/ssr: nombre sb-<projectRef>-auth-token,
// valor "base64-" + base64url(JSON sesión), troceada en .0/.1 si supera
// 3180 chars (encodeURIComponent).
function sessionCookieHeader(sess) {
  const full = "base64-" + Buffer.from(JSON.stringify(sess), "utf8").toString("base64url");
  const encoded = encodeURIComponent(full); // base64url no se escapa → identity
  const CHUNK = 3180;
  const key = `sb-${new URL(BASE).hostname.split(".")[0]}-auth-token`;
  const parts = [];
  if (encoded.length <= CHUNK) {
    parts.push(`${key}=${full}`);
  } else {
    let rest = encoded;
    let i = 0;
    while (rest.length > 0) {
      let head = rest.slice(0, CHUNK);
      const lastEsc = head.lastIndexOf("%");
      if (lastEsc > CHUNK - 3) head = head.slice(0, lastEsc);
      parts.push(`${key}.${i}=${decodeURIComponent(head)}`);
      rest = rest.slice(head.length);
      i++;
    }
  }
  return parts.join("; ");
}

const userHeaders = {
  apikey: ANON,
  Authorization: `Bearer ${session?.access_token ?? ""}`,
  "Content-Type": "application/json",
  Prefer: "return=representation",
};

async function insert(table, rows) {
  const res = await fetch(`${BASE}/rest/v1/${table}`, {
    method: "POST",
    headers: userHeaders,
    body: JSON.stringify(rows),
  });
  if (!res.ok) throw new Error(`insert ${table}: ${res.status} ${await res.text()}`);
  return res.status === 201 ? await res.json() : [];
}

const today = new Date().toISOString().slice(0, 10);
const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);

if (session) {
  // Datos de ejemplo: peso, sueño, nutrición, fase activa, sesión+series
  try {
    await insert("weight_logs", [
      { user_id: userId, logged_at: daysAgo(8), weight_kg: 80 },
      { user_id: userId, logged_at: today, weight_kg: 81 },
    ]);
    await insert("sleep_logs", [
      { user_id: userId, sleep_date: daysAgo(1), duration_hours: 5 },
      { user_id: userId, sleep_date: daysAgo(2), duration_hours: 5 },
      { user_id: userId, sleep_date: daysAgo(10), duration_hours: 8 },
      { user_id: userId, sleep_date: daysAgo(11), duration_hours: 8 },
    ]);
    await insert("nutrition_logs", [
      { user_id: userId, logged_at: today, meal: "breakfast", food_id: null, recipe_id: null, grams: 100, kcal: 300, protein_g: 140, carbs_g: 20, fat_g: 5 },
    ]);
    await insert("phases", [
      {
        user_id: userId,
        name: "Volumen smoke",
        phase_type: "bulking",
        start_date: daysAgo(10),
        end_date: null,
        target_weight_kg: 85,
        target_kcal: 2800,
        target_protein_g: 160,
      },
    ]);
    // Una sesión + series sobre un ejercicio real de la biblioteca global
    const exRes = await fetch(`${BASE}/rest/v1/exercises?select=id,name&user_id=is.null&limit=1`, {
      headers: { apikey: ANON, Authorization: `Bearer ${session.access_token}` },
    });
    const exercises = exRes.ok ? await exRes.json() : [];
    if (exercises.length > 0) {
      const [sess] = await insert("sessions", [
        {
          user_id: userId,
          session_date: today,
          started_at: new Date().toISOString(),
          finished_at: new Date().toISOString(),
          duration_min: 60,
          status: "completed",
        },
      ]);
      await insert("session_sets", [
        { user_id: userId, session_id: sess.id, exercise_id: exercises[0].id, set_number: 1, reps: 10, weight_kg: 60, is_warmup: false },
        { user_id: userId, session_id: sess.id, exercise_id: exercises[0].id, set_number: 2, reps: 8, weight_kg: 65, is_warmup: false },
      ]);
      check(true, "datos de ejemplo insertados (peso/sueño/nutrición/fase/sesión)");
    } else {
      check(false, "ejercicios de la biblioteca global visibles");
    }
  } catch (err) {
    check(false, "insertar datos de ejemplo", String(err?.message ?? err));
  }

  // Páginas autenticadas: 200 + contenido esperado
  const expectContent = [
    ["/dashboard", /Dashboard/i],
    ["/nutrition", /Nutrition Center|Recetas/i],
    ["/physique", /Physique|Fotograf/i],
    ["/intelligence", /Performance Intelligence|Fase activa/i],
    ["/training", /Training|sesión/i],
    ["/training/analysis", /Análisis|análisis/i],
    ["/reports", /informe|Reports|Informe/i],
    ["/planner", /Planificador|fase/i],
    ["/health", /Health|Analítica/i],
    ["/recovery", /Recovery|recuperaci/i],
    ["/cardio", /Cardio/i],
    ["/journal", /Journal|calendario/i],
    ["/settings", /Perfil|configuraci/i],
    ["/coach", /coach|Coach/i],
    ["/calculators", /calculadora|Calculadora|TDEE/i],
  ];
  const cookie = sessionCookieHeader(session);
  for (const [route, re] of expectContent) {
    try {
      const res = await fetch(APP + route, { headers: { Cookie: cookie }, redirect: "manual" });
      const body = await res.text();
      const crashed = /Application error|Internal Server Error/i.test(body);
      const redirectedToLogin = /NEXT_REDIRECT|\/login/.test(body) && !re.test(body);
      check(res.ok && !crashed && !redirectedToLogin, `${route} → ${res.status}`, crashed ? "CRASH" : redirectedToLogin ? "redirigió a login (cookie no válida?)" : !re.test(body) ? "sin contenido esperado" : "");
    } catch (err) {
      check(false, route, String(err?.message ?? err));
    }
  }

  // Insights reales: /intelligence debería mostrar algo más que huecos
  try {
    const res = await fetch(APP + "/intelligence", { headers: { Cookie: cookie } });
    const body = await res.text();
    check(/Volumen smoke|bulking|Proteína/i.test(body), "/intelligence muestra insights con datos");
  } catch (err) {
    check(false, "/intelligence insights", String(err?.message ?? err));
  }

  // Fase 4 — Coach Mode: gates del route handler /api/coach/chat
  const aiKeyConfigured = (env.ANTHROPIC_API_KEY ?? "").length > 0;
  try {
    // Sin sesión → 401
    const noAuth = await fetch(APP + "/api/coach/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "hola", purpose: "coach" }),
    });
    check(noAuth.status === 401, `POST /api/coach/chat sin sesión → ${noAuth.status} (esperado 401)`);

    // Body inválido (mensaje vacío): 400 (Zod) si la IA está configurada;
    // 503 si no lo está (el gate de configuración responde antes que la validación).
    const badBody = await fetch(APP + "/api/coach/chat", {
      method: "POST",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ message: "", purpose: "coach" }),
    });
    const expectBad = aiKeyConfigured ? 400 : 503;
    check(badBody.status === expectBad, `POST /api/coach/chat mensaje vacío → ${badBody.status} (esperado ${expectBad})`);

    // Con sesión: 503 honesto si la IA no está configurada; 200 (stream) si lo está
    const chat = await fetch(APP + "/api/coach/chat", {
      method: "POST",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ message: "¿cómo voy?", purpose: "coach" }),
    });
    if (!aiKeyConfigured) {
      const j = await chat.json().catch(() => ({}));
      check(chat.status === 503 && /ANTHROPIC_API_KEY/.test(j.error ?? ""), `POST /api/coach/chat con IA sin configurar → ${chat.status} 503 honesto`, JSON.stringify(j).slice(0, 120));
    } else {
      check(chat.status === 200, `POST /api/coach/chat con IA configurada → ${chat.status}`);
      if (chat.status === 200) {
        const text = await chat.text();
        check(text.length > 0, "respuesta de IA no vacía");
      }
    }

    // La página /coach refleja el estado real de la configuración de IA
    const coachPage = await fetch(APP + "/coach", { headers: { Cookie: cookie } });
    const coachBody = await coachPage.text();
    if (aiKeyConfigured) {
      check(/modelo:/i.test(coachBody), "/coach muestra el modelo activo (IA configurada)");
    } else {
      check(/IA no configurada/i.test(coachBody), "/coach muestra el estado honesto 'IA no configurada'");
    }
  } catch (err) {
    check(false, "coach chat gates", String(err?.message ?? err));
  }

  // Storage: subida como el usuario (policy exige ruta {user_id}/)
  try {
    const png = Buffer.from(
      "89504e470d0a1a0a0000000d4948445200000001000000010802000000907753" +
        "de0000000c4944415408d763f8cf000001000105fe9f0e9e0000000049454e44ae",
      "hex",
    );
    const path = `${userId}/smoke-test.png`;
    const up = await fetch(`${BASE}/storage/v1/object/photos/${path}`, {
      method: "POST",
      headers: { apikey: ANON, Authorization: `Bearer ${session.access_token}`, "Content-Type": "image/png" },
      body: png,
    });
    check(up.ok, `storage upload photos/${path} → ${up.status}`);
    if (up.ok) {
      const del = await fetch(`${BASE}/storage/v1/object/photos/${path}`, {
        method: "DELETE",
        headers: { apikey: ANON, Authorization: `Bearer ${session.access_token}` },
      });
      check(del.ok, `storage delete → ${del.status}`);
    }
    // ruta inválida (sin prefijo user_id) debe fallar
    const bad = await fetch(`${BASE}/storage/v1/object/photos/otro-usuario/x.png`, {
      method: "POST",
      headers: { apikey: ANON, Authorization: `Bearer ${session.access_token}`, "Content-Type": "image/png" },
      body: png,
    });
    check(!bad.ok, `storage ruta ajena rechazada → ${bad.status}`);
  } catch (err) {
    check(false, "storage", String(err?.message ?? err));
  }
}

// ---------------------------------------------------------------------------
// 3. Limpieza
// ---------------------------------------------------------------------------
if (userId) {
  try {
    const res = await fetch(`${BASE}/auth/v1/admin/users/${userId}`, {
      method: "DELETE",
      headers: adminHeaders,
    });
    check(res.ok, `usuario de prueba eliminado → ${res.status}`);
    // cascade: los datos del usuario deben desaparecer
    const res2 = await fetch(`${BASE}/rest/v1/weight_logs?user_id=eq.${userId}&select=id`, {
      headers: adminHeaders,
    });
    const rows = res2.ok ? await res2.json() : null;
    check(Array.isArray(rows) && rows.length === 0, "cascade borró weight_logs del usuario");
  } catch (err) {
    check(false, "limpieza", String(err?.message ?? err));
  }
}

console.log(failures === 0 ? "\nSMOKOK" : `\n${failures} FALLOS`);
process.exit(failures === 0 ? 0 : 1);