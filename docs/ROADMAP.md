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
- ⬜ Recetas y plantillas de comidas
- ⬜ Base de datos global de alimentos (seed nutricional)
- ✅ Training Center MVP: sesión en curso, registro rápido de series, eliminar serie, finalizar con duración, volumen semanal por grupo muscular, historial con tonnage, biblioteca con búsqueda/filtro
- ⬜ Constructor de rutinas (PPL/Arnold/Upper-Lower) y planificación por bloques
- ⬜ Análisis de entrenamiento: progresión de cargas, récords personales, comparación entre bloques (núcleo testado: detectStall, best1RM)
- ⬜ Fotografías + comparador
- ✅ Pasos: registro diario (upsert por fecha) en Nutrition
- ⬜ Cardio & Activity: sesiones de cardio + estadísticas (módulo placeholder)
- ⬜ Daily Journal con calendario

## FASE 3 — ANÁLISIS AVANZADO
- ✅ Recovery Center MVP: sueño + recuperación (FCR, HRV, fatiga, estrés, agujas…), score transparente con desglose de componentes, base HRV = media 30d, tendencia 30d (barras+línea). Migración 0003 (unique por día) opcional-recomendada
- ✅ Next 16.5: Cache Components exige `export const instant = false` en rutas que leen sesión (layout shell + raíz)
- ✅ Cardio MVP: registro con kcal siempre marcadas como estimadas, stats 7d, tabla 30d por actividad, histórico
- ✅ Daily Journal MVP: calendario mensual con marcadores, resumen objetivo del día (peso/kcal/proteína/series/sueño/HRV/pasos/agua/cardio), entrada subjetiva (ánimo/estado), búsqueda histórica ilike
- ✅ Health Analytics MVP: analíticas con categoría/parámetro/unidad/rango de referencia, flags fuera-de-rango (contra refs del laboratorio, sin interpretación clínica), evolución por parámetro con banda de rango, registro de PA+FC con histórico
- ✅ Cuenta del usuario creada y verificada server-side (trigger handle_new_user → perfil automático)
- ⬜ Performance Intelligence: cruces de datos, informes
- ⬜ Annual Preparation Planner
- ✅ Calculadoras con UI real (6 calculadoras)
- ⬜ Reports & Statistics + export CSV

## FASE 4 — INTELIGENCIA ARTIFICIAL
- 🔒 Clave de proveedor de IA (Anthropic por defecto)
- ⬜ AI SERVICE multi-proveedor (backend only)
- ⬜ Contexto deportivo estructurado por consulta
- ⬜ Coach Mode (chat con datos reales)
- ⬜ Weekly AI Review con aprobación
- ⬜ AI Diet Assistant / AI Training Assistant
- ⬜ AI Safety rules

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