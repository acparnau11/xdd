-- ============================================================================
-- BODYBUILDING PERFORMANCE OS 2027 — Migración 0001: esquema completo
-- Ejecutar en: Supabase Dashboard → SQL Editor (proyecto nuevo)
-- Idempotente en cuanto a "if not exists" donde es posible.
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- Utilidades
-- ----------------------------------------------------------------------------
create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ----------------------------------------------------------------------------
-- 1. Perfil deportivo (1:1 con auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  sex text check (sex in ('male','female','other')),
  birth_date date,
  height_cm numeric(5,1),
  current_weight_kg numeric(5,2),
  target_weight_kg numeric(5,2),
  body_fat_pct numeric(4,1),              -- solo autorreportado, nunca inferido
  training_years numeric(4,1),
  training_days_per_week smallint,
  activity_level text check (activity_level in ('sedentary','light','moderate','active','very_active')),
  timezone text not null default 'Europe/Madrid',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. Objetivos
-- ----------------------------------------------------------------------------
create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in ('weight','body_fat','strength','volume','adherence','other')),
  title text not null,
  target_value numeric,
  unit text,
  deadline date,
  status text not null default 'active' check (status in ('active','achieved','abandoned')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists goals_user_idx on public.goals(user_id, status);

-- ----------------------------------------------------------------------------
-- 3. Serie temporal: peso, perímetros, sueño, recuperación, cardio, pasos
-- ----------------------------------------------------------------------------
create table if not exists public.weight_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  logged_at date not null default current_date,
  weight_kg numeric(5,2) not null check (weight_kg > 0),
  note text,
  created_at timestamptz not null default now()
);
create unique index if not exists weight_user_date_uidx on public.weight_logs(user_id, logged_at);
create index if not exists weight_user_date_idx on public.weight_logs(user_id, logged_at desc);

create table if not exists public.measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  measured_at date not null default current_date,
  waist_cm numeric(5,1),
  waist_fasted_cm numeric(5,1),
  chest_cm numeric(5,1),
  shoulders_cm numeric(5,1),
  arm_left_cm numeric(5,1),
  arm_right_cm numeric(5,1),
  forearm_left_cm numeric(5,1),
  forearm_right_cm numeric(5,1),
  thigh_left_cm numeric(5,1),
  thigh_right_cm numeric(5,1),
  calf_left_cm numeric(5,1),
  calf_right_cm numeric(5,1),
  neck_cm numeric(5,1),
  custom jsonb not null default '{}'::jsonb,   -- medidas personalizadas
  note text,
  created_at timestamptz not null default now()
);
create index if not exists measurements_user_date_idx on public.measurements(user_id, measured_at desc);

create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  taken_at date not null default current_date,
  category text not null check (category in ('front','back','left_profile','right_profile','pose','free','other')),
  storage_path text not null,                  -- ruta en bucket 'photos'
  note text,
  created_at timestamptz not null default now()
);
create index if not exists photos_user_date_idx on public.photos(user_id, taken_at desc);

create table if not exists public.sleep_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  sleep_date date not null default current_date,
  duration_hours numeric(4,2),
  quality smallint check (quality between 1 and 5),
  note text,
  created_at timestamptz not null default now()
);
create index if not exists sleep_user_date_idx on public.sleep_logs(user_id, sleep_date desc);

create table if not exists public.recovery_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  recovery_date date not null default current_date,
  resting_hr smallint,
  hrv_ms numeric(6,1),
  fatigue smallint check (fatigue between 1 and 5),
  stress smallint check (stress between 1 and 5),
  soreness smallint check (soreness between 1 and 5),
  motivation smallint check (motivation between 1 and 5),
  perceived_recovery smallint check (perceived_recovery between 1 and 5),
  performance smallint check (performance between 1 and 5),
  note text,
  created_at timestamptz not null default now()
);
create index if not exists recovery_user_date_idx on public.recovery_logs(user_id, recovery_date desc);

create table if not exists public.cardio_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  cardio_date date not null default current_date,
  activity text not null,                       -- cinta, bicicleta, elíptica…
  duration_min numeric(6,1),
  distance_km numeric(6,2),
  avg_hr smallint,
  estimated_kcal numeric(7,1),                    -- SIEMPRE marcado como estimado
  is_estimate boolean not null default true,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists cardio_user_date_idx on public.cardio_logs(user_id, cardio_date desc);

