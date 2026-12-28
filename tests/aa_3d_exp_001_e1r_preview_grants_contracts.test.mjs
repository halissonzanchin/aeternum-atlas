import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createPreviewCatalogHandler } from "../api/preview-catalog.js";
import { createScopedModelIdentityCache, isPreviewGrantIdentity } from "../src/services/previewCachePolicy.js";
import { verifyE1RMigrationSSOT } from "../scripts/verify-e1r-migration-ssot.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const TEST_SECRET = "a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90";
const TEST_BRANCH = "feat/aa-3d-exp-001-e1r-student-preview";
const TEST_JWT = "Bearer header.payload.signature_token_value_123456";
const ESTERNO_UUID = "1fa8b516-b229-4785-bded-e93d538967d1";

function assertDefensiveHeaders(headers) {
  assert.equal(headers["cache-control"], "no-store, no-cache, must-revalidate, private");
  assert.equal(headers["pragma"], "no-cache");
  assert.equal(headers["vary"], "Authorization");
  assert.equal(headers["x-content-type-options"], "nosniff");
  assert.equal(headers["x-frame-options"], "DENY");
  assert.equal(headers["referrer-policy"], "no-referrer");
  assert.equal(headers["x-robots-tag"], "noindex, nofollow");
  assert.equal(headers["cross-origin-resource-policy"], "same-origin");
  assert.equal(headers["content-type"], "application/json; charset=utf-8");
}

function makeRes() {
  const headers = {};
  let body = "";
  return {
    statusCode: 0,
    headers,
    setHeader(k, v) {
      headers[k.toLowerCase()] = v;
    },
    end(chunk = "") {
      body += chunk;
    },
    json() {
      return JSON.parse(body || "{}");
    }
  };
}

