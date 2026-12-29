-- ==============================================================================
-- AETERNUM ATLAS — NON-DESTRUCTIVE ROLLBACK
-- Target: 20261229010000_session_guard_orphan_reconciliation.sql
-- Guarantees: ZERO DELETE statements; preserves session_orphan_reconciled audit rows.
-- Restores is_current_jwt_session_active, register_or_transfer_session, and
-- validate_session_guard to their 20261117210000 behavior.
-- ==============================================================================

BEGIN;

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

    v_now := public.session_guard_now();
    IF v_now >= (v_session_row.last_qualified_activity_at + interval '60 minutes') THEN
        RETURN false;
    END IF;

    RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.is_current_jwt_session_active() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_current_jwt_session_active() TO authenticated, service_role;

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
    v_safe_fingerprint text;
    v_record public.user_active_sessions%ROWTYPE;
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

    PERFORM pg_advisory_xact_lock(
        hashtext('aeternum_session_guard'),
        hashtext(v_user_id::text)
    );

    SELECT role, status, COALESCE(license_tier, 'student'), COALESCE(session_guard_enabled, true)
    INTO v_role, v_status, v_license_tier, v_session_guard_enabled
    FROM public.users
    WHERE id = v_user_id;

    IF v_status IS NOT NULL AND NOT (lower(v_status) = ANY(ARRAY['active', 'ativo'])) THEN
        RETURN jsonb_build_object(
            'status', 'SESSION_REVOKED',
            'code', 'SESSION_REVOKED',
            'reason', 'USER_INACTIVE',
            'valid', false,
            'allowed', false,
            'error', 'Conta de usuário inativa ou suspensa.'
        );
    END IF;

    SELECT * INTO v_record
    FROM public.user_active_sessions
    WHERE user_id = v_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        INSERT INTO public.user_active_sessions (
            user_id, session_id, device_fingerprint, ip_address, status,
            created_at, last_active_at, last_qualified_activity_at, last_presence_check_at,
            inactivity_timeout_minutes, last_activity_type, transfer_count_today, transfers_reset_date, metadata
        ) VALUES (
            v_user_id, v_effective_session_id, v_safe_fingerprint, NULL, 'active',
            v_now, v_now, v_now, v_now,
            v_inactivity_minutes, 'initial_login', 0, v_now::date,
            jsonb_build_object('policy', 'FIRST_SESSION_WINS', 'inactivity_minutes', v_inactivity_minutes)
        );
        RETURN jsonb_build_object(
            'status', 'SESSION_GRANTED', 'code', 'SESSION_GRANTED', 'valid', true, 'allowed', true,
            'active_session_id', v_effective_session_id, 'inactivity_minutes', v_inactivity_minutes,
            'last_qualified_activity_at', v_now, 'last_presence_check_at', v_now
        );
    END IF;

    IF v_record.session_id = v_effective_session_id THEN
        IF v_record.status = 'released' THEN
            RETURN jsonb_build_object('status', 'SESSION_RELEASED', 'code', 'SESSION_RELEASED', 'valid', false, 'allowed', false, 'released', true);
        END IF;
        IF v_record.status IN ('revoked', 'displaced') THEN
            RETURN jsonb_build_object('status', 'SESSION_REVOKED', 'code', 'SESSION_REVOKED', 'valid', false, 'allowed', false, 'revoked', true);
        END IF;
        IF v_record.status = 'expired' OR v_now >= (v_record.last_qualified_activity_at + interval '60 minutes') THEN
            IF v_record.status = 'active' THEN
                UPDATE public.user_active_sessions SET status = 'expired', revoked_reason = 'inactivity_timeout', expired_at = v_now WHERE user_id = v_user_id;
            END IF;
            RETURN jsonb_build_object('status', 'SESSION_EXPIRED_INACTIVITY', 'code', 'SESSION_EXPIRED_INACTIVITY', 'valid', false, 'allowed', false, 'expired', true);
        END IF;
        UPDATE public.user_active_sessions SET last_presence_check_at = v_now WHERE user_id = v_user_id;
        RETURN jsonb_build_object('status', 'SESSION_VALID', 'code', 'SESSION_VALID', 'valid', true, 'allowed', true, 'active_session_id', v_effective_session_id);
    END IF;

    IF v_record.status = 'active' AND v_now < (v_record.last_qualified_activity_at + interval '60 minutes') THEN
        RETURN jsonb_build_object(
            'status', 'SESSION_ALREADY_ACTIVE', 'code', 'SESSION_ALREADY_ACTIVE',
            'valid', false, 'allowed', false, 'other_device_active', true,
            'inactivity_minutes', v_inactivity_minutes,
            'error', 'Esta conta já possui uma sessão ativa em outro dispositivo. A primeira sessão permanece preservada.'
        );
    END IF;

    UPDATE public.user_active_sessions
    SET session_id = v_effective_session_id, device_fingerprint = v_safe_fingerprint, ip_address = NULL,
        status = 'active', created_at = v_now, last_active_at = v_now, last_qualified_activity_at = v_now,
        last_presence_check_at = v_now, inactivity_timeout_minutes = v_inactivity_minutes,
        last_activity_type = 'initial_login', revoked_reason = NULL, released_at = NULL, expired_at = NULL, revoked_at = NULL
    WHERE user_id = v_user_id;

    RETURN jsonb_build_object('status', 'SESSION_GRANTED', 'code', 'SESSION_GRANTED', 'valid', true, 'allowed', true, 'active_session_id', v_effective_session_id);
