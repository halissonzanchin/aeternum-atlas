-- =============================================================================
-- AETERNUM ATLAS — SESSION GUARD × SUPABASE AUTH: ORPHAN RECONCILIATION SUITE
-- Tests all server-side scenarios on isolated PG15 & PG17 ephemeral databases.
-- =============================================================================

\if :{?sg_phase}
\else
  \set sg_phase setup_and_test
\endif

SELECT (:'sg_phase' = 'prereqs') AS is_prereqs \gset
SELECT (:'sg_phase' = 'setup_and_test') AS is_main \gset
SELECT (:'sg_phase' = 'verify_rollback') AS is_rollback \gset
SELECT (:'sg_phase' = 'prepare_race') AS is_prep_race \gset

\if :is_prereqs
-- Setup minimal prerequisite objects not created by verify_aa_3d_exp_001_migrations_and_rls.sql
CREATE TABLE IF NOT EXISTS public.session_guard_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  session_id uuid,
  event_type text NOT NULL,
  device_fingerprint text,
  ip_address text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.sanitize_device_fingerprint(p_raw text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN p_raw IS NULL OR btrim(p_raw) = '' THEN NULL
    WHEN p_raw ~ '^fp_[0-9a-f]{16}$' THEN p_raw
    ELSE 'fp_' || substr(md5(btrim(p_raw)), 1, 16)
  END;
$$;

CREATE OR REPLACE FUNCTION public.is_qualified_activity_type(p_activity_type text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT lower(btrim(COALESCE(p_activity_type, ''))) = ANY (ARRAY[
    'form_tool_interaction',
    'ai_tutor_query',
    'quiz_answer_submission',
    'flashcard_review',
    'agenda_edit',
    'model_3d_interaction',
    'active_navigation_reading',
    'educational_progress'
  ]);
$$;

CREATE OR REPLACE FUNCTION public.revoke_active_session(
  p_session_id uuid DEFAULT NULL,
  p_reason text DEFAULT 'user_logout'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_now timestamptz := public.session_guard_now();
  v_user_id uuid := auth.uid();
  v_jwt_session_id uuid := NULLIF(auth.jwt() ->> 'session_id', '')::uuid;
  v_record public.user_active_sessions%ROWTYPE;
BEGIN
  IF v_user_id IS NULL OR v_jwt_session_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'released', false, 'status', 'SESSION_GUARD_UNAVAILABLE');
  END IF;
  IF p_session_id IS NOT NULL AND p_session_id <> v_jwt_session_id THEN
    RETURN jsonb_build_object('success', false, 'released', false, 'status', 'SESSION_REVOKED', 'code', 'SESSION_ID_MISMATCH');
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('aeternum_session_guard'), hashtext(v_user_id::text));
  SELECT * INTO v_record FROM public.user_active_sessions WHERE user_id = v_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', true, 'released', false, 'status', 'SESSION_RELEASED', 'code', 'SESSION_RELEASED');
  END IF;
  IF v_record.session_id <> v_jwt_session_id THEN
    RETURN jsonb_build_object('success', false, 'released', false, 'status', 'SESSION_ALREADY_ACTIVE', 'code', 'SESSION_ALREADY_ACTIVE');
  END IF;
  UPDATE public.user_active_sessions
  SET status = 'released', revoked_reason = COALESCE(p_reason, 'user_logout'), released_at = v_now
  WHERE user_id = v_user_id;
  RETURN jsonb_build_object('success', true, 'released', true, 'status', 'SESSION_RELEASED', 'code', 'SESSION_RELEASED');
END;
$$;

GRANT EXECUTE ON FUNCTION public.sanitize_device_fingerprint(text), public.is_qualified_activity_type(text), public.revoke_active_session(uuid, text) TO authenticated, service_role;
\endif

\if :is_main
-- Seed dedicated universal test student accounts (NO real email/IDs!)
INSERT INTO auth.users (id, email) VALUES
  ('d0000000-0000-4000-8000-000000000001', 'sg_student_1@test.local'),
  ('d0000000-0000-4000-8000-000000000002', 'sg_student_2@test.local');

INSERT INTO public.users (id, institution_id, name, email, role, status, session_guard_enabled) VALUES
  ('d0000000-0000-4000-8000-000000000001', '11111111-1111-1111-1111-111111111111', 'SG Student 1', 'sg_student_1@test.local', 'student', 'active', true),
  ('d0000000-0000-4000-8000-000000000002', '22222222-2222-2222-2222-222222222222', 'SG Student 2', 'sg_student_2@test.local', 'student', 'active', true);

-- Set deterministic server clock
INSERT INTO private.session_guard_test_clock (id, override_now)
VALUES (1, '2026-12-29 12:00:00+00'::timestamptz)
ON CONFLICT (id) DO UPDATE SET override_now = EXCLUDED.override_now;

-- Seed auth.sessions for Scenario tests
INSERT INTO auth.sessions (id, user_id, created_at, updated_at, not_after) VALUES
  ('e0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', '2026-12-29 12:00:00+00', '2026-12-29 12:00:00+00', NULL),
  ('e0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001', '2026-12-29 12:00:00+00', '2026-12-29 12:00:00+00', NULL),
  ('e0000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000001', '2026-12-29 12:00:00+00', '2026-12-29 12:00:00+00', NULL),
  ('e0000000-0000-4000-8000-000000000004', 'd0000000-0000-4000-8000-000000000001', '2026-12-29 12:00:00+00', '2026-12-29 12:00:00+00', NULL),
  ('e0000000-0000-4000-8000-000000000005', 'd0000000-0000-4000-8000-000000000002', '2026-12-29 12:00:00+00', '2026-12-29 12:00:00+00', NULL);

DO $$
DECLARE
  v_res jsonb;
  v_alive boolean;
  v_last_qual timestamptz;
BEGIN
  -- Helper: set authenticated JWT claims inline
  -- S1: Initial login for student 1 (S1) and student 2 (S5, different tenant)
  PERFORM set_config('request.jwt.claims', '{"role":"authenticated","sub":"d0000000-0000-4000-8000-000000000001","session_id":"e0000000-0000-4000-8000-000000000001"}', true);
  v_res := public.register_or_transfer_session('e0000000-0000-4000-8000-000000000001', 'device-A-seed', NULL, false, '{}'::jsonb);
  IF v_res ->> 'code' <> 'SESSION_GRANTED' THEN RAISE EXCEPTION 'S1 FAIL: expected SESSION_GRANTED, got %', v_res; END IF;
  IF NOT public.is_current_jwt_session_active() THEN RAISE EXCEPTION 'S1 FAIL: expected is_current_jwt_session_active() = true'; END IF;
  RAISE NOTICE 'PASS S1: Initial login granted and active';

  -- Student 2 in tenant B unaffected
  PERFORM set_config('request.jwt.claims', '{"role":"authenticated","sub":"d0000000-0000-4000-8000-000000000002","session_id":"e0000000-0000-4000-8000-000000000005"}', true);
  v_res := public.register_or_transfer_session('e0000000-0000-4000-8000-000000000005', 'device-B-student2', NULL, false, '{}'::jsonb);
  IF v_res ->> 'code' <> 'SESSION_GRANTED' THEN RAISE EXCEPTION 'S1b FAIL: student 2 should be granted independently, got %', v_res; END IF;

  -- S2: Page reload / browser reopen / token refresh (same session_id) keeps last_qualified_activity_at unchanged
  UPDATE private.session_guard_test_clock SET override_now = '2026-12-29 12:15:00+00'::timestamptz WHERE id = 1;
  PERFORM set_config('request.jwt.claims', '{"role":"authenticated","sub":"d0000000-0000-4000-8000-000000000001","session_id":"e0000000-0000-4000-8000-000000000001"}', true);
  v_res := public.register_or_transfer_session('e0000000-0000-4000-8000-000000000001', 'device-A-seed', NULL, false, '{}'::jsonb);
  IF v_res ->> 'code' <> 'SESSION_VALID' THEN RAISE EXCEPTION 'S2 FAIL: expected SESSION_VALID, got %', v_res; END IF;
  SELECT last_qualified_activity_at INTO v_last_qual FROM public.user_active_sessions WHERE user_id = 'd0000000-0000-4000-8000-000000000001';
  IF v_last_qual <> '2026-12-29 12:00:00+00'::timestamptz THEN RAISE EXCEPTION 'S2 FAIL: reload must NOT reset last_qualified_activity_at, got %', v_last_qual; END IF;
  -- Non-qualified jwt_refresh must NOT reset timer either
  v_res := public.validate_session_guard('e0000000-0000-4000-8000-000000000001', true, NULL, 'jwt_refresh');
  IF (v_res ->> 'qualified_activity_updated')::boolean THEN RAISE EXCEPTION 'S2b FAIL: jwt_refresh must NOT reset timer'; END IF;
  RAISE NOTICE 'PASS S2: Reload/reopen/token refresh preserve inactivity clock';

  -- S3: Live titular in auth.sessions + second login from OTHER device (> 90s later) -> BLOCKED!
  UPDATE private.session_guard_test_clock SET override_now = '2026-12-29 12:20:00+00'::timestamptz WHERE id = 1;
  PERFORM set_config('request.jwt.claims', '{"role":"authenticated","sub":"d0000000-0000-4000-8000-000000000001","session_id":"e0000000-0000-4000-8000-000000000002"}', true);
  v_res := public.register_or_transfer_session('e0000000-0000-4000-8000-000000000002', 'device-B-other', NULL, false, '{}'::jsonb);
  IF v_res ->> 'code' <> 'SESSION_ALREADY_ACTIVE' THEN RAISE EXCEPTION 'S3 FAIL: 90s window MUST NOT bypass live auth session, got %', v_res; END IF;
  RAISE NOTICE 'PASS S3: Live session blocks other device even after >90s (FIRST_SESSION_WINS intact)';

  -- S4: Live titular in auth.sessions + second login from SAME device -> BLOCKED! (fingerprint NEVER bypasses!)
  v_res := public.register_or_transfer_session('e0000000-0000-4000-8000-000000000002', 'device-A-seed', NULL, false, '{}'::jsonb);
  IF v_res ->> 'code' <> 'SESSION_ALREADY_ACTIVE' THEN RAISE EXCEPTION 'S4 FAIL: same fingerprint MUST NOT bypass live auth session, got %', v_res; END IF;
  -- Non-owner CANNOT revoke titular session
  v_res := public.revoke_active_session('e0000000-0000-4000-8000-000000000002', 'user_logout');
  IF (v_res ->> 'released')::boolean THEN RAISE EXCEPTION 'S4b FAIL: non-owner must NOT release titular session'; END IF;
  RAISE NOTICE 'PASS S4: Same device fingerprint blocked while titular auth session is alive; non-owner revoke refused';

  -- S5: Proven ORPHAN (delete titular from auth.sessions) + SAME device (< 90s since presence at 12:15) -> RECONCILED!
  DELETE FROM auth.sessions WHERE id = 'e0000000-0000-4000-8000-000000000001';
  -- Verify old orphaned JWT is immediately blocked by RLS predicate!
  PERFORM set_config('request.jwt.claims', '{"role":"authenticated","sub":"d0000000-0000-4000-8000-000000000001","session_id":"e0000000-0000-4000-8000-000000000001"}', true);
  IF public.is_current_jwt_session_active() THEN RAISE EXCEPTION 'S5a FAIL: orphaned JWT MUST fail is_current_jwt_session_active()'; END IF;
  v_res := public.register_or_transfer_session('e0000000-0000-4000-8000-000000000001', 'device-A-seed', NULL, false, '{}'::jsonb);
  IF v_res ->> 'code' <> 'SESSION_REVOKED' THEN RAISE EXCEPTION 'S5b FAIL: caller with missing auth session must fail-closed SESSION_REVOKED, got %', v_res; END IF;

  -- Now login from SAME device with valid session e...002 at 12:15:30 (< 90s)
  UPDATE private.session_guard_test_clock SET override_now = '2026-12-29 12:15:30+00'::timestamptz WHERE id = 1;
  PERFORM set_config('request.jwt.claims', '{"role":"authenticated","sub":"d0000000-0000-4000-8000-000000000001","session_id":"e0000000-0000-4000-8000-000000000002"}', true);
  v_res := public.register_or_transfer_session('e0000000-0000-4000-8000-000000000002', 'device-A-seed', NULL, false, '{}'::jsonb);
  IF v_res ->> 'code' <> 'SESSION_GRANTED' OR COALESCE((v_res ->> 'orphan_reconciled')::boolean, false) IS FALSE THEN
    RAISE EXCEPTION 'S5c FAIL: expected orphan reconciliation on same device, got %', v_res;
  END IF;
  RAISE NOTICE 'PASS S5: Proven orphan on same device automatically reconciled & audited';

  -- S6: Proven ORPHAN + DIFFERENT device within < 90s anti-hijack window -> BLOCKED!
  DELETE FROM auth.sessions WHERE id = 'e0000000-0000-4000-8000-000000000002';
  UPDATE private.session_guard_test_clock SET override_now = '2026-12-29 12:16:30+00'::timestamptz WHERE id = 1; -- only 60s elapsed
  PERFORM set_config('request.jwt.claims', '{"role":"authenticated","sub":"d0000000-0000-4000-8000-000000000001","session_id":"e0000000-0000-4000-8000-000000000003"}', true);
  v_res := public.register_or_transfer_session('e0000000-0000-4000-8000-000000000003', 'device-C-different', NULL, false, '{}'::jsonb);
  IF v_res ->> 'code' <> 'SESSION_ALREADY_ACTIVE' THEN RAISE EXCEPTION 'S6 FAIL: cross-device orphan <90s MUST stay blocked, got %', v_res; END IF;
  RAISE NOTICE 'PASS S6: Anti-hijack guard blocks cross-device orphan takeover under 90s';

  -- S7: Proven ORPHAN + DIFFERENT device at >= 90s -> RECONCILED!
  UPDATE private.session_guard_test_clock SET override_now = '2026-12-29 12:17:01+00'::timestamptz WHERE id = 1; -- 91s elapsed
  v_res := public.register_or_transfer_session('e0000000-0000-4000-8000-000000000003', 'device-C-different', NULL, false, '{}'::jsonb);
  IF v_res ->> 'code' <> 'SESSION_GRANTED' OR COALESCE((v_res ->> 'orphan_reconciled')::boolean, false) IS FALSE THEN
    RAISE EXCEPTION 'S7 FAIL: cross-device orphan >=90s should reconcile, got %', v_res;
  END IF;
  RAISE NOTICE 'PASS S7: Cross-device orphan reconciled cleanly after 90s grace window';

  -- S8: 60-minute inactivity boundary (59m59s valid, 60m00s expired) + clean reconnect
  UPDATE private.session_guard_test_clock SET override_now = '2026-12-29 13:17:00+00'::timestamptz WHERE id = 1; -- 59m59s
  v_res := public.validate_session_guard('e0000000-0000-4000-8000-000000000003', false, NULL, 'presence_check');
  IF v_res ->> 'code' <> 'SESSION_VALID' THEN RAISE EXCEPTION 'S8a FAIL: 59m59s should stay SESSION_VALID, got %', v_res; END IF;

  UPDATE private.session_guard_test_clock SET override_now = '2026-12-29 13:17:01+00'::timestamptz WHERE id = 1; -- 60m00s
  v_res := public.validate_session_guard('e0000000-0000-4000-8000-000000000003', false, NULL, 'presence_check');
  IF v_res ->> 'code' <> 'SESSION_EXPIRED_INACTIVITY' THEN RAISE EXCEPTION 'S8b FAIL: 60m00s must expire, got %', v_res; END IF;

  -- Reconnect after expiration with valid session e...004
  PERFORM set_config('request.jwt.claims', '{"role":"authenticated","sub":"d0000000-0000-4000-8000-000000000001","session_id":"e0000000-0000-4000-8000-000000000004"}', true);
  v_res := public.register_or_transfer_session('e0000000-0000-4000-8000-000000000004', 'device-D-reconnect', NULL, false, '{}'::jsonb);
  IF v_res ->> 'code' <> 'SESSION_GRANTED' THEN RAISE EXCEPTION 'S8c FAIL: reconnect after 60m should grant, got %', v_res; END IF;
  RAISE NOTICE 'PASS S8: 60-minute inactivity boundary & reconnection verified';

  -- S9: validate_session_guard revokes active session immediately when auth.sessions expires (not_after <= now)
  UPDATE auth.sessions SET not_after = '2026-12-29 13:17:00+00'::timestamptz WHERE id = 'e0000000-0000-4000-8000-000000000004';
  v_res := public.validate_session_guard('e0000000-0000-4000-8000-000000000004', false, NULL, 'presence_check');
  IF v_res ->> 'code' <> 'SESSION_REVOKED' THEN RAISE EXCEPTION 'S9 FAIL: expired auth.sessions must fail-closed SESSION_REVOKED, got %', v_res; END IF;
  IF public.is_current_jwt_session_active() THEN RAISE EXCEPTION 'S9b FAIL: revoked session JWT must fail RLS predicate'; END IF;
  RAISE NOTICE 'PASS S9: validate_session_guard & RLS immediately revoke expired auth.sessions JWT';

  -- S10: Student 2 in tenant B stayed active and completely untouched
  UPDATE private.session_guard_test_clock SET override_now = '2026-12-29 12:30:00+00'::timestamptz WHERE id = 1;
  PERFORM set_config('request.jwt.claims', '{"role":"authenticated","sub":"d0000000-0000-4000-8000-000000000002","session_id":"e0000000-0000-4000-8000-000000000005"}', true);
  v_alive := public.is_current_jwt_session_active();
  IF NOT v_alive THEN RAISE EXCEPTION 'S10 FAIL: student 2 must remain unaffected'; END IF;
  v_res := public.revoke_active_session('e0000000-0000-4000-8000-000000000005', 'user_logout');
  IF NOT (v_res ->> 'released')::boolean THEN RAISE EXCEPTION 'S10b FAIL: owner voluntary logout must release, got %', v_res; END IF;
  RAISE NOTICE 'PASS S10: Multi-tenant isolation & voluntary owner logout verified';

  -- Verify audit trail captured session_orphan_reconciled events
  IF (SELECT count(*) FROM public.session_guard_events WHERE event_type = 'session_orphan_reconciled') < 3 THEN
    RAISE EXCEPTION 'AUDIT FAIL: expected >= 3 session_orphan_reconciled events';
  END IF;
  RAISE NOTICE 'PASS AUDIT: session_orphan_reconciled trail verified';
END
$$;
\endif

\if :is_prep_race
INSERT INTO auth.users (id, email) VALUES
  ('d0000000-0000-4000-8000-000000000099', 'sg_race@test.local')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.users (id, institution_id, name, email, role, status, session_guard_enabled) VALUES
  ('d0000000-0000-4000-8000-000000000099', '11111111-1111-1111-1111-111111111111', 'SG Race', 'sg_race@test.local', 'student', 'active', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO auth.sessions (id, user_id, created_at, updated_at, not_after) VALUES
  ('f0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000099', '2026-12-29 12:00:00+00', '2026-12-29 12:00:00+00', NULL),
  ('f0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000099', '2026-12-29 12:00:00+00', '2026-12-29 12:00:00+00', NULL)
ON CONFLICT (id) DO NOTHING;

UPDATE private.session_guard_test_clock SET override_now = '2026-12-29 14:00:00+00'::timestamptz WHERE id = 1;
\endif

\if :is_rollback
DO $$
BEGIN
  IF (SELECT count(*) FROM public.session_guard_events WHERE event_type = 'session_orphan_reconciled') < 3 THEN
    RAISE EXCEPTION 'ROLLBACK FAIL: audit trail lost after rollback';
  END IF;
  RAISE NOTICE 'PASS ROLLBACK: audit rows preserved non-destructively after rollback';
END
$$;
\endif
