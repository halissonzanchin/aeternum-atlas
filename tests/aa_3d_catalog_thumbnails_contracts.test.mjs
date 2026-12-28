import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { LOCAL_MODELS } from "../src/data/localModels.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

test("AEB-GOV-CATALOG-THUMBNAIL-001 — Real cadaveric thumbnails required for all local models", () => {
  assert.ok(LOCAL_MODELS.length >= 3, "LOCAL_MODELS must contain the active baseline models");
  for (const model of LOCAL_MODELS) {
    assert.equal(typeof model.thumbnailUrl, "string", `${model.slug}: thumbnailUrl must be string`);
    assert.match(model.thumbnailUrl, /^https:\/\/media\.sketchfab\.com\/models\//, `${model.slug}: must use real Sketchfab thumbnail URL`);
    assert.equal(model.coverImageUrl, model.thumbnailUrl, `${model.slug}: coverImageUrl must match thumbnailUrl`);
    if (model.sketchfabUid) {
      assert.equal(
        model.thumbnailUrl.includes(`/models/${model.sketchfabUid}/`),
        true,
        `${model.slug}: thumbnailUrl must match sketchfabUid ${model.sketchfabUid}`
      );
    }
  }
});

test("AEB-GOV-CATALOG-THUMBNAIL-001 — Migration, conditioned rollback & permanent standard", () => {
  const migSql = fs.readFileSync(
    path.join(rootDir, "supabase/migrations/20261228222014_aa_3d_catalog_real_thumbnails_standard.sql"),
    "utf8"
  );
  const migNoComments = migSql.replace(/--.*$/gm, "");
  assert.doesNotMatch(migNoComments, /\b(DELETE|DROP|ALTER|REVOKE|TRUNCATE)\b/i);
  assert.equal((migNoComments.match(/AND\s+thumbnail_url\s+IS\s+NULL/gi) || []).length, 3);
  assert.equal((migNoComments.match(/AND\s+status\s*=\s*'active'/gi) || []).length, 3);

  const rollbackSql = fs.readFileSync(
    path.join(rootDir, "docs/migrations/aa_3d_catalog_real_thumbnails_rollback.sql"),
    "utf8"
  );
  const rollbackNoComments = rollbackSql.replace(/--.*$/gm, "");
  assert.doesNotMatch(rollbackNoComments, /^\s*DELETE\s+FROM/im, "Rollback forbids DELETE");
  assert.equal(
    (rollbackNoComments.match(/AND\s+thumbnail_url\s*=\s*'https:\/\/media\.sketchfab\.com\/models\//gi) || []).length,
    3,
    "Rollback must match exact applied URLs so later legitimate updates are never overwritten"
  );

  const stdPath = path.join(
    rootDir,
    "docs/governance/AEB-GOV-CATALOG-THUMBNAIL-001_REAL_CADAVERIC_THUMBNAIL_STANDARD.md"
  );
  assert.equal(fs.existsSync(stdPath), true);
  const std = fs.readFileSync(stdPath, "utf8");
  for (const token of ["1024", "576", "16:9", "JPEG", "WebP", "fundo neutro escuro", "AEB-GOV-CATALOG-THUMBNAIL-001"]) {
    assert.equal(std.includes(token), true, `Standard doc missing required token: ${token}`);
  }
});