test("AA-3D-EXP-001 GATE 02 E1-R — /api/preview-catalog server-side authorization", async (t) => {
  await t.test("Preview env + secret + valid JWT forwards to RPC with anon key (NO service_role)", async () => {
    const calls = [];
    const handler = createPreviewCatalogHandler({
      env: {
        VERCEL_ENV: "preview",
        VERCEL_GIT_COMMIT_REF: TEST_BRANCH,
        ATLAS_PREVIEW_ALLOWED_BRANCHES: TEST_BRANCH,
        ATLAS_PREVIEW_ATTESTATION_SECRET: TEST_SECRET,
        VITE_SUPABASE_URL: "https://example.supabase.co",
        VITE_SUPABASE_ANON_KEY: "anon-key-placeholder"
      },
      fetchImpl: async (url, init) => {
        calls.push({ url, init });
        return {
          ok: true,
          status: 200,
          async json() {
            return url.includes("get_authorized_preview_models")
              ? [{ slug: "esterno-humano-3d", status: "draft" }, { slug: "vertebra-lombar-l3-3d", status: "draft" }]
              : [{ annotation_index: 0, title: "Ángulo esternal (ángulo de Louis)" }];
          }
        };
      }
    });

    const resM = makeRes();
    await handler({ method: "GET", url: "/api/preview-catalog?action=models", headers: { authorization: TEST_JWT } }, resM);
    assert.equal(resM.statusCode, 200);
    assertDefensiveHeaders(resM.headers);
    assert.equal(resM.json().models.length, 2);
    assert.match(calls[0].url, /\/rest\/v1\/rpc\/get_authorized_preview_models$/);
    assert.equal(calls[0].init.headers.apikey, "anon-key-placeholder");
    assert.equal(calls[0].init.headers.Authorization, TEST_JWT);
    assert.deepEqual(JSON.parse(calls[0].init.body), { p_env_attestation: TEST_SECRET });

    const resA = makeRes();
    await handler(
      { method: "GET", url: `/api/preview-catalog?action=annotations&model_id=${ESTERNO_UUID}`, headers: { authorization: TEST_JWT } },
      resA
    );
    assert.equal(resA.statusCode, 200);
    assert.equal(resA.json().annotations.length, 1);
    assert.match(calls[1].url, /\/rest\/v1\/rpc\/get_authorized_preview_annotations$/);
    assert.deepEqual(JSON.parse(calls[1].init.body), { p_env_attestation: TEST_SECRET, p_model_id: ESTERNO_UUID });
  });

  await t.test("Production env returns HTTP 403 and NEVER calls Supabase upstream", async () => {
    let called = false;
    const handler = createPreviewCatalogHandler({
      env: {
        VERCEL_ENV: "production",
        VITE_SUPABASE_URL: "https://example.supabase.co",
        VITE_SUPABASE_ANON_KEY: "anon-key-placeholder"
      },
      fetchImpl: async () => {
        called = true;
        throw new Error("Should not call upstream");
      }
    });

    const res = makeRes();
    await handler({ method: "GET", url: "/api/preview-catalog?action=models", headers: { authorization: TEST_JWT } }, res);
    assert.equal(res.statusCode, 403);
    assert.equal(called, false);
    assert.deepEqual(res.json().models, []);
  });

  await t.test("Spoofed client headers & query flags in Production STILL return HTTP 403", async () => {
    let called = false;
    const handler = createPreviewCatalogHandler({
      env: {
        VERCEL_ENV: "production",
        ATLAS_PREVIEW_ATTESTATION_SECRET: TEST_SECRET,
        VITE_SUPABASE_URL: "https://example.supabase.co",
        VITE_SUPABASE_ANON_KEY: "anon-key-placeholder"
      },
      fetchImpl: async () => {
        called = true;
        throw new Error("Should not call upstream");
      }
    });

    const res = makeRes();
    await handler(
      {
        method: "GET",
        url: "/api/preview-catalog?action=models&env=preview&preview=true&VITE_ENABLE_DRAFT_PREVIEW_GRANTS=true",
        headers: {
          authorization: TEST_JWT,
          "x-vercel-env": "preview",
          "x-preview-grant": "true",
          "x-enable-draft-preview": "true"
        }
      },
      res
    );
    assert.equal(res.statusCode, 403);
    assert.equal(called, false);
  });

  await t.test("Anonymous or malformed Authorization returns HTTP 401 without upstream call", async () => {
    let called = false;
    const handler = createPreviewCatalogHandler({
      env: {
        VERCEL_ENV: "preview",
        VERCEL_GIT_COMMIT_REF: TEST_BRANCH,
        ATLAS_PREVIEW_ALLOWED_BRANCHES: TEST_BRANCH,
        ATLAS_PREVIEW_ATTESTATION_SECRET: TEST_SECRET,
        VITE_SUPABASE_URL: "https://example.supabase.co",
        VITE_SUPABASE_ANON_KEY: "anon-key-placeholder"
      },
      fetchImpl: async () => {
        called = true;
        throw new Error("Should not call upstream");
      }
    });

    for (const auth of [undefined, "", "Bearer short", "Basic abcdef1234567890123456"]) {
      const res = makeRes();
      await handler({ method: "GET", url: "/api/preview-catalog?action=models", headers: auth ? { authorization: auth } : {} }, res);
      assert.equal(res.statusCode, 401);
      assertDefensiveHeaders(res.headers);
      assert.equal(called, false);
    }
  });

  await t.test("Invalid model_id or non-GET method rejected before upstream call", async () => {
    let called = false;
    const handler = createPreviewCatalogHandler({
      env: {
        VERCEL_ENV: "preview",
        VERCEL_GIT_COMMIT_REF: TEST_BRANCH,
        ATLAS_PREVIEW_ALLOWED_BRANCHES: TEST_BRANCH,
        ATLAS_PREVIEW_ATTESTATION_SECRET: TEST_SECRET,
        VITE_SUPABASE_URL: "https://example.supabase.co",
        VITE_SUPABASE_ANON_KEY: "anon-key-placeholder"
      },
      fetchImpl: async () => {
        called = true;
        throw new Error("Should not call upstream");
      }
    });

    const resBadId = makeRes();
    await handler(
      { method: "GET", url: "/api/preview-catalog?action=annotations&model_id=not-a-uuid", headers: { authorization: TEST_JWT } },
      resBadId
    );
    assert.equal(resBadId.statusCode, 400);
    assert.equal(called, false);

    const resPost = makeRes();
    await handler({ method: "POST", url: "/api/preview-catalog?action=models", headers: { authorization: TEST_JWT } }, resPost);
    assert.equal(resPost.statusCode, 405);
    assert.equal(called, false);
  });

  await t.test("MED-01: unauthorized branch, missing ref, missing/wildcard allowlist & header spoof return HTTP 403", async () => {
    const cases = [
      { VERCEL_GIT_COMMIT_REF: "main", ATLAS_PREVIEW_ALLOWED_BRANCHES: TEST_BRANCH },
      { VERCEL_GIT_COMMIT_REF: "feat/other-branch", ATLAS_PREVIEW_ALLOWED_BRANCHES: TEST_BRANCH },
      { VERCEL_GIT_COMMIT_REF: "", ATLAS_PREVIEW_ALLOWED_BRANCHES: TEST_BRANCH },
      { VERCEL_GIT_COMMIT_REF: TEST_BRANCH, ATLAS_PREVIEW_ALLOWED_BRANCHES: "" },
      { VERCEL_GIT_COMMIT_REF: TEST_BRANCH, ATLAS_PREVIEW_ALLOWED_BRANCHES: "*" },
      { VERCEL_GIT_COMMIT_REF: TEST_BRANCH, ATLAS_PREVIEW_ALLOWED_BRANCHES: "feat/*" }
    ];

    for (const override of cases) {
      let called = false;
      const handler = createPreviewCatalogHandler({
        env: {
          VERCEL_ENV: "preview",
          ATLAS_PREVIEW_ATTESTATION_SECRET: TEST_SECRET,
          VITE_SUPABASE_URL: "https://example.supabase.co",
          VITE_SUPABASE_ANON_KEY: "anon-key-placeholder",
          ...override
        },
        fetchImpl: async () => {
          called = true;
          throw new Error("Should not call upstream");
        }
      });
      const res = makeRes();
      await handler(
        {
          method: "GET",
          url: `/api/preview-catalog?action=models&branch=${encodeURIComponent(TEST_BRANCH)}`,
          headers: {
            authorization: TEST_JWT,
            "x-vercel-git-commit-ref": TEST_BRANCH,
            "x-branch": TEST_BRANCH,
            "x-preview-branch": TEST_BRANCH
          }
        },
        res
      );
      assert.equal(res.statusCode, 403);
      assert.equal(res.json().error, "PREVIEW_BRANCH_NOT_AUTHORIZED");
      assertDefensiveHeaders(res.headers);
      assert.equal(called, false);
    }
  });
});

