/**
 * Aplica supabase/seed/foods_global.sql al proyecto Supabase vía PostgREST.
 *
 * Supabase no expone SQL crudo por REST, pero el seed es solo INSERT en
 * public.foods, así que traduce las filas del SQL a JSON e inserta con la
 * service role key (RLS bypass). Idempotente: solo inserta los nombres que
 * aún no existen como alimento global (user_id IS NULL).
 *
 * Uso: node scripts/apply-foods-seed.mjs   (lee .env.local del proyecto)
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));

// --- .env.local ------------------------------------------------------------
const env = {};
for (const line of readFileSync(join(root, ".env.local"), "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim();
}
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env.local");
  process.exit(1);
}

// --- parsear el SQL (filas VALUES consistentes, sin comillas escapadas) --------
const sql = readFileSync(join(root, "supabase/seed/foods_global.sql"), "utf8");
const rowRe =
  /^\(null,\s*'([^']+)',\s*(?:null|'([^']*)'),\s*'(\{.*\})',\s*(?:null|'([^']*)'),\s*'([^']*)'\)[,;]?\s*$/gm;
const rows = [];
for (const m of sql.matchAll(rowRe)) {
  rows.push({
    user_id: null,
    name: m[1],
    brand: m[2] ?? null,
    per_100g: JSON.parse(m[3]),
    state_at_100g: m[4] ?? null,
    category: m[5],
  });
}
if (rows.length === 0) {
  console.error("No se parseó ninguna fila del seed");
  process.exit(1);
}
console.log(`Seed parseado: ${rows.length} alimentos globales`);

// --- filas ya existentes ------------------------------------------------------
const headers = {
  apikey: key,
  Authorization: `Bearer ${key}`,
  "Content-Type": "application/json",
};
const existing = new Set();
const pageSize = 1000;
for (let offset = 0; ; offset += pageSize) {
  const res = await fetch(
    `${url}/rest/v1/foods?select=name&user_id=is.null&limit=${pageSize}&offset=${offset}`,
    { headers },
  );
  if (!res.ok) {
    console.error(`GET foods falló ${res.status}: ${await res.text()}`);
    process.exit(1);
  }
  const page = await res.json();
  for (const r of page) existing.add(r.name);
  if (page.length < pageSize) break;
}
console.log(`Existentes en Supabase: ${existing.size}`);

const missing = rows.filter((r) => !existing.has(r.name));
if (missing.length === 0) {
  console.log("Nada que insertar: el seed ya está aplicado.");
  process.exit(0);
}

// --- insertar en lotes ---------------------------------------------------------
const BATCH = 50;
let inserted = 0;
for (let i = 0; i < missing.length; i += BATCH) {
  const batch = missing.slice(i, i + BATCH);
  const res = await fetch(`${url}/rest/v1/foods`, {
    method: "POST",
    headers: { ...headers, Prefer: "return=minimal" },
    body: JSON.stringify(batch),
  });
  if (!res.ok) {
    console.error(`INSERT lote ${i / BATCH + 1} falló ${res.status}: ${await res.text()}`);
    process.exit(1);
  }
  inserted += batch.length;
  console.log(`Lote ${Math.floor(i / BATCH) + 1}: ${batch.length} insertados`);
}
console.log(`Seed aplicado: ${inserted} nuevos alimentos globales.`);