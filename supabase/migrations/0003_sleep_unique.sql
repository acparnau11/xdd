-- ============================================================================
-- Migración 0003: convención "un registro por día" a nivel de esquema
-- Ejecutar en SQL Editor después de 0002_grants.sql
-- ============================================================================

-- Sueño: un registro por usuario por día
create unique index if not exists sleep_user_date_uidx
  on public.sleep_logs(user_id, sleep_date);

-- Recuperación: un registro por usuario por día
create unique index if not exists recovery_user_date_uidx
  on public.recovery_logs(user_id, recovery_date);