test("AA-3D-EXP-001 GATE 02 E1-R — Static SQL, API, vercel.json & revocation contracts", () => {
  const apiSrc = fs.readFileSync(path.join(rootDir, "api/preview-catalog.js"), "utf8");
  assert.doesNotMatch(apiSrc, /service_role/i, "api/preview-catalog.js MUST NOT reference service_role");
  assert.doesNotMatch(apiSrc, /SERVICE_ROLE_KEY/i);
  assert.match(apiSrc, /env\.VERCEL_ENV/);
  assert.match(apiSrc, /no-store, no-cache, must-revalidate, private/);
  assert.match(apiSrc, /VERCEL_GIT_COMMIT_REF/);
  assert.match(apiSrc, /ATLAS_PREVIEW_ALLOWED_BRANCHES/);

  const vercelJson = JSON.parse(fs.readFileSync(path.join(rootDir, "vercel.json"), "utf8"));
  assert.equal(
    vercelJson.rewrites.some((r) => String(r.source).includes("(?!api/)")),
    true,
    "vercel.json must exclude /api/ from SPA catch-all rewrite"
  );

  const migSql = fs.readFileSync(
    path.join(rootDir, "supabase/migrations/20261228215341_aa_3d_exp_001_e1r_controlled_student_preview.sql"),
    "utf8"
  );
  assert.match(migSql, /expires_at\s+timestamptz\s+NOT NULL/);
  assert.match(migSql, /expires_at\s*<=\s*created_at\s*\+\s*interval\s*'48 hours'/);
  assert.match(migSql, /REVOKE ALL ON TABLE private\.preview_environment_attestation FROM PUBLIC, anon, authenticated/);
  assert.match(migSql, /REVOKE ALL ON TABLE public\.model_preview_grants FROM PUBLIC, anon, authenticated/);
  assert.match(migSql, /session_guard_enforce_active_jwt_session/);
  assert.match(migSql, /public\.is_current_jwt_session_active\(\)/);
  assert.doesNotMatch(migSql, /DROP POLICY IF EXISTS models_3d_select_by_tenant/i, "Must NOT widen public models_3d SELECT policy");
  assert.doesNotMatch(migSql, /DROP POLICY IF EXISTS model_annotations_select_same_institution/i, "Must NOT widen public model_annotations SELECT policy");

  const revokeSql = fs.readFileSync(
    path.join(rootDir, "docs/migrations/aa_3d_exp_001_e1r_revoke_and_rollback.sql"),
    "utf8"
  );
  assert.doesNotMatch(revokeSql, /^\s*DELETE\s+FROM/im, "E1-R revocation template forbids DELETE");
  assert.match(revokeSql, /u\.email\s*=\s*'halissonzanchin@aeternumatlas\.com'/);
  assert.match(revokeSql, /g\.granted_reason\s*=\s*'AA-3D-EXP-001-GATE02-E1R'/);
});

