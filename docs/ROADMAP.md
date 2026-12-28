# ROADMAP — Funcionalidades completadas y pendientes

Leyenda: ✅ completada y funcional · 🚧 en curso · ⬜ pendiente · 🔒 requiere credenciales del usuario

## FASE 1 — FUNDAMENTOS
- ✅ Arquitectura del proyecto (Next.js 16.5.3 + React 19.3 + TS estricto + Tailwind 4 + Supabase)
- ✅ Núcleo de cálculos con tests (Mifflin-St Jeor, Katch-McArdle, TDEE, macros, Epley 1RM, detección de estancamiento, score de recuperación) — 19/19 tests pasando
- ✅ Esquema de base de datos completo (29 tablas + RLS + storage + triggers) en `supabase/migrations/0001_schema.sql`
- ✅ Autenticación (login, registro) con Supabase Auth + proxy de refresco de sesión
- ✅ Pantalla de configuración honesta (/setup) cuando faltan credenciales
- ✅ Design system premium (dark: negro profundo, antracita, dorado; componentes Button/Card/Input/Badge/StatTile/Estados)
- ✅ Shell de aplicación: sidebar escritorio, drawer + bottom-nav móvil, 14 módulos naverables
- ✅ Perfil deportivo editable (Server Action + Zod en servidor)
- ✅ Main Dashboard con widgets reales: peso actual, media 7d, cambio semanal, completitud de perfil, gráfico de evolución, grid de módulos
- ✅ Proyecto Supabase del usuario conectado (URL + publishable key + service key en .env.local; migración 0001 + 0002 + seed ejecutados)
- ✅ Build de producción y smoke test runtime (19 rutas)

## FASE 2 — SEGUIMIENTO DEPORTIVO
- ✅ Physique Tracker: registro de peso (upsert por día), perímetros (13 medidas), histórico, gráfico con media móvil
- ✅ Nutrition Center MVP: registro de ingestas con macros resueltos en servidor, alimentos personalizados, buscador, agua y pasos
- ✅ Seed de 46 ejercicios cargado en Supabase (biblioteca global; arrays text[] con sintaxis correcta)
- ✅ Calculadoras con UI real: TDEE (Mifflin/Katch), macros, ritmo de peso, 1RM Epley, hidratación, conversor
- ✅ GRANTs ejecutados (0002) — API verificada con clave publishable (200 OK)
- ✅ Recetas y plantillas de comidas: macros resueltos en servidor (núcleo puro `lib/nutrition/recipes.ts` + tests), recetas con totales cacheados por 100 g, plantillas con registro de día completo en un clic
- ✅ Base de datos global de alimentos: seed nutricional `supabase/seed/foods_global.sql` (64 alimentos globales, idempotente) — APLICADO en Supabase vía `scripts/apply-foods-seed.mjs` (REST + service role; verificado count=64)
- ✅ Training Center MVP: sesión en curso, registro rápido de series, eliminar serie, finalizar con duración, volumen semanal por grupo muscular, historial con tonnage, biblioteca con búsqueda/filtro
- ✅ Constructor de rutinas: CRUD de plantillas (nombre, split PPL/Arnold/Upper-Lower/Full body/personalizada), ejercicios con objetivos (series × reps @RIR), agrupación por día con orden automático, vinculación a fases del planificador (bloques), iniciar sesión desde rutina con snapshot inmutable del plan (sessions.routine_exercise_snapshot) visible durante el registro
- ✅ Análisis de entrenamiento: progresión de cargas (mejor e1RM por día + gráfico), PRs (mejor e1RM/carga/reps por ejercicio con fecha), estancamiento (detectStall), comparación entre bloques por fases del planificador — núcleo puro `lib/training/analysis.ts` + tests; ruta `/training/analysis`
- ✅ Fotografías + comparador: subida directa cliente→bucket privado `photos` (ruta {user_id}/), galería con URLs firmadas 1h, comparador lado a lado (selecciona 2), borrado archivo+registro
- ✅ Pasos: registro diario (upsert por fecha) en Nutrition
- ✅ Cardio & Activity (entregado en Fase 3 — ver "Cardio MVP")
- ✅ Daily Journal con calendario (entregado en Fase 3 — ver "Daily Journal MVP")

