-- =============================================================================
-- AA-3D-EXP-001 — COR-03: RLS Hardening for models_3d & model_annotations
-- Migration: 20261224010000_aa_3d_exp_001_cor03_rls_hardening.sql
-- Status: PREPARED_NOT_APPLIED (requires segregated audit & explicit approval)
-- =============================================================================
-- Objectives:
--   1. Fail-closed COALESCE(status, 'archived') on public.models_3d so NULL or
--      non-published statuses (draft/archived) are never exposed to non-super_admin users.
--   2. Enforce parent model status + same-institution + active user check on
--      public.model_annotations so annotations of draft/archived models are
--      never exposed via PostgREST to student/teacher/institution_admin users.
--   3. Preserve RESTRICTIVE policy session_guard_enforce_active_jwt_session on
--      models_3d, model_annotations, atlas_models, and atlas_model_annotations.
--   4. Parity with atlas_model_annotations (which already joins parent status).
-- =============================================================================

BEGIN;

-- 1. Hardening public.models_3d SELECT policy (fail-closed COALESCE to 'archived')
DROP POLICY IF EXISTS models_3d_select_by_tenant ON public.models_3d;

CREATE POLICY models_3d_select_by_tenant
ON public.models_3d
FOR SELECT
TO authenticated
USING (
  ((SELECT private.current_user_role()) = 'super_admin'::text)
  OR (
    ((SELECT private.current_user_status()) = 'active'::text)
    AND (institution_id = (SELECT private.current_user_institution_id()))
    AND ((SELECT private.current_user_role()) = ANY (ARRAY['student'::text, 'teacher'::text, 'institution_admin'::text]))
    AND (COALESCE(status, 'archived'::text) = ANY (ARRAY[
      'active'::text,
      'ativo'::text,
      'available'::text,
      'disponivel'::text,
      'disponível'::text,
      'published'::text
    ]))
  )
);

-- 2. Hardening public.model_annotations SELECT policy (parent model status + institution + active role)
DROP POLICY IF EXISTS model_annotations_select_same_institution ON public.model_annotations;

CREATE POLICY model_annotations_select_same_institution
ON public.model_annotations
FOR SELECT
TO authenticated
USING (
  ((SELECT private.current_user_role()) = 'super_admin'::text)
  OR (
    ((SELECT private.current_user_status()) = 'active'::text)
    AND ((SELECT private.current_user_role()) = ANY (ARRAY['student'::text, 'teacher'::text, 'institution_admin'::text]))
    AND (institution_id = (SELECT private.current_user_institution_id()))
    AND EXISTS (
      SELECT 1
      FROM public.models_3d m
      WHERE m.id = model_annotations.model_id
        AND m.institution_id = model_annotations.institution_id
        AND COALESCE(m.status, 'archived'::text) = ANY (ARRAY[
          'active'::text,
          'ativo'::text,
          'available'::text,
          'disponivel'::text,
          'disponível'::text,
          'published'::text
        ])
    )
  )
);

-- 3. Ensure RESTRICTIVE Session Guard policies remain intact (idempotent safeguard)
ALTER TABLE public.models_3d ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.model_annotations ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'models_3d'
      AND policyname = 'session_guard_enforce_active_jwt_session'
  ) THEN
    CREATE POLICY session_guard_enforce_active_jwt_session
      ON public.models_3d AS RESTRICTIVE FOR ALL TO authenticated
      USING (is_current_jwt_session_active())
      WITH CHECK (is_current_jwt_session_active());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'model_annotations'
      AND policyname = 'session_guard_enforce_active_jwt_session'
  ) THEN
    CREATE POLICY session_guard_enforce_active_jwt_session
      ON public.model_annotations AS RESTRICTIVE FOR ALL TO authenticated
      USING (is_current_jwt_session_active())
      WITH CHECK (is_current_jwt_session_active());
  END IF;
END
$$;

COMMIT;
