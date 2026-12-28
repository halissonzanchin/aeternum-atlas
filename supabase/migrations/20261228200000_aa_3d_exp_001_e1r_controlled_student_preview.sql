-- =============================================================================
-- AA-3D-EXP-001 — GATE 02 E1-R: Controlled Student Preview (Server-Attested)
-- Migration: 20261228200000_aa_3d_exp_001_e1r_controlled_student_preview.sql
-- Status: PREPARED_NOT_APPLIED (requires executive approval before prod apply)
-- =============================================================================
-- Security Design:
--   1. Does NOT widen public.models_3d_select_by_tenant or
--      public.model_annotations_select_same_institution. Direct public PostgREST
--      API queries from ANY student (even with an active grant) remain BLOCKED
--      from reading status = 'draft' models and their annotations.
--   2. Server-only environment attestation stored as SHA-256 hash inside
--      private.preview_environment_attestation (zero access for anon/authenticated).
--      The plaintext secret resides ONLY in Vercel Preview env var
--      ATLAS_PREVIEW_ATTESTATION_SECRET (absent in Production).
--   3. Temporary, non-permanent grants (NOT NULL, max 48h CHECK constraint)
--      stored in public.model_preview_grants with zero write access for students,
--      RLS enabled, and RESTRICTIVE session_guard_enforce_active_jwt_session.
--   4. Two narrow read-only SECURITY DEFINER RPCs validate:
--        - auth.role() = 'authenticated' and auth.uid() IS NOT NULL
--        - public.is_current_jwt_session_active() (Session Guard + 60m idle)
--        - active user status & non-null institution_id
--        - valid non-revoked, non-expired preview environment attestation hash
--        - active, non-revoked, non-expired per-(user_id, institution_id, model_id)
--          grant on a model strictly in status = 'draft'.
-- =============================================================================

BEGIN;

-- 1. Private table holding SHA-256 hash of server-side Preview attestation secret
CREATE TABLE IF NOT EXISTS private.preview_environment_attestation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  environment_name text NOT NULL UNIQUE CHECK (environment_name = 'vercel_preview'),
  secret_sha256 text NOT NULL CHECK (length(secret_sha256) = 64),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz NULL,
  CONSTRAINT preview_env_attestation_expiry_bounds
    CHECK (expires_at > created_at AND expires_at <= created_at + interval '7 days')
);

REVOKE ALL ON TABLE private.preview_environment_attestation FROM PUBLIC, anon, authenticated;

-- 2. Temporary, individually revocable, max-48h preview grants table
CREATE TABLE IF NOT EXISTS public.model_preview_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  model_id uuid NOT NULL REFERENCES public.models_3d(id) ON DELETE CASCADE,
  granted_reason text NOT NULL CHECK (length(trim(granted_reason)) > 0),
  granted_by text NOT NULL CHECK (length(trim(granted_by)) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz NULL,
  revoked_reason text NULL,
  CONSTRAINT model_preview_grants_expiry_required_max_48h
    CHECK (expires_at > created_at AND expires_at <= created_at + interval '48 hours')
);

CREATE UNIQUE INDEX IF NOT EXISTS model_preview_grants_active_user_model_uidx
  ON public.model_preview_grants (user_id, model_id)
  WHERE revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS model_preview_grants_lookup_idx
  ON public.model_preview_grants (user_id, institution_id, model_id)
  WHERE revoked_at IS NULL;

-- Least privilege: zero INSERT/UPDATE/DELETE grants to anon or authenticated
REVOKE ALL ON TABLE public.model_preview_grants FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.model_preview_grants TO authenticated;

ALTER TABLE public.model_preview_grants ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS model_preview_grants_select_own_or_super ON public.model_preview_grants;
CREATE POLICY model_preview_grants_select_own_or_super
ON public.model_preview_grants
FOR SELECT
TO authenticated
USING (
  ((SELECT private.current_user_role()) = 'super_admin'::text)
  OR (user_id = (SELECT auth.uid()))
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'model_preview_grants'
      AND policyname = 'session_guard_enforce_active_jwt_session'
  ) THEN
    CREATE POLICY session_guard_enforce_active_jwt_session
      ON public.model_preview_grants AS RESTRICTIVE FOR ALL TO authenticated
      USING (public.is_current_jwt_session_active())
      WITH CHECK (public.is_current_jwt_session_active());
  END IF;
