-- =============================================================================
-- AA-3D-EXP-001 — Controlled Promotion Template (Esterno & L3: draft -> active)
-- File: docs/migrations/aa_3d_exp_001_controlled_promotion_template.sql
-- Status: BLOCKED_PENDING_AUDIT_AND_EXECUTIVE_AUTHORIZATION
-- =============================================================================
-- Execute ONLY AFTER:
--   1. Segregated Audit & Technical Certification passes Fase 02B.
--   2. Migration 20261224010000 (COR-03 RLS) is applied and verified in prod.
--   3. Migration 20261224020000 (COR-02/COR-06 catalog + 27 annotations) is applied
--      with Esterno & L3 in status = 'draft' and validated by super_admin on Preview.
--   4. Explicit written executive authorization to publish the two models.
-- =============================================================================

BEGIN;

UPDATE public.models_3d
SET status = 'active'
WHERE institution_id = '11111111-1111-1111-1111-111111111111'
  AND slug IN ('esterno-humano-3d', 'vertebra-lombar-l3-3d')
  AND status = 'draft';

COMMIT;
