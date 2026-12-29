-- =============================================================================
-- AA-3D-EXP-001 — FASE 02B-R1: Isolated PostgreSQL 15 Schema, Seed & RLS Harness
-- File: tests/sql/verify_aa_3d_exp_001_migrations_and_rls.sql
-- Purpose: Mirror exact production tables, constraints, SECURITY DEFINER helpers,
--          Session Guard (RESTRICTIVE), and 8+1 non-superuser personas to verify:
--            - Migration 1 (COR-03 RLS hardening)
--            - Migration 2 (COR-02/COR-06 catalog + 27 verbatim annotations)
--            - Idempotency (double application)
--            - Controlled Promotion (draft -> active)
--            - Non-destructive Rollback (status = 'archived', ZERO DELETE)
-- Invoked by: scripts/verify-aa-3d-exp-001-migrations-pg15.sh
-- Note: Use \set phase setup|assert_phase_a|assert_phase_b|assert_phase_c
-- =============================================================================

\if :{?phase}
\else
  \set phase setup
\endif

SELECT (:'phase' = 'setup') AS is_setup \gset
SELECT (:'phase' = 'assert_phase_a') AS is_phase_a \gset
SELECT (:'phase' = 'seed_fk_after_promotion') AS is_seed_fk \gset
SELECT (:'phase' = 'assert_phase_b') AS is_phase_b \gset
SELECT (:'phase' = 'assert_phase_c') AS is_phase_c \gset
SELECT (:'phase' = 'assert_phase_d_e1r') AS is_phase_d_e1r \gset

\if :is_setup
-- ---------------------------------------------------------------------------
-- 1. Extensions, Schemas & Roles (non-superuser NOBYPASSRLS)
-- ---------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SCHEMA IF NOT EXISTS auth;
CREATE SCHEMA IF NOT EXISTS private;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    CREATE ROLE service_role NOLOGIN BYPASSRLS;
  END IF;
END
$$;

-- Supabase-compatible auth helpers reading PostgREST-style GUCs
CREATE TABLE IF NOT EXISTS auth.users (
  id uuid PRIMARY KEY,
  email text UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS auth.sessions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  not_after timestamptz NULL
);

CREATE OR REPLACE FUNCTION auth.jwt()
RETURNS jsonb
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(NULLIF(current_setting('request.jwt.claims', true), ''), '{}')::jsonb;
$$;

CREATE OR REPLACE FUNCTION auth.uid()
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(auth.jwt() ->> 'sub', '')::uuid;
$$;

CREATE OR REPLACE FUNCTION auth.role()
RETURNS text
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(NULLIF(auth.jwt() ->> 'role', ''), current_user);
$$;

-- ---------------------------------------------------------------------------
-- 2. Mirror exact production tables & constraints
-- ---------------------------------------------------------------------------
CREATE TABLE public.institutions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  country text,
  city text,
  active boolean NOT NULL DEFAULT true,
  contracted_capacity integer NOT NULL DEFAULT 0,
  active_students integer NOT NULL DEFAULT 0,
  price_per_student numeric NOT NULL DEFAULT 0,
  contract_status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid REFERENCES public.institutions(id) ON DELETE SET NULL,
  name text NOT NULL,
  email text UNIQUE NOT NULL,
  role text NOT NULL CHECK (role = ANY (ARRAY['student','teacher','coordinator','rector','institution_admin','admin','super_admin'])),
  status text NOT NULL DEFAULT 'active',
  avatar_url text,
  last_login timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  license_tier text DEFAULT 'student',
  session_guard_enabled boolean DEFAULT true
);

CREATE TABLE public.user_active_sessions (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id uuid NOT NULL,
  device_fingerprint text,
  ip_address text,
  status text NOT NULL DEFAULT 'active' CHECK (status = ANY (ARRAY['active','released','expired','revoked','displaced'])),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_active_at timestamptz NOT NULL DEFAULT now(),
  last_transfer_at timestamptz,
  transfer_count_today integer NOT NULL DEFAULT 0,
  transfers_reset_date date NOT NULL DEFAULT CURRENT_DATE,
  revoked_reason text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_qualified_activity_at timestamptz NOT NULL DEFAULT now(),
  last_presence_check_at timestamptz NOT NULL DEFAULT now(),
  inactivity_timeout_minutes integer NOT NULL DEFAULT 60 CHECK (inactivity_timeout_minutes = 60),
  last_activity_type text,
  released_at timestamptz,
  expired_at timestamptz,
  revoked_at timestamptz
);

CREATE TABLE public.models_3d (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid REFERENCES public.institutions(id) ON DELETE CASCADE,
  title text NOT NULL,
  slug text NOT NULL,
  anatomical_system text,
  anatomical_region text,
  sketchfab_url text,
  embed_url text,
  difficulty_level text,
  tags jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'available',
  thumbnail_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (institution_id, slug)
);

CREATE TABLE public.model_annotations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id uuid NOT NULL REFERENCES public.models_3d(id) ON DELETE CASCADE,
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  sketchfab_uid text NOT NULL,
  annotation_uid text,
  annotation_index integer NOT NULL CHECK (annotation_index >= 0),
  title text NOT NULL,
  description text,
  eye jsonb,
  target jsonb,
  position jsonb,
  images jsonb NOT NULL DEFAULT '[]'::jsonb,
  raw_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  source text NOT NULL DEFAULT 'sketchfab',
  synced_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (model_id, annotation_index)
);

CREATE TABLE public.atlas_models (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE,
  title text NOT NULL,
  description text,
  anatomical_system text,
  anatomical_region text,
  difficulty_level text,
  estimated_time integer,
  status text NOT NULL DEFAULT 'draft' CHECK (status = ANY (ARRAY['draft','published','archived'])),
  viewer_type text NOT NULL DEFAULT 'atlas-native',
  sketchfab_url text,
  institution_availability jsonb DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  archived_at timestamptz,
  deleted_at timestamptz,
  deleted_by uuid
);

CREATE TABLE public.atlas_model_annotations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id uuid NOT NULL REFERENCES public.atlas_models(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  position jsonb NOT NULL,
  camera_position jsonb NOT NULL,
  target jsonb NOT NULL,
  sort_order integer DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE public.viewer_learning_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  model_id text,
  session_start timestamptz NOT NULL DEFAULT now(),
  session_end timestamptz,
  duration_seconds integer NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  interactions_count integer NOT NULL DEFAULT 0 CHECK (interactions_count >= 0),
  annotations_opened integer NOT NULL DEFAULT 0 CHECK (annotations_opened >= 0),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  client_session_id uuid,
  scope text NOT NULL DEFAULT 'viewer',
  last_heartbeat_at timestamptz NOT NULL DEFAULT now(),
  active_seconds integer NOT NULL DEFAULT 0,
  idle_seconds integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'active',
  ended_reason text,
  CHECK (session_end IS NULL OR session_end >= session_start)
);