## FASE 3 — ANÁLISIS AVANZADO
- ✅ Recovery Center MVP: sueño + recuperación (FCR, HRV, fatiga, estrés, agujas…), score transparente con desglose de componentes, base HRV = media 30d, tendencia 30d (barras+línea). Migración 0003 (unique por día) opcional-recomendada
- ✅ Next 16.5: Cache Components exige `export const instant = false` en rutas que leen sesión (layout shell + raíz)
- ✅ Cardio MVP: registro con kcal siempre marcadas como estimadas, stats 7d, tabla 30d por actividad, histórico
- ✅ Daily Journal MVP: calendario mensual con marcadores, resumen objetivo del día (peso/kcal/proteína/series/sueño/HRV/pasos/agua/cardio), entrada subjetiva (ánimo/estado), búsqueda histórica ilike
- ✅ Health Analytics MVP: analíticas con categoría/parámetro/unidad/rango de referencia, flags fuera-de-rango (contra refs del laboratorio, sin interpretación clínica), evolución por parámetro con banda de rango, registro de PA+FC con histórico
- ✅ Cuenta del usuario creada y verificada server-side (trigger handle_new_user → perfil automático)
- ✅ Performance Intelligence MVP: cruces de datos con reglas transparentes (peso vs fase, volumen 7d, estancamientos/PRs, proteína vs objetivo, sueño 7d vs 30d, huecos por módulo) — núcleo puro `lib/intelligence/insights.ts` + tests; ruta `/intelligence` sustituye al placeholder
- ✅ Planner anual MVP: fases con CRUD (tipo, fechas, objetivos de macros/peso), timeline anual del año, badge de fase actual
- ✅ Calculadoras con UI real (6 calculadoras)
- ✅ Reports & Statistics + export CSV: informes estructurados en 4 niveles (hechos medidos / tendencias / hipótesis / recomendaciones) + huecos de datos, aceptar/rechazar, export CSV con allowlist de 15 tablas y filtro de periodo (BOM UTF-8; catálogo compartido `lib/reports/export-tables.ts`; descarga con `<a>` plano porque `<Link>` prefetch ejecutaría el route handler)

## FASE 4 — INTELIGENCIA ARTIFICIAL
- 🔒 Clave de proveedor de IA (Anthropic por defecto) — `ANTHROPIC_API_KEY` VACÍA en .env.local: falta que el usuario la rellene para verificación en vivo (código y tests completos con fetch simulado; gates 401/503 verificados en smoke)
- ✅ AI SERVICE multi-proveedor (backend only): interfaz neutral `AiProvider` + impl. Anthropic (`lib/ai/provider.ts`) con SDK oficial @anthropic-ai/sdk v1.25 (client.beta.messages; sin temperature/top_p; thinking omitido→adaptive; effort explícito; server-side fallbacks 5.x)
- ✅ Contexto deportivo estructurado por consulta: núcleo puro `lib/ai/context.ts` (perfil/fase/peso/nutrición/entrenamiento/sueño-recuperación/insights; cada sección declara "sin dato" si falta) + tests
- ✅ Coach Mode (chat con datos reales): /coach con streaming (route handler /api/coach/chat), persistencia en ai_conversations, uso+tokens+coste en ai_interactions
- ✅ Weekly AI Review con aprobación: hechos/tendencias deterministas (buildReport) + hipótesis/recomendaciones/huecos de la IA (salida estructurada Zod); se persiste generated_by='ai' y se acepta/rechaza con el flujo existente
- ✅ AI Diet Assistant / AI Training Assistant: entregados como propósitos del chat de Coach Mode (diet/training, system prompt específico por propósito)
- ✅ AI Safety rules: núcleo puro `lib/ai/safety.ts` (grounding total, hechos≠hipótesis, frontera médica, sin dopaje/protocolos extremos, español conciso) + tests

## FASE 5 — OPTIMIZACIÓN
- ⬜ Automatizaciones y recordatorios
- ⬜ Export PDF de informes
- ⬜ PWA instalable (manifest + iconos)
- ⬜ Rendimiento, seguridad, pruebas completas
- ⬜ Copias de seguridad