create table if not exists public.steps_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  step_date date not null default current_date,
  steps integer not null check (steps >= 0),
  source text,
  created_at timestamptz not null default now(),
  unique (user_id, step_date)
);

-- ----------------------------------------------------------------------------
-- 4. Nutrición
-- ----------------------------------------------------------------------------
create table if not exists public.foods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,  -- null = biblioteca global
  name text not null,
  brand text,
  per_100g jsonb not null,        -- {kcal, protein_g, carbs_g, fat_g, fiber_g, sodium_mg, potassium_mg}
  state_at_100g text check (state_at_100g in ('raw','cooked','dry')),
  category text,
  created_at timestamptz not null default now(),
  unique (user_id, name, brand)
);
create index if not exists foods_user_idx on public.foods(user_id);

create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  ingredients jsonb not null,      -- [{food_id, grams, state}]
  totals_per_100g jsonb,          -- calculado, cacheado
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.meal_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  meals jsonb not null,           -- [{meal, items:[{food_id|recipe_id, grams}]}]
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.nutrition_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  logged_at date not null default current_date,
  meal text not null check (meal in ('breakfast','mid_morning','lunch','snack','dinner','late','other')),
  food_id uuid references public.foods(id),
  recipe_id uuid references public.recipes(id),
  grams numeric(8,1) not null check (grams > 0),
  grams_state text check (grams_state in ('raw','cooked','dry')),
  -- macros resueltos en servidor al guardar (inmutables después)
  kcal numeric(7,1) not null,
  protein_g numeric(6,1) not null,
  carbs_g numeric(6,1) not null,
  fat_g numeric(6,1) not null,
  fiber_g numeric(6,1),
  sodium_mg numeric(7,1),
  potassium_mg numeric(7,1),
  note text,
  created_at timestamptz not null default now()
);
create index if not exists nutrition_user_date_idx on public.nutrition_logs(user_id, logged_at desc);

create table if not exists public.water_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  water_date date not null default current_date,
  ml integer not null check (ml >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, water_date)
);

-- ----------------------------------------------------------------------------
-- 5. Entrenamiento
-- ----------------------------------------------------------------------------
create table if not exists public.exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,  -- null = biblioteca global
  name text not null,
  primary_muscle text not null,
  secondary_muscles text[] not null default '{}',
  equipment text,
  movement_type text check (movement_type in ('push','pull','squat','hinge','carry','isolation','cardio','other')),
  technique text,
  variants text[] not null default '{}',
  media_path text,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);
create index if not exists exercises_user_idx on public.exercises(user_id);
create index if not exists exercises_muscle_idx on public.exercises(primary_muscle);

create table if not exists public.routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  split_type text check (split_type in ('ppl','arnold','upper_lower','full_body','custom')),
  phase_id uuid,                              -- FK añadida abajo (phases se crea después)
  is_active boolean not null default false,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.routine_exercises (
  id uuid primary key default gen_random_uuid(),
  routine_id uuid not null references public.routines(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id),
  day_name text,                                 -- 'Push A', 'Leg 1'…
  day_order smallint,
  order_index smallint not null default 0,
  target_sets smallint,
  target_reps text,                                -- '8-12'
  target_rir smallint,
  note text
);
create index if not exists routine_ex_routine_idx on public.routine_exercises(routine_id, day_order, order_index);

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  routine_id uuid references public.routines(id),
  routine_exercise_snapshot jsonb,               -- foto del plan al iniciar
  session_date date not null default current_date,
  started_at timestamptz,
  finished_at timestamptz,
  duration_min numeric(6,1),
  note text,
  status text not null default 'in_progress' check (status in ('in_progress','completed','abandoned')),
  created_at timestamptz not null default now()
);
create index if not exists sessions_user_date_idx on public.sessions(user_id, session_date desc);

create table if not exists public.session_sets (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id),
  set_number smallint not null,
  reps smallint,
  weight_kg numeric(6,2),
  rir smallint,
  rpe numeric(3,1),
  rest_seconds smallint,
  tempo text,
  technique text,
  is_warmup boolean not null default false,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists sets_session_idx on public.session_sets(session_id);