END
$$;

-- 3. Narrow read-only SECURITY DEFINER RPC: authorized draft preview models
CREATE OR REPLACE FUNCTION public.get_authorized_preview_models(p_env_attestation text)
RETURNS SETOF public.models_3d
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth, private, pg_temp
AS $function$
DECLARE
  v_user_id uuid;
  v_inst_id uuid;
  v_status text;
  v_hash text;
BEGIN
  IF auth.role() <> 'authenticated' THEN
    RETURN;
  END IF;

  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN;
  END IF;

  IF NOT public.is_current_jwt_session_active() THEN
    RETURN;
  END IF;

  v_status := lower(COALESCE(private.current_user_status(), ''));
  IF v_status NOT IN ('active', 'ativo') THEN
    RETURN;
  END IF;

  v_inst_id := private.current_user_institution_id();
  IF v_inst_id IS NULL THEN
    RETURN;
  END IF;

  IF p_env_attestation IS NULL OR length(trim(p_env_attestation)) < 32 THEN
    RETURN;
  END IF;

  v_hash := encode(sha256(convert_to(p_env_attestation, 'UTF8')), 'hex');

  IF NOT EXISTS (
    SELECT 1
    FROM private.preview_environment_attestation a
    WHERE a.environment_name = 'vercel_preview'
      AND a.secret_sha256 = v_hash
      AND a.revoked_at IS NULL
      AND a.expires_at > now()
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT m.*
  FROM public.models_3d m
  INNER JOIN public.model_preview_grants g
    ON g.model_id = m.id
  WHERE g.user_id = v_user_id
    AND g.institution_id = v_inst_id
    AND m.institution_id = g.institution_id
    AND m.status = 'draft'
    AND g.revoked_at IS NULL
    AND g.expires_at > now()
  ORDER BY m.slug ASC;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_authorized_preview_models(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_authorized_preview_models(text) TO authenticated;

-- 4. Narrow read-only SECURITY DEFINER RPC: authorized draft preview annotations
CREATE OR REPLACE FUNCTION public.get_authorized_preview_annotations(
  p_env_attestation text,
  p_model_id uuid
)
RETURNS SETOF public.model_annotations
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth, private, pg_temp
AS $function$
DECLARE
  v_user_id uuid;
  v_inst_id uuid;
  v_status text;
  v_hash text;
BEGIN
  IF auth.role() <> 'authenticated' THEN
    RETURN;
  END IF;

  v_user_id := auth.uid();
  IF v_user_id IS NULL OR p_model_id IS NULL THEN
    RETURN;
  END IF;

  IF NOT public.is_current_jwt_session_active() THEN
    RETURN;
  END IF;

  v_status := lower(COALESCE(private.current_user_status(), ''));
  IF v_status NOT IN ('active', 'ativo') THEN
    RETURN;
  END IF;

  v_inst_id := private.current_user_institution_id();
  IF v_inst_id IS NULL THEN
    RETURN;
  END IF;

  IF p_env_attestation IS NULL OR length(trim(p_env_attestation)) < 32 THEN
    RETURN;
  END IF;

  v_hash := encode(sha256(convert_to(p_env_attestation, 'UTF8')), 'hex');

  IF NOT EXISTS (
    SELECT 1
    FROM private.preview_environment_attestation a
    WHERE a.environment_name = 'vercel_preview'
      AND a.secret_sha256 = v_hash
      AND a.revoked_at IS NULL
      AND a.expires_at > now()
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT ma.*
  FROM public.model_annotations ma
  INNER JOIN public.models_3d m
    ON m.id = ma.model_id
  INNER JOIN public.model_preview_grants g
    ON g.model_id = m.id
  WHERE m.id = p_model_id
    AND g.user_id = v_user_id
    AND g.institution_id = v_inst_id
    AND m.institution_id = g.institution_id
    AND ma.institution_id = m.institution_id
    AND m.status = 'draft'
    AND g.revoked_at IS NULL
    AND g.expires_at > now()
  ORDER BY ma.annotation_index ASC;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_authorized_preview_annotations(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_authorized_preview_annotations(text, uuid) TO authenticated;

COMMIT;
