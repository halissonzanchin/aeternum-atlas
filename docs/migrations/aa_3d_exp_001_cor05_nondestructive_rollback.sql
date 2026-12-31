-- =============================================================================
-- AA-3D-EXP-001 — COR-05: Non-Destructive Rollback Template (ZERO DELETE)
-- File: docs/migrations/aa_3d_exp_001_cor05_nondestructive_rollback.sql
-- Status: TEMPLATE_ONLY — NOT an automatic migration.
-- =============================================================================
-- Policy:
--   - Uses status = 'archived' (compatible with models_3d AND atlas_models CHECK constraints).
--   - NEVER executes DELETE on models_3d, model_annotations, or academic history tables.
--   - Preserves viewer_learning_sessions, model_access_logs, user_model_progress, favorites.
--   - Combined with COR-03 RLS hardening, 'archived' immediately hides both models
--     and their 27 annotations from all non-super_admin roles.
--
-- Application-layer cache invalidation required after rollback:
--   - modelService.clearModelIdentityCache() (max 5-min TTL for already-open tabs)
--   - spatialCatalogService.resetSpatialCatalog()
--
-- Coordinated Vercel rollback targets (if needed):
--   - aeternum-atlas:             dpl_3TXHKKmSSHqs5Ls9z3Bc9YBqYqKg (Fase 02A-FINAL baseline)
--   - atlas-connectivity-gateway: dpl_6ag2qDA1FGufwyQjDMbbmQjNy2Za (Fase 02A-FINAL baseline)
--   (Prior pre-02A targets: dpl_2YVDXEQZmekfBEicE2HJFjEQGT1J / dpl_Ai8kqmggbLNDbezP5Pqw2hfJDbh6)
-- =============================================================================

BEGIN;

-- 1. Logical non-destructive deactivation of new models (Esterno + L3)
UPDATE public.models_3d
SET status = 'archived'
WHERE institution_id = '11111111-1111-1111-1111-111111111111'
  AND slug IN ('esterno-humano-3d', 'vertebra-lombar-l3-3d');

-- 2. Optional: restore prior RLS policies ONLY if COR-03 itself requires reversion.
--    (Normally keep COR-03 active — it strictly hardens security with zero regression.)
/*
DROP POLICY IF EXISTS model_annotations_select_same_institution ON public.model_annotations;
CREATE POLICY model_annotations_select_same_institution
ON public.model_annotations
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.users u
    WHERE u.id = auth.uid()
      AND (u.role = 'super_admin'::text OR u.institution_id = model_annotations.institution_id)
  )
);
*/

COMMIT;