## Decisiones registradas
- 2026-12-25: Node 26.15.1 + npm 11 instalados vía winget. Proyecto creado con create-next-app (Next 16.5.3, App Router, Tailwind 4, Cache Components + Partial Prefetching activos).
- 2026-12-25: Sin credenciales de Supabase la app muestra /setup; no se simula persistencia ni datos ficticios.
- 2026-12-26: Next 16.5.3 rompe compatibilidad con `export const dynamic` (Cache Components) → eliminado; `middleware.ts` deprecado → migrado a `proxy.ts` (solo refresco de sesión; redirecciones de auth viven en el layout server-side).
- 2026-12-26: RLS de biblioteca global corregida: solo filas `user_id IS NULL` son visibles para cualquier autenticado (antes filtraría ejercicios personalizados entre usuarios).
- 2026-12-26: weight_logs con unique(user_id, logged_at) para upsert "un peso por día".
- 2026-12-26: Reports & Statistics + export CSV completado: catálogo compartido de tablas (`lib/reports/export-tables.ts`) como única fuente de verdad entre route handler y UI; la descarga usa `<a>` plano (docs Next 16.5: `<Link>` trata el href como página → el prefetch ejecutaría el route handler). Bugfix: useMemo condicional en session-logger (regla de hooks de React: crash al iniciar sesión porque cambiaba el nº de hooks entre renders).
- 2026-12-26: Smoke test en producción: `/reports` sin sesión devuelve HTTP 200 con NEXT_REDIRECT en el stream RSC (Cache Components/PPR postpone), mientras que en dev devuelve 307 real. La auth está impuesta en ambos casos; no confundir el 200 de prod con ruta desprotegida.
- 2026-12-26: Constructor de rutinas: núcleo puro `lib/training/routine.ts` (groupByDay, nextDayOrder, buildRoutineSnapshot, formatTargets) con 10 tests nuevos (35/35 totales). El snapshot del plan se guarda al iniciar sesión desde rutina (inmutable ante ediciones posteriores). ExercisePicker extraído de session-logger a componente compartido. day_order/order_index se auto-asignan en servidor (no fricción para el atleta).
- 2026-12-26: Análisis de entrenamiento — 2 bugs de los tests heredados corregidos en el núcleo: `sessions` cuenta solo sesiones con series no-warmup (coherente con "solo series efectivas") y fase abierta unificada a "hasta hoy" en compareExerciseAcrossBlocks. Fixture de compareBlocks pasado a fechas pasadas (dependía de la fecha actual y caducaba).
- 2026-12-27: Recetas/plantillas: macros SIEMPRE resueltos en servidor (recipes.totals_per_100g cacheado; plantillas resuelven al registrar el día). Núcleo puro `lib/nutrition/recipes.ts` (scaleMacros, sumMacros, computeRecipeTotals, templateDayTotals). Plantillas guardan refs planas (food:/recipe:) agrupadas por comida en servidor.
- 2026-12-27: Fotografías: subida cliente→bucket privado `photos` con ruta {user_id}/ (exigida por la policy de storage); URLs firmadas en cliente (1h); borrado archivo+registro con reporte honesto de éxito parcial.
- 2026-12-27: Performance Intelligence MVP: reglas transparentes sin IA (`lib/intelligence/insights.ts`), fecha de hoy inyectada para testabilidad; insights citan números y se guardan contra afirmaciones sin datos. Bug cazado en self-review: la página /intelligence fijaba exercise_id a "" (agruparía todos los ejercicios en analyzeExercises) → corregido a seleccionar la columna real.
- 2026-12-27: Verificación completa post-recetas/fotos/inteligencia: 67/67 tests (bug real corregido: `round1` de recipes.ts tiraba 7.05→7.0 por error de float; épsilon 1e-9 antes de redondear restaura half-up), lint 0 (fixes: `Date.now()` prohibido en render por react-hooks/purity → `new Date()`; setState síncrono en efecto de photo-gallery → estado derivado en render + Map de URLs firmadas como único state sincrónico), build OK. Seed de alimentos aplicado (64 globales).
- 2026-12-27: Smoke autenticado sin credenciales del usuario: `scripts/smoke.mjs` crea usuario desechable vía admin API (service role), inyecta la cookie de sesión en el formato real de @supabase/ssr (nombre `sb-<projectRef>-auth-token`, valor `base64-` + base64url(JSON sesión), troceada .0/.1 si >3180 chars), inserta datos de ejemplo vía REST con la RLS del propio usuario, verifica 15 páginas con contenido + /intelligence con insights + storage (upload/delete/ruta ajena 400), y limpia (DELETE usuario → cascade verificado). 19 rutas sin sesión responden sin 5xx.
- 2026-12-28: Fase 4 IA — SDK oficial @anthropic-ai/sdk v1.25 vía `client.beta.messages` (única superficie con `betas`+`fallbacks`): modelos 5.x llevan `fallbacks:"default"` + beta `server-side-fallback-2026-07-01` (enrutado por categoría de rechazo); sin temperature/top_p/top_k (400), thinking omitido (adaptive), `output_config.effort` explícito (medium chat / high revisión semanal). Salida estructurada con `output_config.format` (zodOutputFormat) + `messages.parse`; refusal → flag en el resultado, nunca texto normal. `AI_MODEL` lo controla el usuario (.env.local: claude-sonnet-5-6). ANTHROPIC_API_KEY vacía → verificación en vivo pendiente; tests del provider con fetch simulado (200/401/429/SSE/stream) cubren el shaping del request. 94/94 tests, lint 0, build OK, SMOKOK (gates del chat: 401 sin sesión, 503 honesto sin configurar, /coach muestra estado real).