create index if not exists sets_exercise_idx on public.session_sets(user_id, exercise_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 6. Salud (privado; consentimiento para IA)
-- ----------------------------------------------------------------------------
create table if not exists public.lab_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tested_at date not null default current_date,
  category text not null,                    -- hemograma, renal, hepático, lipídico…
  parameter text not null,
  value numeric,
  unit text,
  ref_low numeric,
  ref_high numeric,
  lab text,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists lab_user_date_idx on public.lab_results(user_id, tested_at desc);

create table if not exists public.blood_pressure_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  measured_at timestamptz not null default now(),
  systolic smallint,
  diastolic smallint,
  heart_rate smallint,
  note text,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 7. Planificación anual, informes, diario, IA
-- ----------------------------------------------------------------------------
create table if not exists public.phases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  phase_type text not null check (phase_type in ('bulking','cutting','maintenance','comp_prep','deload','other')),
  start_date date not null,
  end_date date,
  target_weight_kg numeric(5,2),
  target_kcal integer,
  target_protein_g integer,
  target_carbs_g integer,
  target_fat_g integer,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.routines
  drop constraint if exists routines_phase_id_fkey,
  add constraint routines_phase_id_fkey foreign key (phase_id) references public.phases(id) on delete set null;

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  period_type text not null check (period_type in ('daily','weekly','monthly','quarterly','annual','custom')),
  period_start date not null,
  period_end date not null,
  content jsonb not null,                  -- estructura del informe
  generated_by text not null default 'user' check (generated_by in ('user','ai')),
  accepted boolean,                          -- NULL = pendiente de revisión
  created_at timestamptz not null default now()
);
create index if not exists reports_user_period_idx on public.reports(user_id, period_start desc);

create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_date date not null default current_date,
  physical_state text,
  mood smallint check (mood between 1 and 5),
  content text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, entry_date)
);

create table if not exists public.preferences (
  user_id uuid not null references auth.users(id) on delete cascade,
  key text not null,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('weight','meal','training','hydration','measurement','weekly_review','monthly_report','goal_alert','anomaly')),
  schedule jsonb not null,                 -- {times:[], days:[], interval}
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant','system')),
  content text not null,
  model text,
  created_at timestamptz not null default now()
);
create index if not exists ai_conv_user_idx on public.ai_conversations(user_id, created_at);

create table if not exists public.ai_interactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  purpose text not null,                   -- coach, weekly_review, diet, training
  model text,
  prompt_tokens integer,
  completion_tokens integer,
  cost_usd numeric(10,6),
  created_at timestamptz not null default now()
);

create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_user_idx on public.audit_events(user_id, created_at desc);

-- ----------------------------------------------------------------------------
-- Triggers updated_at
-- ----------------------------------------------------------------------------
do $$
declare t text;
begin
  for t in select unnest(array['profiles','goals','recipes','meal_templates','routines','phases','journal_entries','preferences'])
  loop
    execute format('drop trigger if exists trg_updated_at_%s on public.%I;', t, t);
    execute format('create trigger trg_updated_at_%s before update on public.%I for each row execute function set_updated_at();', t, t);
  end loop;
end $$;

-- ----------------------------------------------------------------------------
-- RLS: activar y policy "owner only" en todas las tablas
-- ----------------------------------------------------------------------------
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public'
  loop
    execute format('alter table public.%I enable row level security;', t);
    execute format('drop policy if exists owner_all on public.%I;', t);
    execute format($p$create policy owner_all on public.%I
      for all using (auth.uid() = user_id) with check (auth.uid() = user_id);$p$, t);
  end loop;
end $$;

-- Biblioteca global: solo las filas con user_id NULL (semilla) son visibles
-- para cualquier autenticado. Los ejercicios/alimentos personalizados de un
-- usuario quedan protegidos por la policy owner_all (auth.uid() = user_id).
drop policy if exists library_read on public.exercises;
create policy library_read on public.exercises
  for select using (user_id is null);
drop policy if exists library_read on public.foods;
create policy library_read on public.foods
  for select using (user_id is null);

-- ----------------------------------------------------------------------------
-- Storage: bucket de fotos privadas
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('photos', 'photos', false)
on conflict (id) do nothing;

drop policy if exists "photos_owner" on storage.objects;
create policy "photos_owner" on storage.objects
  for all using (bucket_id = 'photos' and auth.uid()::text = (storage.foldername(name))[1])
  with check (bucket_id = 'photos' and auth.uid()::text = (storage.foldername(name))[1]);

-- ----------------------------------------------------------------------------
-- Trigger: crear perfil vacío al registrarse
-- ----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (user_id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)))
  on conflict (user_id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();