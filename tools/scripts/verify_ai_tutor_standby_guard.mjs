import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";

/**
 * Aeternum Atlas — P0.22-AEB-ARCH-009-V75-SECURITY-PR
 * Permanent Anti-Regression Security Guard for Edge Function `ai-tutor`.
 *
 * Enforces:
 * 1. Static structural presence & execution order (standby gate BEFORE Safe Engine and RAG).
 * 2. Cryptographic SHA-256 digest reporting of the verified candidate artifact.
 * 3. Non-textual behavioral verification (rejects deceptive dead-comment or no-op candidates).
 * 4. Negative regression self-tests proving incompatible v73-like candidates are rejected fail-closed.
 */

function stripJsComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:\\])\/\/.*$/gm, "$1");
}

export function sha256File(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

export function verifyStandbyGuardContent(rawContent, label = "<memory>") {
  const activeCode = stripJsComments(rawContent);
  const requiredTokens = [
    "ATLAS_AI_SERVER_STANDBY",
    "AI_TUTOR_SERVER_STANDBY",
    "SERVER_STANDBY",
    "X-Aeternum-Server-Standby"
  ];
  const missingSymbols = requiredTokens.filter((tok) => !activeCode.includes(tok));

  const handlerStart = Math.max(0, activeCode.indexOf("function handleAiTutorRequest"));
  const handlerBody = activeCode.slice(handlerStart);

  const standbyCheckIdx = handlerBody.indexOf("isServerStandby");
  const standbyRespIdx = handlerBody.indexOf("AI_TUTOR_SERVER_STANDBY");
  const safeEngineIdx = handlerBody.indexOf("safeEngine.query(");
  const ragIdx = handlerBody.indexOf("retrieveKnowledge(");
  const adminClientIdx = handlerBody.indexOf("const adminClient");

  // Verify executable conditional return 503 with AI_TUTOR_SERVER_STANDBY exists in active (non-comment) code
  const hasExecutableGate =
    /if\s*\(\s*isServerStandby\s*\)\s*\{[\s\S]{0,1200}AI_TUTOR_SERVER_STANDBY[\s\S]{0,600}503/.test(handlerBody);

  const orderValid =
    standbyCheckIdx !== -1 &&
    standbyRespIdx !== -1 &&
    (adminClientIdx === -1 || standbyRespIdx < adminClientIdx) &&
    (safeEngineIdx === -1 || standbyRespIdx < safeEngineIdx) &&
    (ragIdx === -1 || standbyRespIdx < ragIdx);

  if (missingSymbols.length > 0) {
    return { ok: false, code: "STANDBY_GUARD_MISSING", label, missingSymbols, hasExecutableGate, orderValid };
  }
  if (!hasExecutableGate) {
    return { ok: false, code: "STANDBY_GATE_NOT_EXECUTABLE", label, missingSymbols: [], hasExecutableGate, orderValid };
  }
  if (!orderValid) {
    return { ok: false, code: "STANDBY_GUARD_MISORDERED", label, missingSymbols: [], hasExecutableGate, orderValid };
  }
  return { ok: true, code: "STANDBY_GUARD_VERIFIED", label, missingSymbols: [], hasExecutableGate: true, orderValid: true };
}

export function verifyStandbyGuardFile(filePath) {
  const abs = path.resolve(filePath);
  if (!fs.existsSync(abs)) {
    return { ok: false, code: "FILE_NOT_FOUND", file: abs, sha256: null };
  }
  const raw = fs.readFileSync(abs, "utf8");
  const res = verifyStandbyGuardContent(raw, abs);
  return { ...res, file: abs, sha256: sha256File(abs), bytes: fs.statSync(abs).size };
}

export function runNegativeSelfTests(referenceContent) {
  // NEG-1: Unpatched v73 (strip standby lines from reference)
  const v73Simulated = referenceContent
    .replace(/ATLAS_AI_SERVER_STANDBY/g, "REMOVED_VAR")
    .replace(/AI_TUTOR_SERVER_STANDBY/g, "REMOVED_CODE");
  const r1 = verifyStandbyGuardContent(v73Simulated, "NEG-1:unpatched-v73");

  // NEG-2: Deceptive dead-comment candidate (contains all 4 tokens in comments only)
  const deceptiveComment = v73Simulated.replace(
    "export async function handleAiTutorRequest(",
    "/* FAKE: ATLAS_AI_SERVER_STANDBY AI_TUTOR_SERVER_STANDBY SERVER_STANDBY X-Aeternum-Server-Standby */\nexport async function handleAiTutorRequest("
  );
  const r2 = verifyStandbyGuardContent(deceptiveComment, "NEG-2:deceptive-comment");

  // NEG-3: Deceptive no-op dead string (tokens in non-enforcing const without `if (isServerStandby) { ... 503 }`)
  const deceptiveNoOp = v73Simulated.replace(
    "const adminClient =",
    'const _noop = "ATLAS_AI_SERVER_STANDBY AI_TUTOR_SERVER_STANDBY SERVER_STANDBY X-Aeternum-Server-Standby";\n  const adminClient ='
  );
  const r3 = verifyStandbyGuardContent(deceptiveNoOp, "NEG-3:deceptive-noop");

  // NEG-4: Misordered gate placed AFTER safeEngine.query and retrieveKnowledge
  const misordered = v73Simulated +
    '\nfunction _late() { const isServerStandby = true; if (isServerStandby) { return jsonResponse({ code: "AI_TUTOR_SERVER_STANDBY", knowledgeState: "SERVER_STANDBY", env: "ATLAS_AI_SERVER_STANDBY" }, 503, { "X-Aeternum-Server-Standby": "ACTIVE" }); } }\n';
  const r4 = verifyStandbyGuardContent(misordered, "NEG-4:misordered-after-rag");

  const checks = [
    { id: "NEG-1", name: "Unpatched v73 rejected", pass: !r1.ok, result: r1 },
    { id: "NEG-2", name: "Deceptive dead-comment candidate rejected", pass: !r2.ok, result: r2 },
    { id: "NEG-3", name: "Deceptive no-op (non-enforcing) candidate rejected", pass: !r3.ok, result: r3 },
    { id: "NEG-4", name: "Misordered standby after Safe Engine/RAG rejected", pass: !r4.ok, result: r4 }
  ];
  return { allPassed: checks.every((c) => c.pass), checks };
}

export function runDenoBehavioralTest(repoRoot) {
  const testFile = path.join(repoRoot, "supabase", "functions", "ai-tutor", "standby_guard.test.ts");
  const denoConfig = path.join(repoRoot, "supabase", "functions", "ai-tutor", "deno.json");
  const res = spawnSync("deno", ["test", "--config", denoConfig, testFile], { encoding: "utf8" });
  return {
    ok: res.status === 0,
    exitCode: res.status,
    stdout: (res.stdout || "").trim(),
    stderr: (res.stderr || "").trim()
  };
}

// CLI entrypoint
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"))) {
  const args = process.argv.slice(2);
  const target = args.find((a) => !a.startsWith("--")) || "supabase/functions/ai-tutor/index.ts";
  const wantNeg = args.includes("--negative-tests");
  const wantDeno = args.includes("--behavioral-deno");

  const mainRes = verifyStandbyGuardFile(target);
  const output = { targetVerification: mainRes };

  if (!mainRes.ok) {
    console.error(JSON.stringify(output, null, 2));
    process.exit(1);
  }

  if (wantNeg) {
    const negRes = runNegativeSelfTests(fs.readFileSync(mainRes.file, "utf8"));
    output.negativeSelfTests = negRes;
    if (!negRes.allPassed) {
      console.error(JSON.stringify(output, null, 2));
      process.exit(1);
    }
  }

  if (wantDeno) {
    const repoRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "../..");
    const denoRes = runDenoBehavioralTest(repoRoot);
    output.denoBehavioralTest = denoRes;
    if (!denoRes.ok) {
      console.error(JSON.stringify(output, null, 2));
      process.exit(1);
    }
  }

  console.log(JSON.stringify(output, null, 2));
}
