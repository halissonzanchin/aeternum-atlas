#!/usr/bin/env bash
set -euo pipefail

# AA-3D-EXP-001 — FASE 02B-R1: Isolated PostgreSQL 15 Migration & RLS Proof
# Runs against a clean ephemeral PG15 database (never touches production).

PGHOST="${PGHOST:-127.0.0.1}"
PGPORT="${PGPORT:-5432}"
PGUSER="${PGUSER:-postgres}"
PGDATABASE="${PGDATABASE:-aeternum_migration_test}"
export PGPASSWORD="${PGPASSWORD:-postgres}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

HARNESS="${ROOT_DIR}/tests/sql/verify_aa_3d_exp_001_migrations_and_rls.sql"
MIG1="${ROOT_DIR}/supabase/migrations/20261224010000_aa_3d_exp_001_cor03_rls_hardening.sql"
MIG2="${ROOT_DIR}/supabase/migrations/20261224020000_aa_3d_exp_001_cor02_cor06_catalog_and_annotations.sql"
PROMOTE="${ROOT_DIR}/docs/migrations/aa_3d_exp_001_controlled_promotion_template.sql"
ROLLBACK="${ROOT_DIR}/docs/migrations/aa_3d_exp_001_cor05_nondestructive_rollback.sql"

OUT_LOG="${ARTIFACT_DIR:-${ROOT_DIR}/test-artifacts/pg15-migration-rls}/pg15_ci_verification.log"
mkdir -p "$(dirname "${OUT_LOG}")"

log_step() {
  echo "" | tee -a "${OUT_LOG}"
  echo "=== $* ===" | tee -a "${OUT_LOG}"
}

run_psql() {
  psql -h "${PGHOST}" -p "${PGPORT}" -U "${PGUSER}" -d "${PGDATABASE}" -v ON_ERROR_STOP=1 "$@" 2>&1 | tee -a "${OUT_LOG}"
}

: > "${OUT_LOG}"
log_step "0. PostgreSQL version & zero-DELETE static check"
psql -h "${PGHOST}" -p "${PGPORT}" -U "${PGUSER}" -d "${PGDATABASE}" -v ON_ERROR_STOP=1 -c "SELECT version();" 2>&1 | tee -a "${OUT_LOG}"
if grep -Eiq '^\s*DELETE\s+FROM' "${ROLLBACK}"; then
  echo "FAIL: Destructive DELETE found in ${ROLLBACK}" | tee -a "${OUT_LOG}"
  exit 1
fi
echo "PASS: Zero DELETE statements in rollback template." | tee -a "${OUT_LOG}"

log_step "1. Setup isolated production-mirrored schema, SECURITY DEFINER functions & 8 personas"
run_psql -v phase=setup -f "${HARNESS}"

log_step "2. Apply Migration 1 (COR-03 RLS hardening) — pass 1"
run_psql -f "${MIG1}"

log_step "3. Apply Migration 2 (COR-02/COR-06 catalog + 27 verbatim annotations) — pass 1"
run_psql -f "${MIG2}"

log_step "4. Idempotency check: re-apply Migration 1 & Migration 2 — pass 2"
run_psql -f "${MIG1}"
run_psql -f "${MIG2}"

log_step "5. Phase A assertions (draft isolation, 8-persona + anon RLS matrix, verbatim & legacy preservation)"
run_psql -v phase=assert_phase_a -f "${HARNESS}"

log_step "6. Controlled Promotion template (draft -> active) + model_access_logs FK seed"
run_psql -f "${PROMOTE}"
run_psql -v phase=seed_fk_after_promotion -f "${HARNESS}"

log_step "7. Phase B assertions (promoted visibility + cross-tenant/revoked/expired/anon denial)"
run_psql -v phase=assert_phase_b -f "${HARNESS}"

log_step "8. Non-destructive Rollback template (status = 'archived', ZERO DELETE)"
run_psql -f "${ROLLBACK}"

log_step "9. Phase C assertions (archived hidden from non-super_admin, FK & academic history preserved)"
run_psql -v phase=assert_phase_c -f "${HARNESS}"

log_step "ALL AA-3D-EXP-001 PG15 MIGRATION, IDEMPOTENCY, RLS & ROLLBACK CHECKS PASSED"
