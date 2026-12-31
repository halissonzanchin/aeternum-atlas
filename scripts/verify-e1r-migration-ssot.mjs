#!/usr/bin/env node
// AA-3D-EXP-001 — GATE 02 E1-R (MED-03): Migration SSOT Parity Verifier
// Verifies exactly one canonical E1-R migration file exists in supabase/migrations/,
// computes raw SHA-256 and trimmed MD5 (matching remote md5(trim(statements[1]))),
// and ensures all active references point exclusively to that exact filename.

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.resolve(__dirname, "..");

const MIGRATION_SUFFIX = "_aa_3d_exp_001_e1r_controlled_student_preview.sql";
const MIGRATION_PATTERN = /^\d{14}_aa_3d_exp_001_e1r_controlled_student_preview\.sql$/;
const ANY_REF_PATTERN = /\d{14}_aa_3d_exp_001_e1r_controlled_student_preview\.sql/g;

export const ACTIVE_REFERENCE_FILES = [
  "scripts/verify-aa-3d-exp-001-migrations-pg15.sh",
  "tests/aa_3d_exp_001_e1r_preview_grants_contracts.test.mjs",
  "docs/migrations/aa_3d_exp_001_e1r_grant_template.sql",
  "docs/governance/E1R_CONTROLLED_STUDENT_PREVIEW_OPERATIONAL_CONTRACT.md"
];

function sha256Hex(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

function md5TrimmedHex(text) {
  return crypto.createHash("md5").update(text.trim(), "utf8").digest("hex");
}

export function verifyE1RMigrationSSOT({
  rootDir = DEFAULT_ROOT,
  expectedRemoteVersion = null,
  expectedMd5 = null
} = {}) {
  const migrationsDir = path.join(rootDir, "supabase", "migrations");
  const allFiles = fs.existsSync(migrationsDir) ? fs.readdirSync(migrationsDir) : [];
  const matches = allFiles.filter((name) => name.endsWith(MIGRATION_SUFFIX));

  const errors = [];
  if (matches.length !== 1) {
    errors.push(`Expected exactly 1 E1-R migration file matching *${MIGRATION_SUFFIX}, found ${matches.length}: ${JSON.stringify(matches)}`);
    return { ok: false, errors, migration: null, references: [] };
  }

  const filename = matches[0];
  if (!MIGRATION_PATTERN.test(filename)) {
    errors.push(`Migration filename does not match 14-digit timestamp contract: ${filename}`);
  }

  const version = filename.slice(0, 14);
  const fullPath = path.join(migrationsDir, filename);
  const rawBuffer = fs.readFileSync(fullPath);
  const sqlText = rawBuffer.toString("utf8");
  const sha256 = sha256Hex(rawBuffer);
  const md5Trimmed = md5TrimmedHex(sqlText);

  if (expectedRemoteVersion && version !== expectedRemoteVersion) {
    errors.push(`Local version ${version} does not match expected remote version ${expectedRemoteVersion} (reconcile via git mv)`);
  }
  if (expectedMd5 && md5Trimmed.toLowerCase() !== String(expectedMd5).toLowerCase()) {
    errors.push(`Local trimmed MD5 ${md5Trimmed} does not match expected MD5 ${expectedMd5}`);
  }

  const references = [];
  for (const relPath of ACTIVE_REFERENCE_FILES) {
    const absPath = path.join(rootDir, relPath);
    if (!fs.existsSync(absPath)) {
      errors.push(`Missing active reference file: ${relPath}`);
      references.push({ file: relPath, ok: false, found: [] });
      continue;
    }
    const content = fs.readFileSync(absPath, "utf8");
    const found = Array.from(new Set(content.match(ANY_REF_PATTERN) || []));
    const stale = found.filter((ref) => ref !== filename);
    const hasExact = found.includes(filename);

    if (!hasExact) {
      errors.push(`Active reference ${relPath} does not reference ${filename}`);
    }
    if (stale.length > 0) {
      errors.push(`Active reference ${relPath} contains stale E1-R migration reference(s): ${stale.join(", ")}`);
    }
    references.push({ file: relPath, ok: hasExact && stale.length === 0, found, stale });
  }

  return {
    ok: errors.length === 0,
    errors,
    migration: {
      filename,
      version,
      relative_path: `supabase/migrations/${filename}`,
      sha256,
      md5_trimmed: md5Trimmed
    },
    references
  };
}

function parseCliArgs(argv) {
  let expectedRemoteVersion = null;
  let expectedMd5 = null;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--expected-remote-version" && argv[i + 1]) {
      expectedRemoteVersion = argv[i + 1];
      i += 1;
    } else if (argv[i] === "--expected-md5" && argv[i + 1]) {
      expectedMd5 = argv[i + 1];
      i += 1;
    }
  }
  return { expectedRemoteVersion, expectedMd5 };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = parseCliArgs(process.argv.slice(2));
  const result = verifyE1RMigrationSSOT(args);
  console.log(JSON.stringify(result, null, 2));
  process.exit(result.ok ? 0 : 1);
}
