# BODYBUILDING PERFORMANCE OS 2027

Plataforma privada de preparación física y culturismo. Software de alto
rendimiento: precisión en cálculos, trazabilidad total, inteligencia sobre los
datos acumulados y control absoluto del atleta sobre su planificación.

## Requisitos

- Node.js 26+ (instalado vía winget: `winget install OpenJS.NodeJS.LTS`)
- Proyecto Supabase gratuito (para persistencia real y auth)

## Puesta en marcha

```powershell
npm install          # solo la primera vez
npm run dev          # desarrollo en http://localhost:3000
npm test             # tests del núcleo de cálculos
npm run build        # build de producción
```

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. Abre **SQL Editor** y ejecuta `supabase/migrations/0001_schema.sql`.
3. Copia Settings → API: URL y anon key a `.env.local` (ver `.env.example`).
4. Reinicia `npm run dev` y crea tu cuenta en `/signup`.

La app no simula datos: sin Supabase configurado muestra `/setup` con las
instrucciones exactas.

## Documentación

- `docs/ARCHITECTURE.md` — decisiones técnicas, estructura, modelo de datos, seguridad.
- `docs/ROADMAP.md` — funcionalidades completadas y pendientes por fase.
- `supabase/migrations/` — DDL versionado.

## Stack

Next.js 16.5 (App Router, Cache Components) · React 19.3 · TypeScript estricto ·
Tailwind CSS 4 · Supabase (Postgres + Auth + Storage + RLS) · Recharts · Zod ·
React Hook Form · TanStack Query · Vitest.

## Privacidad

Datos personales y posiblemente médicos. RLS activo en todas las tablas; claves
de servicio y de IA solo en servidor; consentimiento explícito para enviar datos
sensibles a proveedores de IA (Fase 4). La IA nunca diagnostica ni prescribe.