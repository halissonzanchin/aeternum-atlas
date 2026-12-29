-- ==============================================================================
-- AETERNUM ATLAS — SESSION GUARD × SUPABASE AUTH: ORPHAN SESSION RECONCILIATION
-- Migration: 20261229010000_session_guard_orphan_reconciliation.sql
-- Status: PREPARED_NOT_APPLIED (requires explicit executive approval before prod apply)
-- Rollback Plan: docs/migrations/rollback_20261229010000_session_guard_orphan_reconciliation.sql
-- ==============================================================================
-- Security & Governance Design (Universal — ZERO user-specific exceptions):
--   1. Preserves strict FIRST SESSION WINS for all institutional accounts.
--   2. Preserves the server-authoritative 60-minute qualified inactivity timeout.
--   3. Preserves pg_advisory_xact_lock per user_id + FOR UPDATE row locking to
--      serialize concurrent login attempts and prevent race conditions.
--   4. Hardens is_current_jwt_session_active() to also verify the caller's JWT
--      session_id exists and is non-expired in auth.sessions (fail-closed RLS).
--   5. Hardens register_or_transfer_session() to:
--        - Verify caller's OWN JWT session_id exists and is non-expired in auth.sessions.
--        - Cross-check the existing titular row's session_id in auth.sessions:
--            * If STILL ALIVE in auth.sessions -> STRICTLY refuse SESSION_ALREADY_ACTIVE.
--              Neither device_fingerprint nor 90s can EVER bypass a live session!
--            * If PROVEN ORPHANED (absent or not_after <= now() in auth.sessions):
--              automatically reconcile ONLY when SAME device_fingerprint OR
--              >= 90 seconds have elapsed since last presence/qualified activity
--              (anti-hijack guard against global signOut triggered elsewhere).
--              Otherwise keep refusing SESSION_ALREADY_ACTIVE fail-closed.
--   6. Hardens validate_session_guard() to fail-closed revoke a session whose
--      auth.sessions row vanished or expired.
--   7. Zero DELETE statements; preserves full audit history in session_guard_events.
-- ==============================================================================

BEGIN;

-- 1. Extend session_guard_events event_type CHECK non-destructively
ALTER TABLE public.session_guard_events
    DROP CONSTRAINT IF EXISTS session_guard_events_event_type_check;

ALTER TABLE public.session_guard_events
    ADD CONSTRAINT session_guard_events_event_type_check
    CHECK (event_type IN (
        -- Canonical P0.13.1 State Machine & Audit Event Codes
        'session_granted',
        'session_valid',
        'session_already_active',
        'session_expired_inactivity',
        'session_released',
        'session_revoked',
        'session_guard_unavailable',
        'qualified_activity_recorded',
        'access_denied_inactive_session',
        -- Orphan Reconciliation Audit Code
        'session_orphan_reconciled',
        -- Historical Event Codes Preserved for Audit Integrity
        'session_registered',
        'session_confirmed',
        'session_transferred',
        'session_displaced',
        'access_denied_displaced',
        'access_denied_mismatch',
        'inactivity_expired',
        'transfer_limit_exceeded',
        'transfer_confirmation_required',
        'rate_limit_exceeded',
        'account_suspended',
        'admin_reset'
    ));

-- 2. Harden server-side active session predicate with auth.sessions liveness check
CREATE OR REPLACE FUNCTION public.is_current_jwt_session_active()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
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

    v_now := public.session_guard_now();

    -- Verify the caller's session still exists and is non-expired in Supabase Auth
    IF NOT EXISTS (
        SELECT 1
        FROM auth.sessions a
        WHERE a.id = v_jwt_session_id
          AND a.user_id = v_user_id
          AND (a.not_after IS NULL OR a.not_after > v_now)
    ) THEN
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

    IF v_now >= (v_session_row.last_qualified_activity_at + interval '60 minutes') THEN
        RETURN false;
    END IF;

    RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.is_current_jwt_session_active() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_current_jwt_session_active() TO authenticated, service_role;

