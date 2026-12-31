#!/usr/bin/env bash
set -euo pipefail

# AA-3D-EXP-001 — FASE 02B-R1: Isolated PostgreSQL 15 Migration & RLS Proof
# Runs against a clean ephemeral PG15 database (never touches production).

PGHOST="${PGHOST:-127.0.0.1}"
PGPORT="${PGPORT:-5432}"
PGUSER="${PGUSER:-postgres}"
PGDATABASE="${PGDATABASE:-aeternum_migration_test}"
PG_VERSION_TAG="${PG_VERSION_TAG:-15}"
export PGPASSWORD="${PGPASSWORD:-postgres}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

HARNESS="${ROOT_DIR}/tests/sql/verify_aa_3d_exp_001_migrations_and_rls.sql"
MIG1="${ROOT_DIR}/supabase/migrations/20261228165530_aa_3d_exp_001_cor03_rls_hardening.sql"
MIG2="${ROOT_DIR}/supabase/migrations/20261228165753_aa_3d_exp_001_cor02_cor06_catalog_and_annotations.sql"
PROMOTE="${ROOT_DIR}/docs/migrations/aa_3d_exp_001_controlled_promotion_template.sql"
ROLLBACK="${ROOT_DIR}/docs/migrations/aa_3d_exp_001_cor05_nondestructive_rollback.sql"
MIG_E1R="${ROOT_DIR}/supabase/migrations/20261228215341_aa_3d_exp_001_e1r_controlled_student_preview.sql"
GRANT_E1R="${ROOT_DIR}/docs/migrations/aa_3d_exp_001_e1r_grant_template.sql"
REVOKE_E1R="${ROOT_DIR}/docs/migrations/aa_3d_exp_001_e1r_revoke_and_rollback.sql"
MIG_SG="${ROOT_DIR}/supabase/migrations/20261229025848_session_guard_orphan_reconciliation.sql"
ROLLBACK_SG="${ROOT_DIR}/docs/migrations/rollback_20261229010000_session_guard_orphan_reconciliation.sql"
HARNESS_SG="${ROOT_DIR}/tests/sql/verify_session_guard_orphan_reconciliation.sql"

OUT_LOG="${ARTIFACT_DIR:-${ROOT_DIR}/test-artifacts/pg${PG_VERSION_TAG}-migration-rls}/pg${PG_VERSION_TAG}_ci_verification.log"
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
if grep -Eiq '^\s*DELETE\s+FROM' "${ROLLBACK}" || grep -Eiq '^\s*DELETE\s+FROM' "${REVOKE_E1R}" || grep -Eiq '^\s*DELETE\s+FROM' "${GRANT_E1R}" || grep -Eiq '^\s*DELETE\s+FROM' "${ROLLBACK_SG}"; then
  echo "FAIL: Destructive DELETE found in rollback/grant/revoke templates" | tee -a "${OUT_LOG}"
  exit 1
fi
echo "PASS: Zero DELETE statements in rollback, E1-R grant/revoke, and Session Guard rollback templates." | tee -a "${OUT_LOG}"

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

log_step "10. Apply E1-R Controlled Student Preview migration (pass 1 & pass 2 idempotency)"
run_psql -f "${MIG_E1R}"
run_psql -f "${MIG_E1R}"

log_step "11. Phase D assertions (E1-R 9-scenario matrix, CHECK constraints, write denial, individual revoke)"
run_psql -v phase=assert_phase_d_e1r -f "${HARNESS}"

log_step "12. Execute actual E1-R revoke template (static + execution idempotency)"
run_psql -f "${REVOKE_E1R}"

log_step "13. Apply Session Guard orphan reconciliation migration (pass 1 & pass 2 idempotency)"
run_psql -v sg_phase=prereqs -f "${HARNESS_SG}"
run_psql -f "${MIG_SG}"
run_psql -f "${MIG_SG}"

log_step "14. Session Guard 14-scenario verification suite (PG${PG_VERSION_TAG})"
run_psql -v sg_phase=setup_and_test -f "${HARNESS_SG}"

log_step "15. Real concurrent two-session race test (PG${PG_VERSION_TAG})"
run_psql -v sg_phase=prepare_race -f "${HARNESS_SG}"
RACE_SQL_1="$(mktemp)"
RACE_SQL_2="$(mktemp)"
RACE_OUT_1="$(mktemp)"
RACE_OUT_2="$(mktemp)"
cat <<'SQL' > "${RACE_SQL_1}"
BEGIN;
SELECT set_config('request.jwt.claims', '{"role":"authenticated","sub":"d0000000-0000-4000-8000-000000000099","session_id":"f0000000-0000-4000-8000-000000000001"}', true);
SET LOCAL ROLE authenticated;
SELECT public.register_or_transfer_session('f0000000-0000-4000-8000-000000000001','race-dev-1',NULL,false,'{}'::jsonb)->>'code';
COMMIT;
SQL
cat <<'SQL' > "${RACE_SQL_2}"
BEGIN;
SELECT set_config('request.jwt.claims', '{"role":"authenticated","sub":"d0000000-0000-4000-8000-000000000099","session_id":"f0000000-0000-4000-8000-000000000002"}', true);
SET LOCAL ROLE authenticated;
SELECT public.register_or_transfer_session('f0000000-0000-4000-8000-000000000002','race-dev-2',NULL,false,'{}'::jsonb)->>'code';
COMMIT;
SQL
psql -h "${PGHOST}" -p "${PGPORT}" -U "${PGUSER}" -d "${PGDATABASE}" -tA -v ON_ERROR_STOP=1 -f "${RACE_SQL_1}" > "${RACE_OUT_1}" 2>&1 &
PID1=$!
psql -h "${PGHOST}" -p "${PGPORT}" -U "${PGUSER}" -d "${PGDATABASE}" -tA -v ON_ERROR_STOP=1 -f "${RACE_SQL_2}" > "${RACE_OUT_2}" 2>&1 &
PID2=$!
wait "${PID1}" "${PID2}"
R1="$(grep -E 'SESSION_' "${RACE_OUT_1}" | tail -n1 | tr -d '[:space:]')"
R2="$(grep -E 'SESSION_' "${RACE_OUT_2}" | tail -n1 | tr -d '[:space:]')"
rm -f "${RACE_SQL_1}" "${RACE_SQL_2}" "${RACE_OUT_1}" "${RACE_OUT_2}"
echo "Concurrent race results: R1=${R1} R2=${R2}" | tee -a "${OUT_LOG}"
if { [ "${R1}" = "SESSION_GRANTED" ] && [ "${R2}" = "SESSION_ALREADY_ACTIVE" ]; } || { [ "${R2}" = "SESSION_GRANTED" ] && [ "${R1}" = "SESSION_ALREADY_ACTIVE" ]; }; then
  echo "PASS: Race serialized cleanly (strictly 1 SESSION_GRANTED + 1 SESSION_ALREADY_ACTIVE)." | tee -a "${OUT_LOG}"
else
  echo "FAIL: Unexpected concurrent race results: R1=${R1} R2=${R2}" | tee -a "${OUT_LOG}"
  exit 1
fi

log_step "16. Session Guard non-destructive rollback verification & clean re-apply"
run_psql -f "${ROLLBACK_SG}"
run_psql -v sg_phase=verify_rollback -f "${HARNESS_SG}"
run_psql -f "${MIG_SG}"

log_step "ALL AA-3D-EXP-001 + SESSION GUARD PG${PG_VERSION_TAG} CHECKS PASSED"