test("AEB-GOV-HOMOLOG-001 — Permanent Academic Homologation Directive & E1-R Contract Invariants", () => {
  const directivePath = path.join(
    rootDir,
    "docs/governance/AEB-GOV-HOMOLOG-001_PERMANENT_ACADEMIC_HOMOLOGATION_DIRECTIVE.md"
  );
  const contractPath = path.join(
    rootDir,
    "docs/governance/E1R_CONTROLLED_STUDENT_PREVIEW_OPERATIONAL_CONTRACT.md"
  );
  assert.equal(fs.existsSync(directivePath), true, "Canonical AEB-GOV-HOMOLOG-001 directive must exist");
  assert.equal(fs.existsSync(contractPath), true, "Canonical E1-R operational contract must exist");

  const directive = fs.readFileSync(directivePath, "utf8");
  const contract = fs.readFileSync(contractPath, "utf8");

  for (const doc of [directive, contract]) {
    assert.match(doc, /AEB-GOV-HOMOLOG-001/);
    assert.match(doc, /halissonzanchin@aeternumatlas\.com/);
    assert.match(doc, /student/i);
    assert.match(doc, /permanente/i);
    assert.match(doc, /tempor[aá]ri/i);
    assert.match(doc, /RLS/);
    assert.match(doc, /Session Guard/);
    assert.match(doc, /isolamento institucional/i);
  }

  assert.match(directive, /resets?,?\s*exclus[oõ]es/i);
  assert.match(directive, /hist[oó]rico acad[eê]mico/i);
  assert.match(directive, /contas espelho/i);
  assert.match(directive, /privil[eé]gios administrativos/i);
  assert.match(directive, /frente independente/i);
  for (const stepNum of ["1.", "2.", "3.", "4.", "5.", "6.", "7."]) {
    assert.equal(directive.includes(`${stepNum} **`), true, `7-step release flow missing step ${stepNum}`);
  }

  assert.match(contract, /S01/);
  assert.match(contract, /S08/);
  assert.match(contract, /48\s*h/i);
  assert.match(contract, /ZERO DELETE/);

  const protectedTablesPattern =
    /\b(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM|TRUNCATE(?:\s+TABLE)?)\s+(?:public\.|auth\.)?(?:users|viewer_learning_sessions|viewer_learning_events|user_favorites|study_sessions|quiz_attempts|flashcard_reviews)\b/i;
  const adminEscalationPattern = /\brole\s*=\s*'(?:admin|super_admin)'/i;

  const sqlFiles = [
    "supabase/migrations/20261228215341_aa_3d_exp_001_e1r_controlled_student_preview.sql",
    "docs/migrations/aa_3d_exp_001_e1r_grant_template.sql",
    "docs/migrations/aa_3d_exp_001_e1r_revoke_and_rollback.sql"
  ];
  for (const relPath of sqlFiles) {
    const sql = fs.readFileSync(path.join(rootDir, relPath), "utf8");
    const sqlWithoutComments = sql.replace(/--.*$/gm, "");
    assert.doesNotMatch(sqlWithoutComments, protectedTablesPattern, `${relPath} MUST NOT mutate users or academic history`);
    assert.doesNotMatch(sqlWithoutComments, adminEscalationPattern, `${relPath} MUST NOT elevate role to admin/super_admin`);
  }

  const grantSql = fs.readFileSync(path.join(rootDir, "docs/migrations/aa_3d_exp_001_e1r_grant_template.sql"), "utf8");
  const revokeSql = fs.readFileSync(path.join(rootDir, "docs/migrations/aa_3d_exp_001_e1r_revoke_and_rollback.sql"), "utf8");
  assert.match(grantSql, /AEB-GOV-HOMOLOG-001/);
  assert.match(revokeSql, /AEB-GOV-HOMOLOG-001/);
});