-- 3. Harden register_or_transfer_session with auth.sessions cross-check & orphan reconciliation
CREATE OR REPLACE FUNCTION public.register_or_transfer_session(
    p_session_id uuid DEFAULT NULL,
    p_device_fingerprint text DEFAULT NULL,
    p_ip text DEFAULT NULL,
    p_confirm_transfer boolean DEFAULT false,
    p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
    v_now timestamptz := public.session_guard_now();
    v_user_id uuid;
    v_caller_role text;
    v_jwt_claims jsonb;
    v_jwt_session_id uuid;
    v_effective_session_id uuid;
    v_role text;
    v_status text;
    v_license_tier text;
    v_session_guard_enabled boolean;
    v_inactivity_minutes constant integer := 60;
    v_orphan_cross_device_grace constant interval := interval '90 seconds';
    v_safe_fingerprint text;
    v_record public.user_active_sessions%ROWTYPE;
    v_caller_auth_alive boolean := false;
    v_existing_auth_alive boolean := false;
    v_same_device_fingerprint boolean := false;
    v_cross_device_grace_elapsed boolean := false;
    v_last_signal_at timestamptz;
    v_reconciliation_mode text;
BEGIN
    v_user_id := auth.uid();
    v_caller_role := auth.role();

    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object(
            'status', 'SESSION_GUARD_UNAVAILABLE',
            'code', 'SESSION_GUARD_UNAVAILABLE',
            'reason', 'AUTH_REQUIRED',
            'valid', false,
            'allowed', false,
            'error', 'Autenticação obrigatória para registrar sessão.'
        );
    END IF;

    -- 1. Validate session_id strictly from authenticated JWT claim
    v_jwt_claims := auth.jwt();
    v_jwt_session_id := NULLIF(v_jwt_claims ->> 'session_id', '')::uuid;
    v_safe_fingerprint := public.sanitize_device_fingerprint(p_device_fingerprint);

    IF v_caller_role = 'authenticated' THEN
        IF v_jwt_session_id IS NULL THEN
            RETURN jsonb_build_object(
                'status', 'SESSION_GUARD_UNAVAILABLE',
                'code', 'SESSION_GUARD_UNAVAILABLE',
                'reason', 'AUTH_TOKEN_MISSING_SESSION_ID',
                'valid', false,
                'allowed', false,
                'error', 'Token JWT não contém claim criptográfica session_id obrigatória.'
            );
        END IF;

        IF p_session_id IS NOT NULL AND p_session_id <> v_jwt_session_id THEN
            RETURN jsonb_build_object(
                'status', 'SESSION_REVOKED',
                'code', 'SESSION_ID_MISMATCH',
                'valid', false,
                'allowed', false,
                'error', 'Identificador de sessão fornecido diverge do token JWT autenticado.'
            );
        END IF;

        v_effective_session_id := v_jwt_session_id;

        -- Verify caller's OWN session exists and is non-expired in Supabase Auth
        v_caller_auth_alive := EXISTS (
            SELECT 1
            FROM auth.sessions a
            WHERE a.id = v_effective_session_id
              AND a.user_id = v_user_id
              AND (a.not_after IS NULL OR a.not_after > v_now)
        );

        IF NOT v_caller_auth_alive THEN
            INSERT INTO public.session_guard_events (
                user_id,
                session_id,
                event_type,
                device_fingerprint,
                metadata,
                created_at
            ) VALUES (
                v_user_id,
                v_effective_session_id,
                'access_denied_inactive_session',
                v_safe_fingerprint,
                jsonb_build_object(
                    'outcome', 'SESSION_REVOKED',
                    'reason', 'AUTH_SESSION_NOT_FOUND'
                ),
                v_now
            );

            RETURN jsonb_build_object(
                'status', 'SESSION_REVOKED',
                'code', 'SESSION_REVOKED',
                'reason', 'AUTH_SESSION_NOT_FOUND',
                'valid', false,
                'allowed', false,
                'revoked', true,
                'error', 'Sessão de autenticação inválida ou encerrada. Faça um novo login.'
            );
        END IF;
    ELSE
        IF p_session_id IS NULL THEN
            RETURN jsonb_build_object(
                'status', 'SESSION_GUARD_UNAVAILABLE',
                'code', 'SESSION_GUARD_UNAVAILABLE',
                'reason', 'SESSION_ID_REQUIRED',
                'valid', false,
                'allowed', false,
                'error', 'Identificador de sessão obrigatório.'
            );
        END IF;
        v_effective_session_id := p_session_id;
    END IF;

    -- 2. Per-user atomic transactional lock (serializes concurrent attempts even when table is empty)
    PERFORM pg_advisory_xact_lock(
        hashtext('aeternum_session_guard'),
        hashtext(v_user_id::text)
    );

    -- 3. Verify account status in public.users
    SELECT role, status, COALESCE(license_tier, 'student'), COALESCE(session_guard_enabled, true)
    INTO v_role, v_status, v_license_tier, v_session_guard_enabled
    FROM public.users
    WHERE id = v_user_id;

    IF v_status IS NOT NULL AND NOT (lower(v_status) = ANY(ARRAY['active', 'ativo'])) THEN
        INSERT INTO public.session_guard_events (
            user_id,
            session_id,
            event_type,
            device_fingerprint,
            metadata,
            created_at
        ) VALUES (
            v_user_id,
            v_effective_session_id,
            'account_suspended',
            v_safe_fingerprint,
            jsonb_build_object('outcome', 'SESSION_REVOKED', 'reason', 'user_inactive'),
            v_now
        );

        RETURN jsonb_build_object(
            'status', 'SESSION_REVOKED',
            'code', 'SESSION_REVOKED',
            'reason', 'USER_INACTIVE',
            'valid', false,
            'allowed', false,
            'error', 'Conta de usuário inativa ou suspensa.'
        );
    END IF;

    -- 4. Inspect existing session record for this user
    SELECT * INTO v_record
    FROM public.user_active_sessions
    WHERE user_id = v_user_id
    FOR UPDATE;

    -- CASE 1: No record exists yet -> Grant First Session (SESSION_GRANTED)
    IF NOT FOUND THEN
        INSERT INTO public.user_active_sessions (
            user_id,
            session_id,
            device_fingerprint,
            ip_address,
            status,
            created_at,
            last_active_at,
            last_qualified_activity_at,
            last_presence_check_at,
            inactivity_timeout_minutes,
            last_activity_type,
            last_transfer_at,
            transfer_count_today,
            transfers_reset_date,
            revoked_reason,
            released_at,
            expired_at,
            revoked_at,
            metadata
        ) VALUES (
            v_user_id,
            v_effective_session_id,
            v_safe_fingerprint,
            NULL,
            'active',
            v_now,
            v_now,
            v_now,
            v_now,
            v_inactivity_minutes,
            'initial_login',
            NULL,
            0,
            v_now::date,
            NULL,
            NULL,
            NULL,
            NULL,
            jsonb_build_object('policy', 'FIRST_SESSION_WINS', 'inactivity_minutes', v_inactivity_minutes)
        );

        INSERT INTO public.session_guard_events (
            user_id,
            session_id,
            event_type,
            device_fingerprint,
            metadata,
            created_at
        ) VALUES (
            v_user_id,
            v_effective_session_id,
            'session_granted',
            v_safe_fingerprint,
            jsonb_build_object(
                'outcome', 'SESSION_GRANTED',
                'acquisition_type', 'initial_registration',
                'inactivity_minutes', v_inactivity_minutes,
                'license_tier', COALESCE(v_license_tier, 'student')
            ),
            v_now
        );

        RETURN jsonb_build_object(
            'status', 'SESSION_GRANTED',
            'code', 'SESSION_GRANTED',
            'valid', true,
            'allowed', true,
            'active_session_id', v_effective_session_id,
            'inactivity_minutes', v_inactivity_minutes,
            'last_qualified_activity_at', v_now,
            'last_presence_check_at', v_now
        );
    END IF;

    -- CASE 2: Existing record belongs to the SAME session_id
    IF v_record.session_id = v_effective_session_id THEN
        IF v_record.status = 'released' THEN
            RETURN jsonb_build_object(
                'status', 'SESSION_RELEASED',
                'code', 'SESSION_RELEASED',
                'valid', false,
                'allowed', false,
                'released', true,
                'error', 'Sessão encerrada voluntariamente por logout. Faça um novo login.'
            );
        END IF;

        IF v_record.status IN ('revoked', 'displaced') THEN
            RETURN jsonb_build_object(
                'status', 'SESSION_REVOKED',
                'code', 'SESSION_REVOKED',
                'valid', false,
                'allowed', false,
                'revoked', true,
                'error', 'Sessão invalidada ou revogada. Faça um novo login.'
            );
        END IF;

        IF v_record.status = 'expired'
           OR v_now >= (v_record.last_qualified_activity_at + interval '60 minutes') THEN
            IF v_record.status = 'active' THEN
                UPDATE public.user_active_sessions
                SET status = 'expired',
                    revoked_reason = 'inactivity_timeout',
                    expired_at = v_now
                WHERE user_id = v_user_id;

                INSERT INTO public.session_guard_events (
                    user_id,
                    session_id,
                    event_type,
                    device_fingerprint,
                    metadata,
                    created_at
                ) VALUES (
                    v_user_id,
                    v_effective_session_id,
                    'session_expired_inactivity',
                    v_safe_fingerprint,
                    jsonb_build_object(
                        'outcome', 'SESSION_EXPIRED_INACTIVITY',
                        'inactivity_minutes', v_inactivity_minutes,
                        'last_qualified_activity_at', v_record.last_qualified_activity_at,
                        'expired_at', v_now
                    ),
                    v_now
                );
            END IF;

            RETURN jsonb_build_object(
                'status', 'SESSION_EXPIRED_INACTIVITY',
                'code', 'SESSION_EXPIRED_INACTIVITY',
                'valid', false,
                'allowed', false,
                'expired', true,
                'inactivity_minutes', v_inactivity_minutes,
                'last_qualified_activity_at', v_record.last_qualified_activity_at,
                'error', 'Sessão expirada após 60 minutos de inatividade.'
            );
        END IF;

        -- Same active session within 60 minutes (multi-tab, reload, browser reopen, JWT refresh).
        -- Update ONLY last_presence_check_at; DO NOT reset last_qualified_activity_at!
        UPDATE public.user_active_sessions
        SET last_presence_check_at = v_now
        WHERE user_id = v_user_id;

        INSERT INTO public.session_guard_events (
            user_id,
            session_id,
            event_type,
            device_fingerprint,
            metadata,
            created_at
        ) VALUES (
            v_user_id,
            v_effective_session_id,
            'session_valid',
            v_safe_fingerprint,
            jsonb_build_object(
                'outcome', 'SESSION_VALID',
                'last_qualified_activity_at', v_record.last_qualified_activity_at,
                'last_presence_check_at', v_now
            ),
            v_now
        );

        RETURN jsonb_build_object(
            'status', 'SESSION_VALID',
            'code', 'SESSION_VALID',
            'valid', true,
            'allowed', true,
            'active_session_id', v_effective_session_id,
            'inactivity_minutes', v_inactivity_minutes,
            'last_qualified_activity_at', v_record.last_qualified_activity_at,
            'last_presence_check_at', v_now
        );
    END IF;

    -- CASE 3: Existing record belongs to a DIFFERENT session_id and is active within 60m
    IF v_record.status = 'active'
       AND v_now < (v_record.last_qualified_activity_at + interval '60 minutes') THEN

        -- Cross-check Supabase Auth ground truth: does the titular session still exist and remain valid?
        v_existing_auth_alive := EXISTS (
            SELECT 1
            FROM auth.sessions a
            WHERE a.id = v_record.session_id
              AND a.user_id = v_user_id
              AND (a.not_after IS NULL OR a.not_after > v_now)
        );

        -- CASE 3A: Titular session IS STILL ALIVE in auth.sessions -> STRICT FIRST SESSION WINS!
        -- Neither device_fingerprint nor the 90-second window can EVER override a live session.
        IF v_existing_auth_alive THEN
            INSERT INTO public.session_guard_events (
                user_id,
                session_id,
                event_type,
                device_fingerprint,
                metadata,
                created_at
            ) VALUES (
                v_user_id,
                v_effective_session_id,
                'session_already_active',
                v_safe_fingerprint,
                jsonb_build_object(
                    'outcome', 'SESSION_ALREADY_ACTIVE',
                    'policy', 'FIRST_SESSION_WINS',
                    'transfer_requested', COALESCE(p_confirm_transfer, false),
                    'transfer_allowed', false,
                    'titular_auth_session_alive', true
                ),
                v_now
            );

            RETURN jsonb_build_object(
                'status', 'SESSION_ALREADY_ACTIVE',
                'code', 'SESSION_ALREADY_ACTIVE',
                'valid', false,
                'allowed', false,
                'other_device_active', true,
                'inactivity_minutes', v_inactivity_minutes,
                'error', 'Esta conta já possui uma sessão ativa em outro dispositivo. A primeira sessão permanece preservada.'
            );
        END IF;

        -- CASE 3B: Existing session is PROVEN ORPHANED (absent or expired in auth.sessions).
        -- Apply secondary anti-hijack guard: allow reconciliation ONLY on same device_fingerprint
        -- OR after >= 90 seconds with zero presence/qualified activity signal.
        v_same_device_fingerprint := (
            v_record.device_fingerprint IS NOT NULL
            AND v_safe_fingerprint IS NOT NULL
            AND v_record.device_fingerprint = v_safe_fingerprint
        );
        v_last_signal_at := GREATEST(
            COALESCE(v_record.last_presence_check_at, v_record.created_at),
            v_record.last_qualified_activity_at
        );
        v_cross_device_grace_elapsed := (v_now >= (v_last_signal_at + v_orphan_cross_device_grace));

        IF NOT v_same_device_fingerprint AND NOT v_cross_device_grace_elapsed THEN
            INSERT INTO public.session_guard_events (
                user_id,
                session_id,
                event_type,
                device_fingerprint,
                metadata,
                created_at
            ) VALUES (
                v_user_id,
                v_effective_session_id,
                'session_already_active',
                v_safe_fingerprint,
                jsonb_build_object(
                    'outcome', 'SESSION_ALREADY_ACTIVE',
                    'policy', 'FIRST_SESSION_WINS',
                    'titular_auth_session_alive', false,
                    'orphan_reconciliation_deferred', true,
                    'reason', 'cross_device_grace_window_active',
                    'grace_seconds', 90,
                    'last_signal_at', v_last_signal_at
                ),
                v_now
            );

            RETURN jsonb_build_object(
                'status', 'SESSION_ALREADY_ACTIVE',
                'code', 'SESSION_ALREADY_ACTIVE',
                'valid', false,
                'allowed', false,
                'other_device_active', true,
                'inactivity_minutes', v_inactivity_minutes,
                'error', 'Esta conta já possui uma sessão ativa em outro dispositivo. A primeira sessão permanece preservada.'
            );
        END IF;

        -- Proven orphan AND passes secondary check -> Reconcile atomically & audit!
        v_reconciliation_mode := CASE
            WHEN v_same_device_fingerprint THEN 'same_device_orphan_reconciled'
            ELSE 'cross_device_grace_orphan_reconciled'
        END;

        INSERT INTO public.session_guard_events (
            user_id,
            session_id,
            event_type,
            device_fingerprint,
            metadata,
            created_at
        ) VALUES (
            v_user_id,
            v_record.session_id,
            'session_orphan_reconciled',
            v_record.device_fingerprint,
            jsonb_build_object(
                'outcome', 'SESSION_REVOKED',
                'reason', 'orphaned_auth_session_reconciled',
                'reconciliation_mode', v_reconciliation_mode,
                'replaced_by_session_id', v_effective_session_id,
                'titular_auth_session_alive', false,
                'last_signal_at', v_last_signal_at
            ),
            v_now
        );

        UPDATE public.user_active_sessions
        SET session_id = v_effective_session_id,
            device_fingerprint = v_safe_fingerprint,
            ip_address = NULL,
            status = 'active',
            created_at = v_now,
            last_active_at = v_now,
            last_qualified_activity_at = v_now,
            last_presence_check_at = v_now,
            inactivity_timeout_minutes = v_inactivity_minutes,
            last_activity_type = 'initial_login',
            revoked_reason = NULL,
            released_at = NULL,
            expired_at = NULL,
            revoked_at = NULL,
            metadata = jsonb_build_object(
                'policy', 'FIRST_SESSION_WINS',
                'inactivity_minutes', v_inactivity_minutes,
                'acquired_after_previous_status', 'orphaned_auth_session_reconciled',
                'reconciliation_mode', v_reconciliation_mode
            )
        WHERE user_id = v_user_id;

        INSERT INTO public.session_guard_events (
            user_id,
            session_id,
            event_type,
            device_fingerprint,
            metadata,
            created_at
        ) VALUES (
            v_user_id,
            v_effective_session_id,
            'session_granted',
            v_safe_fingerprint,
            jsonb_build_object(
                'outcome', 'SESSION_GRANTED',
                'acquisition_type', 'acquired_after_orphan_reconciliation',
                'reconciliation_mode', v_reconciliation_mode,
                'inactivity_minutes', v_inactivity_minutes,
                'license_tier', COALESCE(v_license_tier, 'student')
            ),
            v_now
        );

        RETURN jsonb_build_object(
            'status', 'SESSION_GRANTED',
            'code', 'SESSION_GRANTED',
            'valid', true,
            'allowed', true,
            'orphan_reconciled', true,
            'reconciliation_mode', v_reconciliation_mode,
            'active_session_id', v_effective_session_id,
            'inactivity_minutes', v_inactivity_minutes,
            'last_qualified_activity_at', v_now,
            'last_presence_check_at', v_now
        );
    END IF;

    -- CASE 4: Previous session is released, revoked, expired, or has reached >= 60 minutes of inactivity.
    IF v_record.status = 'active'
       AND v_now >= (v_record.last_qualified_activity_at + interval '60 minutes') THEN
        INSERT INTO public.session_guard_events (
            user_id,
            session_id,
            event_type,
            device_fingerprint,
            metadata,
            created_at
        ) VALUES (
            v_user_id,
            v_record.session_id,
            'session_expired_inactivity',
            v_record.device_fingerprint,
            jsonb_build_object(
                'outcome', 'SESSION_EXPIRED_INACTIVITY',
                'inactivity_minutes', v_inactivity_minutes,
                'last_qualified_activity_at', v_record.last_qualified_activity_at,
                'expired_at', v_now,
                'replaced_by_new_login', true
            ),
            v_now
        );
    END IF;

    UPDATE public.user_active_sessions
    SET session_id = v_effective_session_id,
        device_fingerprint = v_safe_fingerprint,
        ip_address = NULL,
        status = 'active',
        created_at = v_now,
        last_active_at = v_now,
        last_qualified_activity_at = v_now,
        last_presence_check_at = v_now,
        inactivity_timeout_minutes = v_inactivity_minutes,
        last_activity_type = 'initial_login',
        revoked_reason = NULL,
        released_at = NULL,
        expired_at = NULL,
        revoked_at = NULL,
        metadata = jsonb_build_object(
            'policy', 'FIRST_SESSION_WINS',
            'inactivity_minutes', v_inactivity_minutes,
            'acquired_after_previous_status', CASE
                WHEN v_record.status = 'active' THEN 'expired_inactivity'
                ELSE v_record.status
            END
        )
    WHERE user_id = v_user_id;

    INSERT INTO public.session_guard_events (
        user_id,
        session_id,
        event_type,
        device_fingerprint,
        metadata,
        created_at
    ) VALUES (
        v_user_id,
        v_effective_session_id,
        'session_granted',
        v_safe_fingerprint,
        jsonb_build_object(
            'outcome', 'SESSION_GRANTED',
            'acquisition_type', CASE
                WHEN v_record.status = 'active' THEN 'acquired_after_inactivity_timeout'
                ELSE 'acquired_after_' || v_record.status
            END,
            'inactivity_minutes', v_inactivity_minutes,
            'license_tier', COALESCE(v_license_tier, 'student')
        ),
        v_now
    );

    RETURN jsonb_build_object(
        'status', 'SESSION_GRANTED',
        'code', 'SESSION_GRANTED',
        'valid', true,
        'allowed', true,
        'active_session_id', v_effective_session_id,
        'inactivity_minutes', v_inactivity_minutes,
        'last_qualified_activity_at', v_now,
        'last_presence_check_at', v_now
    );
END;
$$;

REVOKE ALL ON FUNCTION public.register_or_transfer_session(uuid, text, text, boolean, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_or_transfer_session(uuid, text, text, boolean, jsonb) TO authenticated, service_role;

-- 4. Harden validate_session_guard to revoke orphaned active sessions on detection
CREATE OR REPLACE FUNCTION public.validate_session_guard(
    p_session_id uuid DEFAULT NULL,
    p_touch_activity boolean DEFAULT false,
    p_ip text DEFAULT NULL,
    p_activity_type text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
    v_now timestamptz := public.session_guard_now();
    v_user_id uuid;
    v_caller_role text;
    v_jwt_claims jsonb;
    v_jwt_session_id uuid;
    v_effective_session_id uuid;
    v_status text;
    v_inactivity_minutes constant integer := 60;
    v_record public.user_active_sessions%ROWTYPE;
    v_is_qualified boolean := false;
    v_normalized_activity text;
    v_effective_qualified_at timestamptz;
    v_auth_session_alive boolean := false;
BEGIN
    v_user_id := auth.uid();
    v_caller_role := auth.role();

    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object(
            'valid', false,
            'status', 'SESSION_GUARD_UNAVAILABLE',
            'code', 'SESSION_GUARD_UNAVAILABLE',
            'reason', 'AUTH_REQUIRED',
            'error', 'Sessão não autenticada.'
        );
    END IF;

    v_jwt_claims := auth.jwt();
    v_jwt_session_id := NULLIF(v_jwt_claims ->> 'session_id', '')::uuid;

    IF v_caller_role = 'authenticated' THEN
        IF v_jwt_session_id IS NULL THEN
            RETURN jsonb_build_object(
                'valid', false,
                'status', 'SESSION_GUARD_UNAVAILABLE',
                'code', 'SESSION_GUARD_UNAVAILABLE',
                'reason', 'AUTH_TOKEN_MISSING_SESSION_ID',
                'error', 'Token JWT não contém claim de sessão criptográfica obrigatória.'
            );
        END IF;

        IF p_session_id IS NOT NULL AND p_session_id <> v_jwt_session_id THEN
            INSERT INTO public.session_guard_events (
                user_id,
                session_id,
                event_type,
                metadata,
                created_at
            ) VALUES (
                v_user_id,
                v_jwt_session_id,
                'access_denied_mismatch',
                jsonb_build_object('outcome', 'SESSION_REVOKED', 'reason', 'session_id_mismatch'),
                v_now
            );

            RETURN jsonb_build_object(
                'valid', false,
                'status', 'SESSION_REVOKED',
                'code', 'SESSION_ID_MISMATCH',
                'error', 'Identificador de sessão fornecido diverge do token JWT autenticado.'
            );
        END IF;

        v_effective_session_id := v_jwt_session_id;
    ELSE
        IF p_session_id IS NULL THEN
            RETURN jsonb_build_object(
                'valid', false,
                'status', 'SESSION_GUARD_UNAVAILABLE',
                'code', 'SESSION_GUARD_UNAVAILABLE',
                'reason', 'SESSION_ID_REQUIRED',
                'error', 'Identificador de sessão obrigatório.'
            );
        END IF;
        v_effective_session_id := p_session_id;
    END IF;

    PERFORM pg_advisory_xact_lock(
        hashtext('aeternum_session_guard'),
        hashtext(v_user_id::text)
    );

    SELECT status INTO v_status
    FROM public.users
    WHERE id = v_user_id;

    IF v_status IS NOT NULL AND NOT (lower(v_status) = ANY(ARRAY['active', 'ativo'])) THEN
        RETURN jsonb_build_object(
            'valid', false,
            'status', 'SESSION_REVOKED',
            'code', 'SESSION_REVOKED',
            'reason', 'USER_INACTIVE',
            'error', 'Conta suspensa ou inativa. Acesso negado.'
        );
    END IF;

    SELECT * INTO v_record
    FROM public.user_active_sessions
    WHERE user_id = v_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'valid', false,
            'status', 'SESSION_REVOKED',
            'code', 'NO_ACTIVE_SESSION',
            'error', 'Nenhuma sessão ativa registrada para esta conta.'
        );
    END IF;

    IF v_record.session_id <> v_effective_session_id THEN
        IF v_record.status = 'active'
           AND v_now < (v_record.last_qualified_activity_at + interval '60 minutes') THEN
            INSERT INTO public.session_guard_events (
                user_id,
                session_id,
                event_type,
                metadata,
                created_at
            ) VALUES (
                v_user_id,
                v_effective_session_id,
                'session_already_active',
                jsonb_build_object('outcome', 'SESSION_ALREADY_ACTIVE', 'reason', 'validation_by_secondary_session'),
                v_now
            );

            RETURN jsonb_build_object(
                'valid', false,
                'status', 'SESSION_ALREADY_ACTIVE',
                'code', 'SESSION_ALREADY_ACTIVE',
                'other_device_active', true,
                'error', 'Sessão recusada: já existe outra sessão ativa com prioridade nesta conta.'
            );
        ELSE
            INSERT INTO public.session_guard_events (
                user_id,
                session_id,
                event_type,
                metadata,
                created_at
            ) VALUES (
                v_user_id,
                v_effective_session_id,
                'access_denied_inactive_session',
                jsonb_build_object('outcome', 'SESSION_REVOKED', 'reason', 'stale_or_replaced_jwt'),
                v_now
            );

            RETURN jsonb_build_object(
                'valid', false,
                'status', 'SESSION_REVOKED',
                'code', 'SESSION_REVOKED',
                'revoked', true,
                'error', 'Token JWT pertence a uma sessão anterior já encerrada ou substituída.'
            );
        END IF;
    END IF;

    IF v_record.status = 'released' THEN
        RETURN jsonb_build_object(
            'valid', false,
            'status', 'SESSION_RELEASED',
            'code', 'SESSION_RELEASED',
            'released', true,
            'error', 'Sessão encerrada voluntariamente. Faça login novamente.'
        );
    END IF;

    IF v_record.status IN ('revoked', 'displaced') THEN
        RETURN jsonb_build_object(
            'valid', false,
            'status', 'SESSION_REVOKED',
            'code', 'SESSION_REVOKED',
            'revoked', true,
            'error', 'Sessão revogada. Faça login novamente.'
        );
    END IF;

    -- Verify Supabase Auth session is still alive when caller is authenticated
    IF v_caller_role = 'authenticated' AND v_record.status = 'active' THEN
        v_auth_session_alive := EXISTS (
            SELECT 1
            FROM auth.sessions a
            WHERE a.id = v_effective_session_id
              AND a.user_id = v_user_id
              AND (a.not_after IS NULL OR a.not_after > v_now)
        );

        IF NOT v_auth_session_alive THEN
            UPDATE public.user_active_sessions
            SET status = 'revoked',
                revoked_reason = 'auth_session_missing_or_expired',
                revoked_at = v_now
            WHERE user_id = v_user_id;

            INSERT INTO public.session_guard_events (
                user_id,
                session_id,
                event_type,
                device_fingerprint,
                metadata,
                created_at
            ) VALUES (
                v_user_id,
                v_effective_session_id,
                'session_orphan_reconciled',
                v_record.device_fingerprint,
                jsonb_build_object(
                    'outcome', 'SESSION_REVOKED',
                    'reason', 'auth_session_missing_or_expired',
                    'detected_during', 'validate_session_guard'
                ),
                v_now
            );

            RETURN jsonb_build_object(
                'valid', false,
                'status', 'SESSION_REVOKED',
                'code', 'SESSION_REVOKED',
                'revoked', true,
                'error', 'Sessão de autenticação encerrada ou expirada. Faça login novamente.'
            );
        END IF;
    END IF;

    IF v_record.status = 'expired'
       OR v_now >= (v_record.last_qualified_activity_at + interval '60 minutes') THEN
        IF v_record.status = 'active' THEN
            UPDATE public.user_active_sessions
            SET status = 'expired',
                revoked_reason = 'inactivity_timeout',
                expired_at = v_now
            WHERE user_id = v_user_id;

            INSERT INTO public.session_guard_events (
                user_id,
                session_id,
                event_type,
                metadata,
                created_at
            ) VALUES (
                v_user_id,
                v_effective_session_id,
                'session_expired_inactivity',
                jsonb_build_object(
                    'outcome', 'SESSION_EXPIRED_INACTIVITY',
                    'inactivity_minutes', v_inactivity_minutes,
                    'last_qualified_activity_at', v_record.last_qualified_activity_at,
                    'expired_at', v_now
                ),
                v_now
            );
        END IF;

        RETURN jsonb_build_object(
            'valid', false,
            'status', 'SESSION_EXPIRED_INACTIVITY',
            'code', 'SESSION_EXPIRED_INACTIVITY',
            'expired', true,
            'inactivity_minutes', v_inactivity_minutes,
            'last_qualified_activity_at', v_record.last_qualified_activity_at,
            'error', 'Sessão expirada por atingir 60 minutos de inatividade.'
        );
    END IF;

    v_normalized_activity := lower(btrim(COALESCE(p_activity_type, '')));

    IF COALESCE(p_touch_activity, false) IS TRUE THEN
        IF v_normalized_activity = '' THEN
            v_is_qualified := true;
            v_normalized_activity := 'qualified_activity';
        ELSIF public.is_qualified_activity_type(v_normalized_activity) THEN
            v_is_qualified := true;
        ELSE
            v_is_qualified := false;
        END IF;
    ELSE
        v_is_qualified := false;
    END IF;

    IF v_is_qualified THEN
        v_effective_qualified_at := v_now;
        UPDATE public.user_active_sessions
        SET last_qualified_activity_at = v_now,
            last_active_at = v_now,
            last_presence_check_at = v_now,
            last_activity_type = v_normalized_activity
        WHERE user_id = v_user_id;

        INSERT INTO public.session_guard_events (
            user_id,
            session_id,
            event_type,
            metadata,
            created_at
        ) VALUES (
            v_user_id,
            v_effective_session_id,
            'qualified_activity_recorded',
            jsonb_build_object(
                'outcome', 'SESSION_VALID',
                'activity_type', v_normalized_activity,
                'last_qualified_activity_at', v_now
            ),
            v_now
        );
    ELSE
        v_effective_qualified_at := v_record.last_qualified_activity_at;
        UPDATE public.user_active_sessions
        SET last_presence_check_at = v_now
        WHERE user_id = v_user_id;
    END IF;

    RETURN jsonb_build_object(
        'valid', true,
        'status', 'SESSION_VALID',
        'code', 'SESSION_VALID',
        'session_id', v_effective_session_id,
        'inactivity_minutes', v_inactivity_minutes,
        'qualified_activity_updated', v_is_qualified,
        'last_qualified_activity_at', v_effective_qualified_at,
        'last_presence_check_at', v_now
    );
END;
$$;

REVOKE ALL ON FUNCTION public.validate_session_guard(uuid, boolean, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.validate_session_guard(uuid, boolean, text, text) TO authenticated, service_role;

COMMIT;
