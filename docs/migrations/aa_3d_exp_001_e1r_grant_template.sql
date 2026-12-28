-- =============================================================================
-- AA-3D-EXP-001 — GATE 02 E1-R: Controlled Grant Template (48h max)
-- File: docs/migrations/aa_3d_exp_001_e1r_grant_template.sql
-- Status: TEMPLATE_ONLY — NOT APPLIED (requires explicit executive approval)
-- Governance: docs/governance/AEB-GOV-HOMOLOG-001_PERMANENT_ACADEMIC_HOMOLOGATION_DIRECTIVE.md
--             halissonzanchin@aeternumatlas.com is a PERMANENT institutional student
--             account (NEVER reset, delete, replace, or alter public.users, role,
--             profile, favorites, progress, or academic history). ONLY the
--             model_preview_grants rows created below are temporary (48h max).
-- =============================================================================
-- Instructions:
--   1. Generate a cryptographically random secret (>= 32 bytes / 64 hex chars).
--   2. Store the PLAINTEXT secret ONLY in Vercel Preview env var:
--        ATLAS_PREVIEW_ATTESTATION_SECRET  (Environment: Preview ONLY!)
--      NEVER store it in Production, git, logs, or chat.
--   3. Replace <SECRET_SHA256_HEX> below with the SHA-256 hex digest of that secret.
--   4. Execute this template via approved administrative path AFTER applying
--      20261228200000_aa_3d_exp_001_e1r_controlled_student_preview.sql.
-- =============================================================================

BEGIN;

-- 1. Register server-side Preview environment attestation hash (max 7 days)
INSERT INTO private.preview_environment_attestation (
  environment_name,
  secret_sha256,
  created_at,
  expires_at,
  revoked_at
)
VALUES (
  'vercel_preview',
  '<SECRET_SHA256_HEX>',
  now(),
  now() + interval '48 hours',
  NULL
)
ON CONFLICT (environment_name) DO UPDATE SET
  secret_sha256 = EXCLUDED.secret_sha256,
  created_at = now(),
  expires_at = EXCLUDED.expires_at,
  revoked_at = NULL;

-- 2. Grant strictly the 2 draft models for 48 hours to halissonzanchin@aeternumatlas.com
INSERT INTO public.model_preview_grants (
  user_id,
  institution_id,
  model_id,
  granted_reason,
  granted_by,
  created_at,
  expires_at
)
SELECT
  u.id,
  u.institution_id,
  m.id,
  'AA-3D-EXP-001-GATE02-E1R',
  'executive_authorization_gate02_e1r',
  now(),
  now() + interval '48 hours'
FROM public.users u
INNER JOIN public.models_3d m
  ON m.institution_id = u.institution_id
WHERE u.email = 'halissonzanchin@aeternumatlas.com'
  AND u.role = 'student'
  AND lower(u.status) IN ('active', 'ativo')
  AND m.slug IN ('esterno-humano-3d', 'vertebra-lombar-l3-3d')
  AND m.status = 'draft'
ON CONFLICT DO NOTHING;

COMMIT;