CREATE TABLE public.model_access_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.users(id) ON DELETE CASCADE,
  institution_id uuid REFERENCES public.institutions(id) ON DELETE CASCADE,
  model_id uuid REFERENCES public.models_3d(id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  duration_minutes integer,
  interactions_count integer NOT NULL DEFAULT 0,
  annotations_opened integer NOT NULL DEFAULT 0,
  device_type text,
  action text DEFAULT 'view',
  duration_seconds numeric DEFAULT 0,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- ---------------------------------------------------------------------------
-- 3. Verbatim production SECURITY DEFINER functions & Session Guard clock
-- ---------------------------------------------------------------------------
CREATE TABLE private.session_guard_test_clock (
  id integer PRIMARY KEY,
  override_now timestamptz
);

CREATE OR REPLACE FUNCTION private.current_user_status()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  select status from public.users where id = (select auth.uid())
$function$;

CREATE OR REPLACE FUNCTION private.current_user_institution_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  select institution_id from public.users where id = (select auth.uid())
$function$;

CREATE OR REPLACE FUNCTION private.current_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  select role from public.users where id = (select auth.uid())
$function$;

CREATE OR REPLACE FUNCTION public.session_guard_now()
RETURNS timestamptz
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'private', 'public', 'pg_temp'
AS $function$
  SELECT COALESCE(
    (SELECT override_now FROM private.session_guard_test_clock WHERE id = 1),
    now()
  );
$function$;

CREATE OR REPLACE FUNCTION public.is_current_jwt_session_active()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
DECLARE
  v_caller_role text;
  v_user_id uuid;
  v_jwt_session_id uuid;
  v_user_status text;
  v_guard_enabled boolean;
  v_session_row public.user_active_sessions%ROWTYPE;
  v_now timestamptz;
BEGIN
  v_caller_role := auth.role();
  IF v_caller_role = 'service_role' THEN
    RETURN true;
  END IF;

  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN false;
  END IF;

  SELECT status, COALESCE(session_guard_enabled, true)
  INTO v_user_status, v_guard_enabled
  FROM public.users
  WHERE id = v_user_id;

  IF v_user_status IS NOT NULL AND NOT (lower(v_user_status) = ANY(ARRAY['active', 'ativo'])) THEN
    RETURN false;
  END IF;

  IF COALESCE(v_guard_enabled, true) IS FALSE THEN
    RETURN true;
  END IF;

  v_jwt_session_id := NULLIF(auth.jwt() ->> 'session_id', '')::uuid;
  IF v_jwt_session_id IS NULL THEN
    RETURN false;
  END IF;

  SELECT * INTO v_session_row
  FROM public.user_active_sessions
  WHERE user_id = v_user_id;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF v_session_row.session_id <> v_jwt_session_id THEN
    RETURN false;
  END IF;

  IF v_session_row.status <> 'active' THEN
    RETURN false;
  END IF;

  v_now := public.session_guard_now();
  IF v_now >= (v_session_row.last_qualified_activity_at + interval '60 minutes') THEN
    RETURN false;
  END IF;

  RETURN true;
END;
$function$;

GRANT USAGE ON SCHEMA public, auth, private TO authenticated, anon;
GRANT EXECUTE ON FUNCTION auth.jwt(), auth.uid(), auth.role() TO authenticated, anon;
GRANT EXECUTE ON FUNCTION private.current_user_status(), private.current_user_institution_id(), private.current_user_role() TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.session_guard_now(), public.is_current_jwt_session_active() TO authenticated, anon;
GRANT SELECT ON public.models_3d, public.model_annotations, public.atlas_models, public.atlas_model_annotations TO authenticated, anon;

-- Enable RLS and pre-COR-03 baseline policies (to verify migration cleanly replaces them)
ALTER TABLE public.models_3d ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.model_annotations ENABLE ROW LEVEL SECURITY;

CREATE POLICY models_3d_select_by_tenant ON public.models_3d FOR SELECT TO authenticated USING (true);
CREATE POLICY model_annotations_select_same_institution ON public.model_annotations FOR SELECT TO authenticated USING (true);
CREATE POLICY session_guard_enforce_active_jwt_session ON public.models_3d AS RESTRICTIVE FOR ALL TO authenticated
  USING (is_current_jwt_session_active()) WITH CHECK (is_current_jwt_session_active());
CREATE POLICY session_guard_enforce_active_jwt_session ON public.model_annotations AS RESTRICTIVE FOR ALL TO authenticated
  USING (is_current_jwt_session_active()) WITH CHECK (is_current_jwt_session_active());

-- ---------------------------------------------------------------------------
-- 4. Seed baseline institutions, 2 active models, 20 annotations, legacy session, 8 personas
-- ---------------------------------------------------------------------------
INSERT INTO public.institutions (id, name, slug) VALUES
  ('11111111-1111-1111-1111-111111111111', 'Institution A', 'inst-a'),
  ('22222222-2222-2222-2222-222222222222', 'Institution B', 'inst-b');

-- 2 baseline active models (mirroring production pre-migration state)
INSERT INTO public.models_3d (id, institution_id, title, slug, anatomical_system, anatomical_region, sketchfab_url, embed_url, difficulty_level, status) VALUES
  ('035701b7-a49f-4f3f-a0fc-b335675745be', '11111111-1111-1111-1111-111111111111', 'Corte Sagital do Crânio Humano — Modelo Superficial 3D', 'corte-sagital-cranio-humano-superficial', 'Sistema Nervoso Central', 'Cabeça e Pescoço', 'https://sketchfab.com/3d-models/0145e302fd94453c8f7fb2817e45060e', 'https://sketchfab.com/models/0145e302fd94453c8f7fb2817e45060e/embed', 'basic', 'active'),
  ('045701b7-a49f-4f3f-a0fc-b335675745bf', '11111111-1111-1111-1111-111111111111', 'Coração Humano — Modelo Superficial 3D', 'coracao-humano-superficial', 'Sistema Cardiovascular', 'Tórax', 'https://sketchfab.com/3d-models/d527b406b0dc430e888d0d016c02528a', 'https://sketchfab.com/models/d527b406b0dc430e888d0d016c02528a/embed', 'basic', 'active');

-- 20 baseline annotations (10 crânio + 10 coração)
INSERT INTO public.model_annotations (model_id, institution_id, sketchfab_uid, annotation_index, title, description)
SELECT '035701b7-a49f-4f3f-a0fc-b335675745be', '11111111-1111-1111-1111-111111111111', '0145e302fd94453c8f7fb2817e45060e', g, 'Skull Marker ' || g, 'Baseline skull marker'
FROM generate_series(0, 9) AS g;

INSERT INTO public.model_annotations (model_id, institution_id, sketchfab_uid, annotation_index, title, description)
SELECT '045701b7-a49f-4f3f-a0fc-b335675745bf', '11111111-1111-1111-1111-111111111111', 'd527b406b0dc430e888d0d016c02528a', g, 'Heart Marker ' || g, 'Baseline heart marker'
FROM generate_series(0, 9) AS g;

-- 8 test personas
INSERT INTO auth.users (id, email) VALUES
  ('a0000000-0000-4000-8000-000000000001', 'super_admin@test.local'),
  ('a0000000-0000-4000-8000-000000000002', 'student_a@test.local'),
  ('a0000000-0000-4000-8000-000000000003', 'teacher_a@test.local'),
  ('a0000000-0000-4000-8000-000000000004', 'admin_a@test.local'),
  ('a0000000-0000-4000-8000-000000000005', 'student_b@test.local'),
  ('a0000000-0000-4000-8000-000000000006', 'no_inst@test.local'),
  ('a0000000-0000-4000-8000-000000000007', 'revoked@test.local'),
  ('a0000000-0000-4000-8000-000000000008', 'expired61m@test.local');

INSERT INTO public.users (id, institution_id, name, email, role, status, session_guard_enabled) VALUES
  ('a0000000-0000-4000-8000-000000000001', '11111111-1111-1111-1111-111111111111', 'Super Admin', 'super_admin@test.local', 'super_admin', 'active', true),
  ('a0000000-0000-4000-8000-000000000002', '11111111-1111-1111-1111-111111111111', 'Student A', 'student_a@test.local', 'student', 'active', true),
  ('a0000000-0000-4000-8000-000000000003', '11111111-1111-1111-1111-111111111111', 'Teacher A', 'teacher_a@test.local', 'teacher', 'active', true),
  ('a0000000-0000-4000-8000-000000000004', '11111111-1111-1111-1111-111111111111', 'Admin A', 'admin_a@test.local', 'institution_admin', 'active', true),
  ('a0000000-0000-4000-8000-000000000005', '22222222-2222-2222-2222-222222222222', 'Student B', 'student_b@test.local', 'student', 'active', true),
  ('a0000000-0000-4000-8000-000000000006', NULL, 'No Inst User', 'no_inst@test.local', 'student', 'active', true),
  ('a0000000-0000-4000-8000-000000000007', '11111111-1111-1111-1111-111111111111', 'Revoked Student', 'revoked@test.local', 'student', 'active', true),
  ('a0000000-0000-4000-8000-000000000008', '11111111-1111-1111-1111-111111111111', 'Expired Student', 'expired61m@test.local', 'student', 'active', true);

INSERT INTO auth.sessions (id, user_id, created_at, updated_at, not_after) VALUES
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', now(), now(), NULL),
  ('b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000002', now(), now(), NULL),
  ('b0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000003', now(), now(), NULL),
  ('b0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000004', now(), now(), NULL),
  ('b0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000005', now(), now(), NULL),
  ('b0000000-0000-4000-8000-000000000006', 'a0000000-0000-4000-8000-000000000006', now(), now(), NULL),
  ('b0000000-0000-4000-8000-000000000008', 'a0000000-0000-4000-8000-000000000008', now(), now(), NULL);

INSERT INTO public.user_active_sessions (user_id, session_id, status, last_qualified_activity_at) VALUES
  ('a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'active', now()),
  ('a0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000002', 'active', now()),
  ('a0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000003', 'active', now()),
  ('a0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000004', 'active', now()),
  ('a0000000-0000-4000-8000-000000000005', 'b0000000-0000-4000-8000-000000000005', 'active', now()),
  ('a0000000-0000-4000-8000-000000000006', 'b0000000-0000-4000-8000-000000000006', 'active', now()),
  ('a0000000-0000-4000-8000-000000000007', 'b0000000-0000-4000-8000-000000000007', 'revoked', now()),
  ('a0000000-0000-4000-8000-000000000008', 'b0000000-0000-4000-8000-000000000008', 'active', now() - interval '61 minutes');

-- Legacy academic history row referencing feminine reproductive model slug
INSERT INTO public.viewer_learning_sessions (id, user_id, institution_id, model_id, scope, duration_seconds, active_seconds, status) VALUES
  ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002', '11111111-1111-1111-1111-111111111111', 'corte-sagital-sistema-reprodutor-feminino', 'viewer', 420, 420, 'completed');

-- Helper assertion procedure for non-superuser persona checks
CREATE OR REPLACE PROCEDURE public.assert_persona_visibility(
  p_label text,
  p_pg_role text,
  p_sub uuid,
  p_session_id uuid,
  p_expected_models integer,
  p_expected_annotations integer
)
LANGUAGE plpgsql
AS $$
DECLARE
  v_models integer;
  v_annotations integer;
  v_claims text;
BEGIN
  IF p_pg_role = 'anon' THEN
    v_claims := '{"role":"anon"}';
  ELSE
    v_claims := json_build_object(
      'role', 'authenticated',
      'sub', p_sub::text,
      'session_id', p_session_id::text
    )::text;
  END IF;

  PERFORM set_config('request.jwt.claims', v_claims, true);
  EXECUTE format('SET LOCAL ROLE %I', p_pg_role);

  SELECT count(*) INTO v_models FROM public.models_3d;
  SELECT count(*) INTO v_annotations FROM public.model_annotations;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);

  IF v_models <> p_expected_models OR v_annotations <> p_expected_annotations THEN
    RAISE EXCEPTION 'RLS ASSERT FAILED for %: expected (models=%, annotations=%) got (models=%, annotations=%)',
      p_label, p_expected_models, p_expected_annotations, v_models, v_annotations;
  END IF;

  RAISE NOTICE 'PASS [RLS] % -> models=%, annotations=%', p_label, v_models, v_annotations;
END;
$$;
\endif

\if :is_phase_a
-- ---------------------------------------------------------------------------
-- PHASE A: Post Migration 1 + Migration 2 (and double-apply idempotency)
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_total_models integer;
  v_active_models integer;
  v_draft_models integer;
  v_total_annotations integer;
  v_dupes integer;
  v_legacy_count integer;
  v_est_bad_tags integer;
BEGIN
  SELECT count(*) INTO v_total_models FROM public.models_3d;
  SELECT count(*) INTO v_active_models FROM public.models_3d WHERE status = 'active';
  SELECT count(*) INTO v_draft_models FROM public.models_3d WHERE status = 'draft';
  SELECT count(*) INTO v_total_annotations FROM public.model_annotations;
  SELECT count(*) INTO v_dupes FROM (
    SELECT model_id, annotation_index FROM public.model_annotations GROUP BY 1, 2 HAVING count(*) > 1
  ) d;
  SELECT count(*) INTO v_legacy_count FROM public.viewer_learning_sessions
  WHERE id = 'c0000000-0000-4000-8000-000000000001'
    AND model_id = 'corte-sagital-sistema-reprodutor-feminino';
  SELECT count(*) INTO v_est_bad_tags FROM public.models_3d m, jsonb_array_elements_text(m.tags) t
  WHERE m.slug = 'esterno-humano-3d' AND lower(t) IN ('l3','spine','lumbar','vertebra');

  IF v_total_models <> 5 OR v_active_models <> 3 OR v_draft_models <> 2 THEN
    RAISE EXCEPTION 'Phase A model counts mismatch: total=%, active=%, draft=%', v_total_models, v_active_models, v_draft_models;
  END IF;
  IF v_total_annotations <> 47 THEN
    RAISE EXCEPTION 'Phase A annotations mismatch: expected 47, got %', v_total_annotations;
  END IF;
  IF v_dupes <> 0 THEN
    RAISE EXCEPTION 'Phase A duplicate annotations detected: %', v_dupes;
  END IF;
  IF v_legacy_count <> 1 THEN
    RAISE EXCEPTION 'Phase A legacy viewer_learning_sessions row missing!';
  END IF;
  IF v_est_bad_tags <> 0 THEN
    RAISE EXCEPTION 'Phase A bad tags found on Esterno: %', v_est_bad_tags;
  END IF;

  -- Confirm verbatim original Spanish spellings preserved
  IF NOT EXISTS (SELECT 1 FROM public.model_annotations WHERE title = 'Primeira escotadura costal derecha') THEN
    RAISE EXCEPTION 'Phase A missing verbatim Esterno [5] annotation!';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.model_annotations WHERE title = 'Apófisis acessoria izquierda') THEN
    RAISE EXCEPTION 'Phase A missing verbatim L3 [3] annotation!';
  END IF;

  -- Confirm RESTRICTIVE Session Guard policies exist
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'models_3d'
      AND policyname = 'session_guard_enforce_active_jwt_session' AND permissive = 'RESTRICTIVE'
  ) THEN
    RAISE EXCEPTION 'Phase A missing RESTRICTIVE session guard on models_3d!';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'model_annotations'
      AND policyname = 'session_guard_enforce_active_jwt_session' AND permissive = 'RESTRICTIVE'
  ) THEN
    RAISE EXCEPTION 'Phase A missing RESTRICTIVE session guard on model_annotations!';
  END IF;

  RAISE NOTICE 'PASS [PHASE A] schema/counts/idempotency/verbatim/tags/legacy/guard OK (models=5 [3 active, 2 draft], annotations=47)';
