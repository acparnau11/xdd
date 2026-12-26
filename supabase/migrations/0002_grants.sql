-- ============================================================================
-- Migración 0002: permisos (GRANT) para los roles de Supabase
-- Ejecutar en SQL Editor DESPUÉS de 0001_schema.sql
--
-- Contexto: las tablas se crearon sin los GRANT por defecto hacia los roles
-- anon (clave publishable) y service_role (clave secreta). Sin esto, las
-- consultas devuelven 401/403 "permission denied".
--
-- Seguridad: GRANT NO debilita nada — el acceso a filas sigue controlado por las
-- políticas RLS (auth.uid() = user_id) activadas en 0001. El rol anon sin
-- sesión solo verá tablas vacías; authenticated solo verá sus filas.
-- ============================================================================

-- Uso del esquema public
grant usage on schema public to anon, authenticated, service_role;

-- Permisos sobre todas las tablas existentes
grant select, insert, update, delete on all tables in schema public to anon, authenticated, service_role;

-- Permisos sobre secuencias (si se crean)
grant all on all sequences in schema public to anon, authenticated, service_role;

-- Permisos por defecto: futuras tablas/secuencias creadas en public
-- quedarán automáticamente granteadas (evita que esto vuelva a pasar).
alter default privileges in schema public
  grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public
  grant all on sequences to anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- Verificación rápida (opcional): debe devolver una fila por tabla con
-- rls_enabled = true
-- ----------------------------------------------------------------------------
-- select relname, relrowsecurity from pg_class
-- where relnamespace = 'public'::regnamespace and relkind = 'r'
-- order by relname;