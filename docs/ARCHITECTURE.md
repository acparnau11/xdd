# BODYBUILDING PERFORMANCE OS 2027 — Arquitectura técnica

> Documento vivo. Toda decisión importante de arquitectura se registra aquí.

## 1. Visión

Plataforma privada de preparación física y culturismo para uso diario durante 2027.
Software comercial premium de uso personal: un solo usuario (dueño), pero con la
disciplina de ingeniería de un producto multi-tenant.

Principios rectores (del master prompt):
PRECISIÓN · TRAZABILIDAD · INTELIGENCIA · PERSONALIZACIÓN · CONTROL.

## 2. Stack

| Capa | Tecnología | Motivo |
|---|---|---|
| Framework | Next.js 16 (App Router) + React 19 | SSR, route handlers seguros, RSC |
| Lenguaje | TypeScript estricto | Tipado del modelo de datos completo |
| Estilos | Tailwind CSS 4 (`@theme` tokens) | Design system oscuro premium |
| BD | Supabase (PostgreSQL) | Relacional, Auth, Storage, RLS |
| Auth | Supabase Auth + `@supabase/ssr` | Cookies httpOnly, sin exponer tokens |
| Validación | Zod (esquemas compartidos cliente/servidor) | Una fuente de verdad |
| Formularios | React Hook Form + resolvers Zod | Rapidez de registro |
| Datos servidor | TanStack Query | Caché/revalidación en cliente |
| Gráficos | Recharts | Profesionales, ligeros |
| Tests | Vitest | Cálculos puros y lógica de negocio |
| IA | Capa `AI SERVICE` multi-proveedor (backend only) | Nunca claves en el navegador |

## 3. Estructura de directorios

```
src/
  app/
    (auth)/            login, signup, recovery  (público)
    (shell)/           layout autenticado: sidebar + módulos
      dashboard/
      nutrition/
      training/
      physique/
      cardio/
      recovery/
      health/
      planner/
      intelligence/
      coach/
      calculators/
      journal/
      reports/
      settings/
    api/               route handlers (IA, export, webhook)
    setup/             pantalla de configuración cuando falta Supabase
  components/
    ui/                design system (Button, Card, Input, Table, Chart…)
    modules/           componentes por módulo
  lib/
    supabase/          clients browser/server/middleware
    db/                queries tipadas por dominio
    calculations/       fórmulas puras documentadas (TMB, TDEE, 1RM…)
    ai/                AI SERVICE: providers, contexto, prompts versionados
    validation/         esquemas Zod por entidad
  middleware.ts         refresco de sesión + guard de auth
supabase/
  migrations/           SQL versionado (0001_….sql)
  seed/                 datos semilla (biblioteca de ejercicios)
docs/
  ARCHITECTURE.md       este documento
  ROADMAP.md             funcionalidades completadas/pendientes
```

## 4. Modelo de datos (resumen)

Todas las tablas de datos llevan `user_id uuid references auth.users` y RLS
"owned by authenticated user". Fechas en `date`/`timestamptz`, zona horaria del
perfil. Ver `supabase/migrations/0001_schema.sql` para el DDL completo.

Dominios: profile, goals, weight, measurements, photos, foods, recipes,
nutrition_logs, water, routines, exercises, sessions, sets, cardio, steps,
sleep, recovery, lab_results, blood_pressure, phases, reports, ai_conversations,
journal, preferences, reminders, audit_events.

## 5. Seguridad

- RLS activo en todas las tablas; política `auth.uid() = user_id`.
- Claves de Supabase: anon key pública (segura gracias a RLS), service key y
  claves de IA **solo en servidor** (`.env.local`, nunca `NEXT_PUBLIC_`).
- Llamadas a IA exclusivamente vía route handlers `/api/ai/*`.
- Consentimiento explícito para enviar datos sensibles (fotos/analíticas) a
  proveedores de IA; categorías excluyentes del contexto.
- Datos médicos nunca se diagnosticsan por IA; solo explicación + preguntas
  para facultativo.

## 6. Capa de cálculo (PRECISIÓN)

Toda fórmula deportiva vive en `src/lib/calculations/` como funciones puras,
documentadas con su fuente, y con tests en `src/lib/calculations/__tests__/`:

- TMB: Mifflin-St Jeor (por defecto) y Katch-McArdle si hay %grasa.
- TDEE: TMB × factor de actividad (valores estándar ACSM).
- 1RM: Epley, con advertencia de fiabilidad >10 reps.
- Ritmo de cambio de peso: déficit/superávit ÷ 7700 kcal/kg.
- Media móvil de 7 días para peso.

Ningún cálculo se duplica en la UI: los componentes consumen estas funciones.

## 7. AI SERVICE (FASE 4)

- `src/lib/ai/providers.ts`: interfaz `AIProvider` + adaptadores
  (Anthropic por defecto; abierto a OpenAI/otros).
- `src/lib/ai/context.ts`: construcción de contexto deportivo estructurado
  recuperando SOLO los datos necesarios por consulta (SQL dirigido, no "toda la BD").
- `src/lib/ai/prompts/`: prompts versionados en ficheros, con safety rules
  (no inventar datos, no diagnosticar, no proponer farmacología).
- Registro de interacciones + control de gasto en tabla `ai_interactions`.

## 8. Flujo de trabajo

1. Migración SQL versionada en `supabase/migrations/`.
2. Tipos TS generados/manualmente sincronizados en `src/lib/db/types.ts`.
3. Queries tipadas en `src/lib/db/`.
4. UI consume hooks; validación Zod en formulario y en servidor.
5. Test de cálculo/lógica antes de marcar funcionalidad como completada
   en `docs/ROADMAP.md`.