test("AA-3D-EXP-001 E1-R Remediation — MED-02, MED-03, LOW-02 & PG17 contracts", () => {
  // MED-02 & PG17: migration immutability trigger, lineage, revoke_reason CHECK, pg_catalog.sha256
  const migSql = fs.readFileSync(
    path.join(rootDir, "supabase/migrations/20261228215341_aa_3d_exp_001_e1r_controlled_student_preview.sql"),
    "utf8"
  );
  assert.match(migSql, /previous_grant_id\s+uuid\s+NULL\s+REFERENCES\s+public\.model_preview_grants\(id\)/);
  assert.match(migSql, /model_preview_grants_revoke_reason_required/);
  assert.match(migSql, /guard_model_preview_grants_audit_immutability\(\)/);
  assert.match(migSql, /CREATE\s+TRIGGER\s+trg_model_preview_grants_audit_immutability/i);
  assert.match(migSql, /pg_catalog\.encode\(pg_catalog\.sha256\(pg_catalog\.convert_to\(/);

  // MED-02: grant template performs safe auditable renewal without DELETE
  const grantSql = fs.readFileSync(path.join(rootDir, "docs/migrations/aa_3d_exp_001_e1r_grant_template.sql"), "utf8");
  assert.doesNotMatch(grantSql, /^\s*DELETE\s+FROM/im, "E1-R grant/renewal template forbids DELETE");
  assert.match(grantSql, /EXPIRED_SUPERSEDED_BY_RENEWAL/);
  assert.match(grantSql, /previous_grant_id/);
  assert.match(grantSql, /ON CONFLICT \(user_id, model_id\) WHERE revoked_at IS NULL DO NOTHING/);

  // MED-03: SSOT migration parity across all active references
  const ssot = verifyE1RMigrationSSOT({ rootDir });
  assert.equal(ssot.ok, true, `MED-03 SSOT parity failed: ${JSON.stringify(ssot.errors)}`);
  assert.equal(ssot.references.length, 4);

  // LOW-02: temporary preview_grant identities MUST NEVER be cached
  const cache = createScopedModelIdentityCache({
    normalizeRole: (r) => r || "anon",
    getUserInstitutionId: (u) => u?.institutionId || "none",
    ttlMs: 60_000
  });
  const user = { id: "u-1", role: "student", institutionId: "inst-1" };
  const activeIdentity = {
    modelUuid: "00000000-0000-4000-8000-000000000001",
    slug: "coracao-humano-superficial",
    source: "supabase",
    modelRecord: { status: "active", isPreviewGrant: false }
  };
  const previewIdentity = {
    modelUuid: ESTERNO_UUID,
    slug: "esterno-humano-3d",
    source: "preview_grant",
    modelRecord: { status: "draft", isPreviewGrant: true }
  };
  assert.equal(isPreviewGrantIdentity(activeIdentity), false);
  assert.equal(isPreviewGrantIdentity(previewIdentity), true);
  assert.equal(cache.set("coracao-humano-superficial", activeIdentity, user), true);
  assert.deepEqual(cache.get("coracao-humano-superficial", user), activeIdentity);

  // Storing a preview_grant identity must return false, NOT cache, and evict prior entry
  assert.equal(cache.set("esterno-humano-3d", activeIdentity, user), true);
  assert.equal(cache.set("esterno-humano-3d", previewIdentity, user), false);
  assert.equal(cache.get("esterno-humano-3d", user), null);
  assert.equal(cache.get(ESTERNO_UUID, user), null);

  // Even if injected directly, get() must purge and return null
  cache.data.set(cache.buildKey("esterno-humano-3d", user), { identity: previewIdentity, timestamp: Date.now() });
  assert.equal(cache.get("esterno-humano-3d", user), null);

  const modelServiceSrc = fs.readFileSync(path.join(rootDir, "src/services/modelService.js"), "utf8");
  const annServiceSrc = fs.readFileSync(path.join(rootDir, "src/services/modelAnnotationService.js"), "utf8");
  assert.match(modelServiceSrc, /createScopedModelIdentityCache/);
  assert.match(modelServiceSrc, /resp\.status === 401 \|\| resp\.status === 403/);
  assert.match(modelServiceSrc, /SIGNED_OUT/);
  assert.match(modelServiceSrc, /TOKEN_REFRESHED/);
  assert.match(annServiceSrc, /clearModelIdentityCache/);
  assert.match(annServiceSrc, /resp\.status === 401 \|\| resp\.status === 403/);
});