END;
$$;

BEGIN;
CALL public.assert_persona_visibility('PhaseA super_admin', 'authenticated', 'a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 5, 47);
CALL public.assert_persona_visibility('PhaseA student_inst_a', 'authenticated', 'a0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000002', 3, 20);
CALL public.assert_persona_visibility('PhaseA teacher_inst_a', 'authenticated', 'a0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000003', 3, 20);
CALL public.assert_persona_visibility('PhaseA admin_inst_a', 'authenticated', 'a0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000004', 3, 20);
CALL public.assert_persona_visibility('PhaseA student_inst_b', 'authenticated', 'a0000000-0000-4000-8000-000000000005', 'b0000000-0000-4000-8000-000000000005', 0, 0);
CALL public.assert_persona_visibility('PhaseA user_no_inst', 'authenticated', 'a0000000-0000-4000-8000-000000000006', 'b0000000-0000-4000-8000-000000000006', 0, 0);
CALL public.assert_persona_visibility('PhaseA student_revoked_session', 'authenticated', 'a0000000-0000-4000-8000-000000000007', 'b0000000-0000-4000-8000-000000000007', 0, 0);
CALL public.assert_persona_visibility('PhaseA student_expired_session_61m', 'authenticated', 'a0000000-0000-4000-8000-000000000008', 'b0000000-0000-4000-8000-000000000008', 0, 0);
CALL public.assert_persona_visibility('PhaseA anon', 'anon', NULL, NULL, 0, 0);
COMMIT;
\endif

\if :is_seed_fk
-- Insert FK row in model_access_logs pointing to promoted Esterno model
INSERT INTO public.model_access_logs (id, user_id, institution_id, model_id, action, duration_seconds)
SELECT 'd0000000-0000-4000-8000-000000000001',
       'a0000000-0000-4000-8000-000000000002',
       '11111111-1111-1111-1111-111111111111',
       m.id,
       'view',
       180
FROM public.models_3d m
WHERE m.institution_id = '11111111-1111-1111-1111-111111111111'
  AND m.slug = 'esterno-humano-3d';
\endif

\if :is_phase_b
-- ---------------------------------------------------------------------------
-- PHASE B: Post Controlled Promotion (draft -> active)
-- ---------------------------------------------------------------------------
BEGIN;
CALL public.assert_persona_visibility('PhaseB super_admin', 'authenticated', 'a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 5, 47);
CALL public.assert_persona_visibility('PhaseB student_inst_a', 'authenticated', 'a0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000002', 5, 47);
CALL public.assert_persona_visibility('PhaseB teacher_inst_a', 'authenticated', 'a0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000003', 5, 47);
CALL public.assert_persona_visibility('PhaseB admin_inst_a', 'authenticated', 'a0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000004', 5, 47);
CALL public.assert_persona_visibility('PhaseB student_inst_b', 'authenticated', 'a0000000-0000-4000-8000-000000000005', 'b0000000-0000-4000-8000-000000000005', 0, 0);
CALL public.assert_persona_visibility('PhaseB user_no_inst', 'authenticated', 'a0000000-0000-4000-8000-000000000006', 'b0000000-0000-4000-8000-000000000006', 0, 0);
CALL public.assert_persona_visibility('PhaseB student_revoked_session', 'authenticated', 'a0000000-0000-4000-8000-000000000007', 'b0000000-0000-4000-8000-000000000007', 0, 0);
CALL public.assert_persona_visibility('PhaseB student_expired_session_61m', 'authenticated', 'a0000000-0000-4000-8000-000000000008', 'b0000000-0000-4000-8000-000000000008', 0, 0);
CALL public.assert_persona_visibility('PhaseB anon', 'anon', NULL, NULL, 0, 0);
COMMIT;
\endif

\if :is_phase_c
-- ---------------------------------------------------------------------------
-- PHASE C: Post Non-Destructive Rollback (status = 'archived', ZERO DELETE)
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_models integer;
  v_archived integer;
  v_annotations integer;
  v_fk_logs integer;
  v_legacy_sessions integer;
BEGIN
  SELECT count(*) INTO v_models FROM public.models_3d;
  SELECT count(*) INTO v_archived FROM public.models_3d WHERE status = 'archived' AND slug IN ('esterno-humano-3d','vertebra-lombar-l3-3d');
  SELECT count(*) INTO v_annotations FROM public.model_annotations;
  SELECT count(*) INTO v_fk_logs FROM public.model_access_logs WHERE id = 'd0000000-0000-4000-8000-000000000001';
  SELECT count(*) INTO v_legacy_sessions FROM public.viewer_learning_sessions WHERE id = 'c0000000-0000-4000-8000-000000000001';

  IF v_models <> 5 OR v_archived <> 2 OR v_annotations <> 47 THEN
    RAISE EXCEPTION 'Phase C non-destructive rollback invariant violated: models=%, archived=%, annotations=%', v_models, v_archived, v_annotations;
  END IF;
  IF v_fk_logs <> 1 OR v_legacy_sessions <> 1 THEN
    RAISE EXCEPTION 'Phase C history/FK preservation violated: model_access_logs=%, viewer_learning_sessions=%', v_fk_logs, v_legacy_sessions;
  END IF;

  RAISE NOTICE 'PASS [PHASE C] ZERO DELETE confirmed: models=5 (2 archived), annotations=47, model_access_logs FK=1, viewer_learning_sessions=1';
END;
$$;

BEGIN;
CALL public.assert_persona_visibility('PhaseC super_admin', 'authenticated', 'a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 5, 47);
CALL public.assert_persona_visibility('PhaseC student_inst_a', 'authenticated', 'a0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000002', 3, 20);
CALL public.assert_persona_visibility('PhaseC teacher_inst_a', 'authenticated', 'a0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000003', 3, 20);
CALL public.assert_persona_visibility('PhaseC admin_inst_a', 'authenticated', 'a0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000004', 3, 20);
CALL public.assert_persona_visibility('PhaseC student_inst_b', 'authenticated', 'a0000000-0000-4000-8000-000000000005', 'b0000000-0000-4000-8000-000000000005', 0, 0);
CALL public.assert_persona_visibility('PhaseC user_no_inst', 'authenticated', 'a0000000-0000-4000-8000-000000000006', 'b0000000-0000-4000-8000-000000000006', 0, 0);
CALL public.assert_persona_visibility('PhaseC student_revoked_session', 'authenticated', 'a0000000-0000-4000-8000-000000000007', 'b0000000-0000-4000-8000-000000000007', 0, 0);
CALL public.assert_persona_visibility('PhaseC student_expired_session_61m', 'authenticated', 'a0000000-0000-4000-8000-000000000008', 'b0000000-0000-4000-8000-000000000008', 0, 0);
CALL public.assert_persona_visibility('PhaseC anon', 'anon', NULL, NULL, 0, 0);
COMMIT;
\endif

\if :is_phase_d_e1r
-- ---------------------------------------------------------------------------
-- PHASE D: E1-R Controlled Student Preview (9+ security matrix assertions)
-- ---------------------------------------------------------------------------
-- Restore Esterno & L3 to status='draft' (matching live production pre-activation)
UPDATE public.models_3d
SET status = 'draft'
WHERE institution_id = '11111111-1111-1111-1111-111111111111'
  AND slug IN ('esterno-humano-3d', 'vertebra-lombar-l3-3d');

-- Seed second student in SAME institution (to prove sibling student isolation)
INSERT INTO auth.users (id, email)
VALUES ('a0000000-0000-4000-8000-000000000009', 'student_a_other@test.local')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.users (id, institution_id, name, email, role, status, session_guard_enabled)
VALUES ('a0000000-0000-4000-8000-000000000009', '11111111-1111-1111-1111-111111111111', 'Student A Other', 'student_a_other@test.local', 'student', 'active', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.user_active_sessions (user_id, session_id, status, last_qualified_activity_at)
VALUES ('a0000000-0000-4000-8000-000000000009', 'b0000000-0000-4000-8000-000000000009', 'active', now())
ON CONFLICT (user_id) DO NOTHING;

-- Assign Halisson email alias check persona on student_inst_a (isolated PG15 only)
UPDATE public.users SET email = 'halissonzanchin@aeternumatlas.com'
WHERE id = 'a0000000-0000-4000-8000-000000000002';

-- 1. Verify CHECK constraints block NULL expiry and >48h expiry
DO $$
DECLARE
  v_est_id uuid;
  v_failed boolean;
BEGIN
  SELECT id INTO v_est_id FROM public.models_3d WHERE slug = 'esterno-humano-3d';

  -- (a) NULL expires_at must fail
  v_failed := false;
  BEGIN
    INSERT INTO public.model_preview_grants (user_id, institution_id, model_id, granted_reason, granted_by, expires_at)
    VALUES ('a0000000-0000-4000-8000-000000000002', '11111111-1111-1111-1111-111111111111', v_est_id, 'test-null', 'ci', NULL);
  EXCEPTION WHEN not_null_violation THEN
    v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'E1-R FAIL: NULL expires_at was NOT rejected!'; END IF;

  -- (b) 49-hour expires_at must fail
  v_failed := false;
  BEGIN
    INSERT INTO public.model_preview_grants (user_id, institution_id, model_id, granted_reason, granted_by, expires_at)
    VALUES ('a0000000-0000-4000-8000-000000000002', '11111111-1111-1111-1111-111111111111', v_est_id, 'test-49h', 'ci', now() + interval '49 hours');
  EXCEPTION WHEN check_violation THEN
    v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'E1-R FAIL: >48h expires_at was NOT rejected!'; END IF;

  RAISE NOTICE 'PASS [E1-R] CHECK constraints block NULL and >48h expires_at';
END;
$$;

-- 2. Seed valid server attestation + 2 Halisson 48h grants + 1 independent control grant (teacher_inst_a)
INSERT INTO private.preview_environment_attestation (environment_name, secret_sha256, created_at, expires_at, revoked_at)
VALUES (
  'vercel_preview',
  encode(sha256(convert_to('e1r_ci_test_preview_secret_0123456789abcdef0123456789abcdef', 'UTF8')), 'hex'),
  now(),
  now() + interval '48 hours',
  NULL
)
ON CONFLICT (environment_name) DO UPDATE SET
  secret_sha256 = EXCLUDED.secret_sha256,
  created_at = now(),
  expires_at = EXCLUDED.expires_at,
  revoked_at = NULL;

INSERT INTO public.model_preview_grants (user_id, institution_id, model_id, granted_reason, granted_by, created_at, expires_at)
SELECT 'a0000000-0000-4000-8000-000000000002', '11111111-1111-1111-1111-111111111111', m.id, 'AA-3D-EXP-001-GATE02-E1R', 'ci', now(), now() + interval '48 hours'
FROM public.models_3d m WHERE m.slug IN ('esterno-humano-3d', 'vertebra-lombar-l3-3d');

-- Independent control grant for teacher_inst_a (must NOT be revoked by Halisson revoke)
INSERT INTO public.model_preview_grants (user_id, institution_id, model_id, granted_reason, granted_by, created_at, expires_at)
SELECT 'a0000000-0000-4000-8000-000000000003', '11111111-1111-1111-1111-111111111111', m.id, 'OTHER_USER_CONTROL', 'ci', now(), now() + interval '48 hours'
FROM public.models_3d m WHERE m.slug = 'esterno-humano-3d';

-- Also grant revoked & expired sessions to prove Session Guard still blocks even with valid grant!
INSERT INTO public.model_preview_grants (user_id, institution_id, model_id, granted_reason, granted_by, created_at, expires_at)
SELECT u_id, '11111111-1111-1111-1111-111111111111'::uuid, m.id, 'SESSION_GUARD_TEST', 'ci', now(), now() + interval '48 hours'
FROM (VALUES ('a0000000-0000-4000-8000-000000000007'::uuid), ('a0000000-0000-4000-8000-000000000008'::uuid)) AS u(u_id),
     public.models_3d m WHERE m.slug = 'esterno-humano-3d';

-- 3. Helper for E1-R RPC persona checks
CREATE OR REPLACE PROCEDURE public.assert_e1r_preview_rpc(
  p_label text,
  p_pg_role text,
  p_sub uuid,
  p_session_id uuid,
  p_secret text,
  p_expected_models integer,
  p_expected_est_anns integer,
  p_expected_l3_anns integer
)
LANGUAGE plpgsql
AS $$
DECLARE
  v_est_id uuid;
  v_l3_id uuid;
  v_models integer := 0;
  v_est_anns integer := 0;
  v_l3_anns integer := 0;
  v_claims text;
  v_exec_denied boolean := false;
BEGIN
  SELECT id INTO v_est_id FROM public.models_3d WHERE slug = 'esterno-humano-3d';
  SELECT id INTO v_l3_id FROM public.models_3d WHERE slug = 'vertebra-lombar-l3-3d';

  IF p_pg_role = 'anon' THEN
    v_claims := '{"role":"anon"}';
  ELSE
    v_claims := json_build_object('role', 'authenticated', 'sub', p_sub::text, 'session_id', p_session_id::text)::text;
  END IF;

  PERFORM set_config('request.jwt.claims', v_claims, true);
  EXECUTE format('SET LOCAL ROLE %I', p_pg_role);

  BEGIN
    SELECT count(*) INTO v_models FROM public.get_authorized_preview_models(p_secret);
    SELECT count(*) INTO v_est_anns FROM public.get_authorized_preview_annotations(p_secret, v_est_id);
    SELECT count(*) INTO v_l3_anns FROM public.get_authorized_preview_annotations(p_secret, v_l3_id);
  EXCEPTION WHEN insufficient_privilege THEN
    v_exec_denied := true;
    v_models := 0; v_est_anns := 0; v_l3_anns := 0;
  END;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);

  IF v_models <> p_expected_models OR v_est_anns <> p_expected_est_anns OR v_l3_anns <> p_expected_l3_anns THEN
    RAISE EXCEPTION 'E1-R ASSERT FAILED for %: expected (models=%, est=%, l3=%) got (models=%, est=%, l3=%)',
      p_label, p_expected_models, p_expected_est_anns, p_expected_l3_anns, v_models, v_est_anns, v_l3_anns;
  END IF;

  RAISE NOTICE 'PASS [E1-R] % -> models=%, est_anns=%, l3_anns=%, exec_denied=%', p_label, v_models, v_est_anns, v_l3_anns, v_exec_denied;
END;
$$;

BEGIN;
-- Student write denial test on model_preview_grants
DO $$
DECLARE
  v_denied boolean := false;
  v_est_id uuid;
BEGIN
  SELECT id INTO v_est_id FROM public.models_3d WHERE slug = 'esterno-humano-3d';
  PERFORM set_config('request.jwt.claims', '{"role":"authenticated","sub":"a0000000-0000-4000-8000-000000000002","session_id":"b0000000-0000-4000-8000-000000000002"}', true);
  SET LOCAL ROLE authenticated;
  BEGIN
    INSERT INTO public.model_preview_grants (user_id, institution_id, model_id, granted_reason, granted_by, expires_at)
    VALUES ('a0000000-0000-4000-8000-000000000002', '11111111-1111-1111-1111-111111111111', v_est_id, 'self-grant', 'attacker', now() + interval '1 hour');
  EXCEPTION WHEN insufficient_privilege THEN
    v_denied := true;
  END;
  RESET ROLE;
  IF NOT v_denied THEN RAISE EXCEPTION 'E1-R FAIL: student was allowed to INSERT into model_preview_grants!'; END IF;
  RAISE NOTICE 'PASS [E1-R] student INSERT into model_preview_grants denied';
END;
$$;

-- Public PostgREST direct SELECT for granted student MUST stay strictly 3 active / 20 annotations!
CALL public.assert_persona_visibility('E1-R public API Halisson (MUST stay 3/20)', 'authenticated', 'a0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000002', 3, 20);

-- E1-R Preview RPC matrix
CALL public.assert_e1r_preview_rpc('Halisson Preview (valid secret)', 'authenticated', 'a0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000002', 'e1r_ci_test_preview_secret_0123456789abcdef0123456789abcdef', 2, 10, 17);
CALL public.assert_e1r_preview_rpc('Halisson wrong secret', 'authenticated', 'a0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000002', 'wrong_secret_0123456789abcdef0123456789abcdef0123456789', 0, 0, 0);
CALL public.assert_e1r_preview_rpc('Halisson NULL secret', 'authenticated', 'a0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000002', NULL, 0, 0, 0);
CALL public.assert_e1r_preview_rpc('Other student SAME institution', 'authenticated', 'a0000000-0000-4000-8000-000000000009', 'b0000000-0000-4000-8000-000000000009', 'e1r_ci_test_preview_secret_0123456789abcdef0123456789abcdef', 0, 0, 0);
CALL public.assert_e1r_preview_rpc('Student OTHER institution', 'authenticated', 'a0000000-0000-4000-8000-000000000005', 'b0000000-0000-4000-8000-000000000005', 'e1r_ci_test_preview_secret_0123456789abcdef0123456789abcdef', 0, 0, 0);
CALL public.assert_e1r_preview_rpc('User NO institution', 'authenticated', 'a0000000-0000-4000-8000-000000000006', 'b0000000-0000-4000-8000-000000000006', 'e1r_ci_test_preview_secret_0123456789abcdef0123456789abcdef', 0, 0, 0);
CALL public.assert_e1r_preview_rpc('Anon user', 'anon', NULL, NULL, 'e1r_ci_test_preview_secret_0123456789abcdef0123456789abcdef', 0, 0, 0);
CALL public.assert_e1r_preview_rpc('Revoked session WITH grant', 'authenticated', 'a0000000-0000-4000-8000-000000000007', 'b0000000-0000-4000-8000-000000000007', 'e1r_ci_test_preview_secret_0123456789abcdef0123456789abcdef', 0, 0, 0);
CALL public.assert_e1r_preview_rpc('Expired 61m session WITH grant', 'authenticated', 'a0000000-0000-4000-8000-000000000008', 'b0000000-0000-4000-8000-000000000008', 'e1r_ci_test_preview_secret_0123456789abcdef0123456789abcdef', 0, 0, 0);

-- MED-02: Verify audit immutability trigger blocks in-place expires_at mutation
DO $$
DECLARE
  v_blocked boolean := false;
BEGIN
  BEGIN
    UPDATE public.model_preview_grants
    SET expires_at = expires_at + interval '1 hour'
    WHERE user_id = 'a0000000-0000-4000-8000-000000000002'
      AND granted_reason = 'AA-3D-EXP-001-GATE02-E1R'
      AND revoked_at IS NULL;
  EXCEPTION WHEN raise_exception THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'E1-R MED-02 FAIL: immutability trigger allowed in-place expires_at mutation!';
  END IF;
  RAISE NOTICE 'PASS [E1-R MED-02] immutability trigger blocks in-place expires_at mutation';
END;
$$;

-- MED-02: Close initial 2 grants with mandatory revoked_reason, verify un-revoke is blocked
UPDATE public.model_preview_grants g
SET revoked_at = now(),
    revoked_reason = 'PRE_EXPIRY_TEST_CLOSE'
FROM public.users u, public.models_3d m
WHERE g.user_id = u.id
  AND g.model_id = m.id
  AND u.email = 'halissonzanchin@aeternumatlas.com'
  AND m.slug IN ('esterno-humano-3d', 'vertebra-lombar-l3-3d')
  AND g.granted_reason = 'AA-3D-EXP-001-GATE02-E1R'
  AND g.revoked_at IS NULL;

DO $$
DECLARE
  v_blocked boolean := false;
BEGIN
  BEGIN
    UPDATE public.model_preview_grants
    SET revoked_at = NULL
    WHERE user_id = 'a0000000-0000-4000-8000-000000000002'
      AND revoked_reason = 'PRE_EXPIRY_TEST_CLOSE';
  EXCEPTION WHEN raise_exception THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'E1-R MED-02 FAIL: immutability trigger allowed un-revoke!';
  END IF;
  RAISE NOTICE 'PASS [E1-R MED-02] immutability trigger blocks un-revoke transition';
END;
$$;

CALL public.assert_e1r_preview_rpc('Halisson AFTER individual revoke', 'authenticated', 'a0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000002', 'e1r_ci_test_preview_secret_0123456789abcdef0123456789abcdef', 0, 0, 0);

-- MED-02: Insert 2 already-expired grants and confirm RPC denies access (0/0/0)
INSERT INTO public.model_preview_grants (user_id, institution_id, model_id, granted_reason, granted_by, created_at, expires_at)
SELECT 'a0000000-0000-4000-8000-000000000002', '11111111-1111-1111-1111-111111111111', m.id, 'AA-3D-EXP-001-GATE02-E1R', 'ci-expired', now() - interval '2 hours', now() - interval '1 minute'
FROM public.models_3d m WHERE m.slug IN ('esterno-humano-3d', 'vertebra-lombar-l3-3d');

CALL public.assert_e1r_preview_rpc('Halisson EXPIRED grant', 'authenticated', 'a0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000002', 'e1r_ci_test_preview_secret_0123456789abcdef0123456789abcdef', 0, 0, 0);

-- MED-02: Safe auditable 2-step renewal (exact logic from aa_3d_exp_001_e1r_grant_template.sql)
UPDATE public.model_preview_grants g
SET revoked_at = now(),
    revoked_reason = 'EXPIRED_SUPERSEDED_BY_RENEWAL'
FROM public.users u, public.models_3d m
WHERE g.user_id = u.id
  AND g.model_id = m.id
  AND u.email = 'halissonzanchin@aeternumatlas.com'
  AND u.role = 'student'
  AND lower(u.status) IN ('active', 'ativo')
  AND m.institution_id = u.institution_id
  AND m.slug IN ('esterno-humano-3d', 'vertebra-lombar-l3-3d')
  AND m.status = 'draft'
  AND g.revoked_at IS NULL
  AND g.expires_at <= now();

INSERT INTO public.model_preview_grants (
  user_id, institution_id, model_id, granted_reason, granted_by, created_at, expires_at, previous_grant_id
)
SELECT
  u.id, u.institution_id, m.id, 'AA-3D-EXP-001-GATE02-E1R', 'ci-renewal', now(), now() + interval '48 hours', prev.id
FROM public.users u
INNER JOIN public.models_3d m ON m.institution_id = u.institution_id
LEFT JOIN LATERAL (
  SELECT pg.id FROM public.model_preview_grants pg
  WHERE pg.user_id = u.id AND pg.model_id = m.id
  ORDER BY COALESCE(pg.revoked_reason = 'EXPIRED_SUPERSEDED_BY_RENEWAL', false) DESC,
           pg.revoked_at DESC NULLS LAST,
           pg.expires_at DESC,
           pg.created_at DESC,
           pg.id DESC
  LIMIT 1
) prev ON true
WHERE u.email = 'halissonzanchin@aeternumatlas.com'
  AND u.role = 'student'
  AND lower(u.status) IN ('active', 'ativo')
  AND m.slug IN ('esterno-humano-3d', 'vertebra-lombar-l3-3d')
  AND m.status = 'draft'
ON CONFLICT (user_id, model_id) WHERE revoked_at IS NULL DO NOTHING;

CALL public.assert_e1r_preview_rpc('Halisson AFTER safe MED-02 renewal', 'authenticated', 'a0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000002', 'e1r_ci_test_preview_secret_0123456789abcdef0123456789abcdef', 2, 10, 17);

-- Verify renewal lineage + idempotency when re-run while active
DO $$
DECLARE
  v_linked integer;
  v_superseded integer;
  v_total_before integer;
  v_total_after integer;
BEGIN
  SELECT count(*) INTO v_linked
  FROM public.model_preview_grants g
  JOIN public.model_preview_grants p ON p.id = g.previous_grant_id
  WHERE g.user_id = 'a0000000-0000-4000-8000-000000000002'
    AND g.revoked_at IS NULL
    AND p.revoked_reason = 'EXPIRED_SUPERSEDED_BY_RENEWAL';

  SELECT count(*) INTO v_superseded
  FROM public.model_preview_grants
  WHERE user_id = 'a0000000-0000-4000-8000-000000000002'
    AND revoked_reason = 'EXPIRED_SUPERSEDED_BY_RENEWAL';

  IF v_linked <> 2 OR v_superseded <> 2 THEN
    RAISE EXCEPTION 'E1-R MED-02 FAIL: lineage mismatch linked=%, superseded=%', v_linked, v_superseded;
  END IF;

  SELECT count(*) INTO v_total_before FROM public.model_preview_grants WHERE user_id = 'a0000000-0000-4000-8000-000000000002';

  -- Re-run renewal while active -> MUST be safe idempotent no-op
  INSERT INTO public.model_preview_grants (
    user_id, institution_id, model_id, granted_reason, granted_by, created_at, expires_at, previous_grant_id
  )
  SELECT
    u.id, u.institution_id, m.id, 'AA-3D-EXP-001-GATE02-E1R', 'ci-renewal-noop', now(), now() + interval '48 hours', prev.id
  FROM public.users u
  INNER JOIN public.models_3d m ON m.institution_id = u.institution_id
  LEFT JOIN LATERAL (
    SELECT pg.id FROM public.model_preview_grants pg
    WHERE pg.user_id = u.id AND pg.model_id = m.id
    ORDER BY pg.created_at DESC, pg.id DESC
    LIMIT 1
  ) prev ON true
  WHERE u.email = 'halissonzanchin@aeternumatlas.com'
    AND m.slug IN ('esterno-humano-3d', 'vertebra-lombar-l3-3d')
  ON CONFLICT (user_id, model_id) WHERE revoked_at IS NULL DO NOTHING;

  SELECT count(*) INTO v_total_after FROM public.model_preview_grants WHERE user_id = 'a0000000-0000-4000-8000-000000000002';
  IF v_total_before <> v_total_after THEN
    RAISE EXCEPTION 'E1-R MED-02 FAIL: renewal was NOT idempotent (before=%, after=%)', v_total_before, v_total_after;
  END IF;

  RAISE NOTICE 'PASS [E1-R MED-02] safe renewal lineage (linked=2, superseded=2) & active idempotency (rows=%)', v_total_after;
END;
$$;

-- Final individual revocation check: ONLY Halisson revoked, Teacher control grant STILL ACTIVE, ZERO DELETE
UPDATE public.model_preview_grants g
SET revoked_at = now(),
    revoked_reason = 'AA-3D-EXP-001-GATE02-E1R-COMPLETED'
FROM public.users u, public.models_3d m
WHERE g.user_id = u.id
  AND g.model_id = m.id
  AND u.email = 'halissonzanchin@aeternumatlas.com'
  AND m.slug IN ('esterno-humano-3d', 'vertebra-lombar-l3-3d')
  AND g.granted_reason = 'AA-3D-EXP-001-GATE02-E1R'
  AND g.revoked_at IS NULL;

CALL public.assert_e1r_preview_rpc('Halisson AFTER final individual revoke', 'authenticated', 'a0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000002', 'e1r_ci_test_preview_secret_0123456789abcdef0123456789abcdef', 0, 0, 0);
CALL public.assert_e1r_preview_rpc('Teacher independent control grant STILL ACTIVE', 'authenticated', 'a0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000003', 'e1r_ci_test_preview_secret_0123456789abcdef0123456789abcdef', 1, 10, 0);
DO $$
DECLARE
  v_hist integer;
BEGIN
  SELECT count(*) INTO v_hist FROM public.model_preview_grants WHERE user_id = 'a0000000-0000-4000-8000-000000000002';
  IF v_hist <> 6 THEN
    RAISE EXCEPTION 'E1-R MED-02 FAIL: expected 6 preserved Halisson audit rows (2 initial + 2 expired + 2 renewed), got %', v_hist;
  END IF;
  RAISE NOTICE 'PASS [E1-R MED-02] full ZERO-DELETE audit history preserved (% rows for Halisson)', v_hist;
END;
$$;
COMMIT;
\endif
