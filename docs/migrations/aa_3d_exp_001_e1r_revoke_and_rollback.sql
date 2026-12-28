-- =============================================================================
-- AA-3D-EXP-001 — GATE 02 E1-R: Individual Revocation & Non-Destructive Rollback
-- File: docs/migrations/aa_3d_exp_001_e1r_revoke_and_rollback.sql
-- Status: TEMPLATE_ONLY — ZERO DELETE, SCOPED TO OPERATION AA-3D-EXP-001-GATE02-E1R
-- Governance: AEB-GOV-HOMOLOG-001 — revoking these 2 temporary grants NEVER
--             deactivates, resets, deletes, or modifies halissonzanchin@aeternumatlas.com
--             or any academic progress, favorites, or history; the account remains
--             permanently active.
-- =============================================================================
-- Guarantees:
--   - Revokes ONLY the 2 specific grants created for halissonzanchin@aeternumatlas.com
--     under granted_reason = 'AA-3D-EXP-001-GATE02-E1R' for Esterno & L3.
--   - NEVER revokes grants belonging to other users or future operations.
--   - NEVER executes DELETE (full audit trail preserved).
-- =============================================================================

BEGIN;

-- 1. Individually revoke ONLY the 2 E1-R grants for this operation
UPDATE public.model_preview_grants g
SET revoked_at = now(),
    revoked_reason = 'AA-3D-EXP-001-GATE02-E1R-COMPLETED'
FROM public.users u,
     public.models_3d m
WHERE g.user_id = u.id
  AND g.model_id = m.id
  AND u.email = 'halissonzanchin@aeternumatlas.com'
  AND m.slug IN ('esterno-humano-3d', 'vertebra-lombar-l3-3d')
  AND g.granted_reason = 'AA-3D-EXP-001-GATE02-E1R'
  AND g.revoked_at IS NULL;

-- 2. Revoke the temporary Preview environment attestation hash
UPDATE private.preview_environment_attestation
SET revoked_at = now()
WHERE environment_name = 'vercel_preview'
  AND revoked_at IS NULL;

COMMIT;
