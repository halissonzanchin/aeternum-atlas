import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createPreviewCatalogHandler } from "../api/preview-catalog.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const TEST_SECRET = "a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90";
const TEST_JWT = "Bearer header.payload.signature_token_value_123456";
const ESTERNO_UUID = "1fa8b516-b229-4785-bded-e93d538967d1";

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
    assert.equal(resM.headers["cache-control"], "no-store, private");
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
      assert.equal(called, false);
    }
  });

  await t.test("Invalid model_id or non-GET method rejected before upstream call", async () => {
    let called = false;
    const handler = createPreviewCatalogHandler({
      env: {
        VERCEL_ENV: "preview",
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
});

test("AA-3D-EXP-001 GATE 02 E1-R — Static SQL, API, vercel.json & revocation contracts", () => {
  const apiSrc = fs.readFileSync(path.join(rootDir, "api/preview-catalog.js"), "utf8");
  assert.doesNotMatch(apiSrc, /service_role/i, "api/preview-catalog.js MUST NOT reference service_role");
  assert.doesNotMatch(apiSrc, /SERVICE_ROLE_KEY/i);
  assert.match(apiSrc, /env\.VERCEL_ENV/);
  assert.match(apiSrc, /no-store,\s*private/);

  const vercelJson = JSON.parse(fs.readFileSync(path.join(rootDir, "vercel.json"), "utf8"));
  assert.equal(
    vercelJson.rewrites.some((r) => String(r.source).includes("(?!api/)")),
    true,
    "vercel.json must exclude /api/ from SPA catch-all rewrite"
  );

  const migSql = fs.readFileSync(
    path.join(rootDir, "supabase/migrations/20261228200000_aa_3d_exp_001_e1r_controlled_student_preview.sql"),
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
    "supabase/migrations/20261228200000_aa_3d_exp_001_e1r_controlled_student_preview.sql",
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