END;
$$;

REVOKE ALL ON FUNCTION public.register_or_transfer_session(uuid, text, text, boolean, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_or_transfer_session(uuid, text, text, boolean, jsonb) TO authenticated, service_role;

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
    v_jwt_session_id uuid;
    v_effective_session_id uuid;
    v_status text;
    v_record public.user_active_sessions%ROWTYPE;
    v_is_qualified boolean := false;
    v_normalized_activity text;
    v_effective_qualified_at timestamptz;
BEGIN
    v_user_id := auth.uid();
    v_caller_role := auth.role();
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('valid', false, 'status', 'SESSION_GUARD_UNAVAILABLE', 'code', 'SESSION_GUARD_UNAVAILABLE');
    END IF;
    v_jwt_session_id := NULLIF(auth.jwt() ->> 'session_id', '')::uuid;
    IF v_caller_role = 'authenticated' THEN
        IF v_jwt_session_id IS NULL THEN
            RETURN jsonb_build_object('valid', false, 'status', 'SESSION_GUARD_UNAVAILABLE', 'code', 'SESSION_GUARD_UNAVAILABLE');
        END IF;
        IF p_session_id IS NOT NULL AND p_session_id <> v_jwt_session_id THEN
            RETURN jsonb_build_object('valid', false, 'status', 'SESSION_REVOKED', 'code', 'SESSION_ID_MISMATCH');
        END IF;
        v_effective_session_id := v_jwt_session_id;
    ELSE
        v_effective_session_id := p_session_id;
    END IF;

    PERFORM pg_advisory_xact_lock(hashtext('aeternum_session_guard'), hashtext(v_user_id::text));
    SELECT status INTO v_status FROM public.users WHERE id = v_user_id;
    IF v_status IS NOT NULL AND NOT (lower(v_status) = ANY(ARRAY['active', 'ativo'])) THEN
        RETURN jsonb_build_object('valid', false, 'status', 'SESSION_REVOKED', 'code', 'SESSION_REVOKED');
    END IF;
    SELECT * INTO v_record FROM public.user_active_sessions WHERE user_id = v_user_id FOR UPDATE;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('valid', false, 'status', 'SESSION_REVOKED', 'code', 'NO_ACTIVE_SESSION');
    END IF;
    IF v_record.session_id <> v_effective_session_id THEN
        IF v_record.status = 'active' AND v_now < (v_record.last_qualified_activity_at + interval '60 minutes') THEN
            RETURN jsonb_build_object('valid', false, 'status', 'SESSION_ALREADY_ACTIVE', 'code', 'SESSION_ALREADY_ACTIVE', 'other_device_active', true);
        END IF;
        RETURN jsonb_build_object('valid', false, 'status', 'SESSION_REVOKED', 'code', 'SESSION_REVOKED', 'revoked', true);
    END IF;
    IF v_record.status = 'released' THEN
        RETURN jsonb_build_object('valid', false, 'status', 'SESSION_RELEASED', 'code', 'SESSION_RELEASED', 'released', true);
    END IF;
    IF v_record.status IN ('revoked', 'displaced') THEN
        RETURN jsonb_build_object('valid', false, 'status', 'SESSION_REVOKED', 'code', 'SESSION_REVOKED', 'revoked', true);
    END IF;
    IF v_record.status = 'expired' OR v_now >= (v_record.last_qualified_activity_at + interval '60 minutes') THEN
        IF v_record.status = 'active' THEN
            UPDATE public.user_active_sessions SET status = 'expired', revoked_reason = 'inactivity_timeout', expired_at = v_now WHERE user_id = v_user_id;
        END IF;
        RETURN jsonb_build_object('valid', false, 'status', 'SESSION_EXPIRED_INACTIVITY', 'code', 'SESSION_EXPIRED_INACTIVITY', 'expired', true);
    END IF;

    v_normalized_activity := lower(btrim(COALESCE(p_activity_type, '')));
    v_is_qualified := COALESCE(p_touch_activity, false) IS TRUE AND (v_normalized_activity = '' OR public.is_qualified_activity_type(v_normalized_activity));
    IF v_is_qualified THEN
        v_effective_qualified_at := v_now;
        UPDATE public.user_active_sessions SET last_qualified_activity_at = v_now, last_active_at = v_now, last_presence_check_at = v_now, last_activity_type = COALESCE(NULLIF(v_normalized_activity, ''), 'qualified_activity') WHERE user_id = v_user_id;
    ELSE
        v_effective_qualified_at := v_record.last_qualified_activity_at;
        UPDATE public.user_active_sessions SET last_presence_check_at = v_now WHERE user_id = v_user_id;
    END IF;
    RETURN jsonb_build_object('valid', true, 'status', 'SESSION_VALID', 'code', 'SESSION_VALID', 'session_id', v_effective_session_id, 'qualified_activity_updated', v_is_qualified, 'last_qualified_activity_at', v_effective_qualified_at, 'last_presence_check_at', v_now);
END;
$$;

REVOKE ALL ON FUNCTION public.validate_session_guard(uuid, boolean, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.validate_session_guard(uuid, boolean, text, text) TO authenticated, service_role;

COMMIT;
