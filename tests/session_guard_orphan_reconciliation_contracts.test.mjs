import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const migSql = fs.readFileSync(
  path.join(rootDir, "supabase/migrations/20261229025848_session_guard_orphan_reconciliation.sql"),
  "utf8"
);
const rollbackSql = fs.readFileSync(
  path.join(rootDir, "docs/migrations/rollback_20261229010000_session_guard_orphan_reconciliation.sql"),
  "utf8"
);
const authService = fs.readFileSync(path.join(rootDir, "src/services/auth/authService.js"), "utf8");
const sessionGuardService = fs.readFileSync(path.join(rootDir, "src/services/session/sessionGuardService.js"), "utf8");
const appJsx = fs.readFileSync(path.join(rootDir, "src/App.jsx"), "utf8");
const loginJsx = fs.readFileSync(path.join(rootDir, "src/pages/login/Login.jsx"), "utf8");

test("Session Guard × Supabase Auth definitive fix contracts", async (t) => {
  await t.test("Migration SQL is universal (zero user exceptions), zero DELETE, and enforces auth.sessions liveness", () => {
    const noComments = migSql.replace(/--.*$/gm, "");
    assert.doesNotMatch(noComments, /^\s*DELETE\s+FROM/im, "Migration must not contain DELETE");
    assert.doesNotMatch(noComments, /halissonzanchin|a3911a5c-a3d0-4318-9d45-f6be6ac38fb4/i, "Zero user-specific exceptions allowed");
    assert.match(noComments, /'session_orphan_reconciled'/);
    assert.match(noComments, /pg_advisory_xact_lock/);
    assert.match(noComments, /interval\s+'60 minutes'/);
    assert.match(noComments, /interval\s+'90 seconds'/);
    assert.match(noComments, /FROM\s+auth\.sessions/i);
    assert.match(noComments, /titular_auth_session_alive/);
    assert.match(noComments, /REVOKE ALL ON FUNCTION public\.is_current_jwt_session_active\(\) FROM PUBLIC, anon;/);
    assert.match(noComments, /REVOKE ALL ON FUNCTION public\.register_or_transfer_session\(/);
    assert.match(noComments, /REVOKE ALL ON FUNCTION public\.validate_session_guard\(/);
  });

  await t.test("Rollback SQL is non-destructive (ZERO DELETE) and restores prior RPC signatures", () => {
    const noComments = rollbackSql.replace(/--.*$/gm, "");
    assert.doesNotMatch(noComments, /^\s*DELETE\s+FROM/im, "Rollback forbids DELETE");
    assert.match(noComments, /CREATE OR REPLACE FUNCTION public\.is_current_jwt_session_active\(\)/);
    assert.match(noComments, /CREATE OR REPLACE FUNCTION public\.register_or_transfer_session\(/);
    assert.match(noComments, /CREATE OR REPLACE FUNCTION public\.validate_session_guard\(/);
  });

  await t.test("Ordinary client logouts use scope: local and modal dismiss never invokes revoke_active_session or global signOut", () => {
    assert.match(authService, /export async function clearLocalBlockedSession\(\)/);
    assert.match(authService, /export async function logoutUser\(\)[\s\S]*?supabase\.auth\.signOut\(\{\s*scope:\s*"local"\s*\}\)/);
    assert.doesNotMatch(authService, /supabase\.auth\.signOut\(\s*\)/, "No bare global signOut() allowed in authService.js");

    assert.match(appJsx, /clearLocalBlockedSession/);
    assert.match(appJsx, /<SessionGuardProvider onLogout=\{handleLocalSessionDismiss\}>/);
    assert.match(appJsx, /onReauthenticate=\{handleLocalSessionDismiss\}/);
    assert.match(appJsx, /onLogout=\{handleLocalSessionDismiss\}/);
    assert.match(appJsx, /import\s+\{\s*sessionGuardService\s*\}\s+from\s+"\.\/services\/session\/sessionGuardService"/);
  });

  await t.test("revokeSession recovers lost in-memory session_id and refuses to revoke on SESSION_ALREADY_ACTIVE", () => {
    assert.match(sessionGuardService, /previousStatus === SESSION_GUARD_STATES\.SESSION_ALREADY_ACTIVE/);
    assert.match(sessionGuardService, /if \(!sessionId\)[\s\S]*?supabase\.auth\.getSession\(\)/);
    assert.match(sessionGuardService, /extractSessionIdFromToken\(sessionData\?\.session\?\.access_token\)/);
    assert.match(sessionGuardService, /supabase\.rpc\("revoke_active_session"/);
    assert.match(sessionGuardService, /for \(let attempt = 0; attempt < 2; attempt \+= 1\)/);
  });

  await t.test("Login redirects already-authenticated users and reuses valid local session before signInWithPassword", () => {
    assert.match(appJsx, /<Login navigate=\{navigate\} onAuth=\{handleAuth\} user=\{user\} authReady=\{authReady\} \/>/);
    assert.match(loginJsx, /if \(isResetModeIntent \|\| !authReady \|\| !user\?\.id\) return;/);
    assert.match(loginJsx, /const restoredUser = await restoreAuthSession\(\);/);
    // Password reset keeps scope: global intentionally
    assert.match(loginJsx, /submitResetPassword[\s\S]*?signOut\(\{\s*scope:\s*"global"\s*\}\)/);
  });
});
