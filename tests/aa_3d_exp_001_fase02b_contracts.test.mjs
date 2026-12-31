import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  mergeCatalogWithLocalModels,
  LOCAL_MODELS,
  STERNUM_MODEL_SLUG,
  LUMBAR_L3_MODEL_SLUG,
  FEMALE_REPRODUCTIVE_MODEL_SLUG,
  getCanonicalModelFamilyKey
} from "../src/data/localModels.js";
import {
  BASELINE_AUTHORIZED_CATALOG,
  deduplicateCatalogModels,
  resetSpatialCatalog,
  getSpatialCatalog
} from "../src/services/spatial/spatialCatalogService.js";
import { resolveSpatialGuidance } from "../src/services/spatial/spatialModelResolver.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

test("AA-3D-EXP-001 FASE 02B — COR-02: Fail-closed catalog & direct route security", async (t) => {
  await t.test("mergeCatalogWithLocalModels([]) retorna [] (sem fallback LOCAL_MODELS)", () => {
    assert.deepEqual(mergeCatalogWithLocalModels([]), []);
    assert.deepEqual(mergeCatalogWithLocalModels(null), []);
    assert.deepEqual(mergeCatalogWithLocalModels(undefined), []);
  });

  await t.test("Modelos draft/archived são excluídos quando includeInactive=false", () => {
    const out = mergeCatalogWithLocalModels([
      {
        id: "b2f053a9-4379-46fe-9b9a-caa142cb3ab7",
        slug: STERNUM_MODEL_SLUG,
        title: "Esterno — Modelo 3D",
        status: "draft",
        isActive: false,
        catalogSource: "supabase"
      },
      {
        id: "3e871209-1868-4489-99a6-3b288aa218b8",
        slug: LUMBAR_L3_MODEL_SLUG,
        title: "Terceira vértebra lombar (L3) — Modelo 3D",
        status: "archived",
        isActive: false,
        catalogSource: "supabase"
      }
    ]);
    assert.equal(out.length, 0);
  });

  await t.test("modelService.js remove fallback fail-open e escopa cache por usuário/tenant", () => {
    const src = fs.readFileSync(path.join(rootDir, "src/services/modelService.js"), "utf8");
    assert.doesNotMatch(src, /return mergeCatalogWithLocalModels\(\[\]/, "loadModelsQuery não pode chamar mergeCatalogWithLocalModels([])");
    assert.doesNotMatch(src, /source\s*=\s*["']local_reference["']/, "resolveModelIdentity não pode retornar local_reference como autorização");
    assert.match(src, /export function clearModelIdentityCache\(/);
    assert.match(src, /export function invalidateModelCache\(/);
    assert.match(src, /resetSpatialCatalog\(\)/);
    assert.match(src, /models_3d/, "models_3d deve ser consultada como fonte canônica");
  });

  await t.test("Reprodutor feminino preserva slug histórico e Esterno/L3 entram em draft local", () => {
    const fem = LOCAL_MODELS.find(m => m.slug === FEMALE_REPRODUCTIVE_MODEL_SLUG);
    const est = LOCAL_MODELS.find(m => m.slug === STERNUM_MODEL_SLUG);
    const l3 = LOCAL_MODELS.find(m => m.slug === LUMBAR_L3_MODEL_SLUG);
    assert.ok(fem && est && l3);
    assert.equal(fem.sketchfabUid, "1c8dbfa7ba8846afa3b4ef058df36753");
    assert.equal(est.status, "draft");
    assert.equal(l3.status, "draft");
    assert.equal(est.sketchfabUid, "b2f053a9437946fe9b9acaa142cb3ab7");
    assert.equal(l3.sketchfabUid, "3e8712091868448999a63b288aa218b8");
    assert.equal(getCanonicalModelFamilyKey({ slug: STERNUM_MODEL_SLUG }), STERNUM_MODEL_SLUG);
    assert.equal(getCanonicalModelFamilyKey({ slug: LUMBAR_L3_MODEL_SLUG }), LUMBAR_L3_MODEL_SLUG);
    // Tags incorretas ausentes no Esterno
    for (const badTag of ["l3", "spine", "lumbar", "vertebra"]) {
      assert.equal(
        est.tags.some(tag => tag.toLowerCase() === badTag),
        false,
        `Tag incorreta '${badTag}' não pode constar no Esterno`
      );
    }
  });
});

test("AA-3D-EXP-001 FASE 02B — COR-03: RLS hardening migration", () => {
  const migPath = path.join(rootDir, "supabase/migrations/20261228165530_aa_3d_exp_001_cor03_rls_hardening.sql");
  const sql = fs.readFileSync(migPath, "utf8");
  assert.match(sql, /COALESCE\(status,\s*'archived'::text\)/, "models_3d deve usar COALESCE(status, 'archived') fail-closed");
  assert.match(sql, /model_annotations_select_same_institution/);
  assert.match(sql, /FROM public\.models_3d m[\s\S]*m\.id = model_annotations\.model_id/, "model_annotations deve verificar status do modelo pai");
  assert.match(sql, /session_guard_enforce_active_jwt_session/, "Session Guard RESTRICTIVE deve ser preservada");
  assert.match(sql, /current_user_status\(\)\)\s*=\s*'active'::text/);
  assert.match(sql, /super_admin/);
  assert.match(sql, /student/);
  assert.match(sql, /teacher/);
  assert.match(sql, /institution_admin/);
});

test("AA-3D-EXP-001 FASE 02B — COR-04: Multilanguage spatial resolution & anatomical specificity guards", async (t) => {
  const catalog = BASELINE_AUTHORIZED_CATALOG;

  await t.test("Positivos: Esterno (PT/ES/EN/DE/LAT)", () => {
    for (const q of [
      "Mostre o esterno em 3D",
      "Explique el esternón y el ángulo de Louis",
      "Show me the sternum and xiphoid process",
      "Zeige mir das Brustbein",
      "Anatomia do Sternum e manúbrio esternal"
    ]) {
      const res = resolveSpatialGuidance({ userQuery: q, catalog });
      assert.equal(res.hasMatch, true, `Esterno deveria casar para: ${q}`);
      assert.equal(res.model?.slug, STERNUM_MODEL_SLUG, `Slug esperado esterno-humano-3d para: ${q}`);
    }
  });

  await t.test("Positivos: Terceira vértebra lombar L3 (PT/ES/EN/DE/LAT)", () => {
    for (const q of [
      "Explique a terceira vértebra lombar (L3)",
      "Muestra la tercera vértebra lumbar (L3)",
      "Show the third lumbar vertebra (L3)",
      "Zeige den dritten Lendenwirbel (L3)",
      "Vertebra lumbalis III em corte 3D"
    ]) {
      const res = resolveSpatialGuidance({ userQuery: q, catalog });
      assert.equal(res.hasMatch, true, `L3 deveria casar para: ${q}`);
      assert.equal(res.model?.slug, LUMBAR_L3_MODEL_SLUG, `Slug esperado vertebra-lombar-l3-3d para: ${q}`);
    }
  });

  await t.test("Negativos: outras vértebras e termos vertebrais genéricos NÃO resolvem para L3", () => {
    for (const q of [
      "Explique a vértebra L1",
      "Anatomia da vértebra L2",
      "Quarta vértebra lombar L4",
      "Quinta vértebra lombar L5",
      "Vértebra cervical C1 atlas",
      "Vértebra axis C2",
      "Vértebra torácica T4",
      "Anatomia do sacro S1",
      "O que é uma vértebra lombar?",
      "Explique a coluna vertebral",
      "Explain a lumbar vertebra"
    ]) {
      const res = resolveSpatialGuidance({ userQuery: q, catalog });
      assert.notEqual(res.model?.slug, LUMBAR_L3_MODEL_SLUG, `NÃO deveria resolver para L3: ${q}`);
    }
  });

  await t.test("BLK-02B-01: marcadores genéricos da L3 NÃO resolvem para L3 fora do visualizador ativo", () => {
    const l3WithMarkers = catalog.map((m) =>
      m.slug === LUMBAR_L3_MODEL_SLUG
        ? {
            ...m,
            markers: [
              {
                id: "10000000-0000-4000-8000-000000000001",
                modelId: m.id,
                annotationIndex: 0,
                label: "Apófisis espinosa",
                synonyms: ["apofisis espinosa", "apofise espinhosa", "spinous process", "dornfortsatz"]
              },
              {
                id: "10000000-0000-4000-8000-000000000002",
                modelId: m.id,
                annotationIndex: 1,
                label: "Foramen vertebral",
                synonyms: ["foramen vertebral", "forame vertebral", "vertebral foramen", "foramen vertebrale"]
              },
              {
                id: "10000000-0000-4000-8000-000000000003",
                modelId: m.id,
                annotationIndex: 2,
                label: "Pedículo derecho",
                synonyms: ["pediculo derecho", "pediculo direito", "right pedicle"]
              },
              {
                id: "10000000-0000-4000-8000-000000000004",
                modelId: m.id,
                annotationIndex: 3,
                label: "Epífisis anular superior",
                synonyms: ["epifisis anular superior", "epifise anular superior", "superior ring apophysis"]
              }
            ]
          }
        : m
    );

    // Queries negativas da auditoria (ES) + equivalentes PT/EN/DE fora do visualizador L3
    for (const q of [
      "¿Qué es la apófisis espinosa?",
      "Explique el foramen vertebral",
      "Muestra el pedículo derecho",
      "¿Cuál es la función de la epífisis anular superior?",
      "¿Qué es una vértebra lumbar?",
      "Explique la columna vertebral",
      "O que é a apófise espinhosa?",
      "Explique o forame vertebral",
      "Mostre o pedículo direito",
      "Qual a função da epífise anular superior?",
      "What is the spinous process?",
      "Explain the vertebral foramen",
      "Show the right pedicle",
      "Was ist der Dornfortsatz?",
      "Erkläre das Foramen vertebrale",
      "Explique a terceira costela",
      "Explique a terceira vértebra cervical"
    ]) {
      const res = resolveSpatialGuidance({ userQuery: q, currentPath: "/student/home", catalog: l3WithMarkers });
      assert.equal(res.hasMatch, false, `Fora do viewer L3 deveria retornar hasMatch=false para: ${q}`);
      assert.notEqual(res.model?.slug, LUMBAR_L3_MODEL_SLUG);
    }

    // Positivo explícito L3 + marcador fora do viewer L3
    for (const q of [
      "Mostre a apófisis espinosa da L3",
      "Explique el foramen vertebral de la tercera vértebra lumbar",
      "Show the spinous process of L3"
    ]) {
      const res = resolveSpatialGuidance({ userQuery: q, currentPath: "/student/home", catalog: l3WithMarkers });
      assert.equal(res.hasMatch, true, `Com qualificador L3 explícito deveria casar: ${q}`);
      assert.equal(res.model?.slug, LUMBAR_L3_MODEL_SLUG);
    }

    // Dentro do visualizador ativo da L3: contextual e marcador local funcionam, outras vértebras bloqueadas
    const activeCtx = resolveSpatialGuidance({
      userQuery: "Mostre os marcadores neste modelo",
      currentPath: `/viewer/${LUMBAR_L3_MODEL_SLUG}`,
      catalog: l3WithMarkers
    });
    assert.equal(activeCtx.hasMatch, true);
    assert.equal(activeCtx.model?.slug, LUMBAR_L3_MODEL_SLUG);
    assert.equal(activeCtx.matchType, "CONTEXTUAL_ACTIVE_MODEL");

    const activeMarker = resolveSpatialGuidance({
      userQuery: "Mostre a apófisis espinosa",
      currentPath: `/viewer/${LUMBAR_L3_MODEL_SLUG}`,
      catalog: l3WithMarkers
    });
    assert.equal(activeMarker.hasMatch, true);
    assert.equal(activeMarker.model?.slug, LUMBAR_L3_MODEL_SLUG);
    assert.equal(activeMarker.matchType, "CONTAINED_STRUCTURE_MATCH");

    for (const q of [
      "Explique a vértebra L1",
      "Explique o axis C2",
      "Explique a vértebra torácica T4"
    ]) {
      const res = resolveSpatialGuidance({
        userQuery: q,
        currentPath: `/viewer/${LUMBAR_L3_MODEL_SLUG}`,
        catalog: l3WithMarkers
      });
      assert.notEqual(res.model?.slug, LUMBAR_L3_MODEL_SLUG, `Mesmo no viewer L3, outra vértebra não pode resolver para L3: ${q}`);
    }
  });

  await t.test("Não-regressão: Crânio, Coração e Sistema Reprodutor Feminino", () => {
    const skull = resolveSpatialGuidance({ userQuery: "Mostre o corte sagital do crânio", catalog });
    assert.equal(skull.hasMatch, true);
    assert.equal(skull.model?.slug, "corte-sagital-cranio-humano-superficial");

    const heart = resolveSpatialGuidance({ userQuery: "Explique o coração humano em 3D", catalog });
    assert.equal(heart.hasMatch, true);
    assert.equal(heart.model?.slug, "coracao-humano-superficial");
    assert.equal(heart.model?.sketchfabUid, "d527b406b0dc430e888d0d016c02528a");

    const fem = resolveSpatialGuidance({ userQuery: "Mostre o sistema reprodutor feminino em 3D", catalog });
    assert.equal(fem.hasMatch, true);
    assert.equal(fem.model?.slug, FEMALE_REPRODUCTIVE_MODEL_SLUG);
  });

  await t.test("Negativos: clavícula isolada, coração e pulmão NÃO colidem com Esterno", () => {
    for (const q of [
      "Explique a clavícula",
      "Show the clavicle anatomy",
      "Zeige das Schlüsselbein"
    ]) {
      const res = resolveSpatialGuidance({ userQuery: q, catalog });
      assert.notEqual(res.model?.slug, STERNUM_MODEL_SLUG, `Clavícula isolada NÃO pode resolver para Esterno: ${q}`);
    }

    const lungRes = resolveSpatialGuidance({ userQuery: "Explique o pulmão direito e a pleura", catalog });
    assert.notEqual(lungRes.model?.slug, STERNUM_MODEL_SLUG);

    const heartRes = resolveSpatialGuidance({ userQuery: "Explique o coração humano em 3D", catalog });
    assert.equal(heartRes.model?.slug, "coracao-humano-superficial");
    assert.equal(heartRes.model?.sketchfabUid, "d527b406b0dc430e888d0d016c02528a");

    const sternumFromHeart = resolveSpatialGuidance({ userQuery: "Explique o esterno", catalog });
    assert.equal(sternumFromHeart.model?.slug, STERNUM_MODEL_SLUG);
  });

  await t.test("deduplicateCatalogModels infere canonicalEntity para Esterno e L3", () => {
    const dedup = deduplicateCatalogModels([], [
      {
        id: "b2f053a9-4379-46fe-9b9a-caa142cb3ab7",
        slug: STERNUM_MODEL_SLUG,
        title: "Esterno — Modelo 3D",
        status: "active",
        institution_id: "11111111-1111-1111-1111-111111111111",
        sketchfab_url: "https://sketchfab.com/3d-models/hueso-del-esternon-b2f053a9437946fe9b9acaa142cb3ab7"
      },
      {
        id: "3e871209-1868-4489-99a6-3b288aa218b8",
        slug: LUMBAR_L3_MODEL_SLUG,
        title: "Terceira vértebra lombar (L3) — Modelo 3D",
        status: "active",
        institution_id: "11111111-1111-1111-1111-111111111111",
        sketchfab_url: "https://sketchfab.com/3d-models/hueso-vertebra-lumbar-l3-3e8712091868448999a63b288aa218b8"
      }
    ]);
    assert.equal(dedup[0].canonicalEntity, "esterno");
    assert.equal(dedup[1].canonicalEntity, "vertebra_lombar_l3");
  });

  await t.test("Fail-closed getSpatialCatalog() após resetSpatialCatalog()", () => {
    resetSpatialCatalog();
    assert.deepEqual(getSpatialCatalog({ user: { role: "student", institution_id: "11111111-1111-1111-1111-111111111111" } }), []);
  });
});

test("AA-3D-EXP-001 FASE 02B — COR-05 & COR-06: Non-destructive rollback & 27 verbatim annotations", () => {
  const rbSql = fs.readFileSync(path.join(rootDir, "docs/migrations/aa_3d_exp_001_cor05_nondestructive_rollback.sql"), "utf8");
  assert.match(rbSql, /SET status = 'archived'/);
  assert.doesNotMatch(rbSql, /^\s*DELETE\s+FROM/im, "Rollback COR-05 proíbe DELETE destrutivo");

  const migSql = fs.readFileSync(
    path.join(rootDir, "supabase/migrations/20261228165753_aa_3d_exp_001_cor02_cor06_catalog_and_annotations.sql"),
    "utf8"
  );
  const annInserts = (migSql.match(/INSERT INTO public\.model_annotations/g) || []).length;
  assert.equal(annInserts, 27, "Migration COR-06 deve conter exatamente 27 inserts de anotações (10 Esterno + 17 L3)");
  assert.match(migSql, /'sketchfab'/);
  assert.match(migSql, /raw_payload/);
  assert.match(migSql, /synced_at/);
  assert.match(migSql, /ON CONFLICT \(model_id, annotation_index\) DO UPDATE/);
  assert.match(migSql, /Primeira escotadura costal derecha/, "Grafia original espanhol do Esterno [5] deve ser preservada verbatim");
  assert.match(migSql, /Apófisis acessoria izquierda/, "Grafia original espanhol da L3 [3] deve ser preservada verbatim");
  // Garantir que Esterno e L3 entram em status 'draft'
  assert.match(migSql, /'esterno-humano-3d'[\s\S]*?'draft'/);
  assert.match(migSql, /'vertebra-lombar-l3-3d'[\s\S]*?'draft'/);
  // Garantir ausência de tags incorretas no INSERT do Esterno
  const estBlock = migSql.split("-- 3. Model 05")[0].split("-- 2. Model 04")[1];
  for (const badTag of ['"l3"', '"spine"', '"lumbar"', '"vertebra"']) {
    assert.equal(estBlock.toLowerCase().includes(badTag), false, `Esterno SQL não pode conter tag incorreta ${badTag}`);
  }
});

test("AA-3D-EXP-001 FASE 02B — Frontend context.markers & AARS 5 modalities preservation", () => {
  const viewerSrc = fs.readFileSync(path.join(rootDir, "src/features/viewer/ViewerPage.jsx"), "utf8");
  assert.doesNotMatch(viewerSrc, /markers:\s*\[\]/, "ViewerPage não deve mais passar markers: [] hardcoded");
  assert.match(viewerSrc, /markers:\s*viewerMarkers/);
  assert.match(viewerSrc, /activeMarker,/);
  assert.match(viewerSrc, /aeternum:select-marker/);

  const tutorSrc = fs.readFileSync(path.join(rootDir, "src/features/atlas-viewer/ai/atlasAITutorService.js"), "utf8");
  assert.match(tutorSrc, /activeMarker:\s*effectiveActiveMarker/);
  assert.match(tutorSrc, /markers:\s*effectiveMarkers/);

  const aarsSrc = fs.readFileSync(path.join(rootDir, "src/features/atlas-viewer/ai/AarsModalitySelector.jsx"), "utf8");
  assert.doesNotMatch(aarsSrc, /id:\s*["']AARS-3D["']/, "Modalidade AARS-3D (Visão 3D) não pode constar como opção selecionável");
  assert.equal((aarsSrc.match(/id:\s*["']AARS-/g) || []).length, 4, "AARS_MODALITIES deve conter exatamente 4 opções explícitas (+ Auto = 5 modalidades)");
});

test("AA-3D-EXP-001 FASE 02B-R1 — i18n completo (PT/ES/EN/DE), limpeza de cache no logout e contrato CI/PG15", async (t) => {
  await t.test("modelData inclui Sistema Reprodutor Feminino, Esterno e L3 nos 4 idiomas", async () => {
    const expectedFemTitles = {
      pt: "Corte Sagital do Sistema Reprodutor Feminino — Modelo 3D",
      es: "Corte Sagital del Sistema Reproductor Femenino — Modelo 3D",
      en: "Sagittal Section of the Female Reproductive System — 3D Model",
      de: "Sagittalschnitt des weiblichen Fortpflanzungssystems — 3D-Modell"
    };
    const slugs = [FEMALE_REPRODUCTIVE_MODEL_SLUG, STERNUM_MODEL_SLUG, LUMBAR_L3_MODEL_SLUG];
    for (const lang of ["pt", "es", "en", "de"]) {
      const mod = await import(`../src/i18n/translations/${lang}.js`);
      const dict = mod.default || mod[lang] || Object.values(mod)[0];
      assert.ok(dict?.modelData, `modelData ausente em ${lang}.js`);
      for (const slug of slugs) {
        const entry = dict.modelData[slug];
        assert.ok(entry, `modelData['${slug}'] ausente em ${lang}.js`);
        for (const field of ["title", "shortTitle", "description", "overview", "reference"]) {
          assert.equal(typeof entry[field], "string", `${lang}.modelData.${slug}.${field} deve ser string`);
          assert.ok(entry[field].trim().length > 0, `${lang}.modelData.${slug}.${field} não pode ser vazio`);
        }
      }
      assert.equal(dict.modelData[FEMALE_REPRODUCTIVE_MODEL_SLUG].title, expectedFemTitles[lang]);
    }
  });

  await t.test("authService.js limpa cache de identidade e catálogo espacial no logout e perda de sessão", () => {
    const authSrc = fs.readFileSync(path.join(rootDir, "src/services/auth/authService.js"), "utf8");
    assert.match(authSrc, /import\s*\{\s*clearModelIdentityCache\s*\}\s*from\s*["']\.\.\/modelService\.js["']/);
    assert.match(authSrc, /import\s*\{\s*resetSpatialCatalog\s*\}\s*from\s*["']\.\.\/spatial\/spatialCatalogService\.js["']/);
    assert.match(authSrc, /function clearAuthProfile\(\)[\s\S]*clearModelIdentityCache\(\);[\s\S]*resetSpatialCatalog\(\);/);
    assert.match(authSrc, /export async function logoutUser\(\)[\s\S]*clearModelIdentityCache\(\);[\s\S]*resetSpatialCatalog\(\);[\s\S]*clearAuthProfile\(\);/);
  });

  await t.test("BLK-02B-02/03: test:contracts inclui suíte 02B e workflow CI contém job PG15 isolado", () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
    assert.match(
      pkg.scripts["test:contracts"],
      /tests\/aa_3d_exp_001_fase02b_contracts\.test\.mjs/,
      "package.json test:contracts deve executar tests/aa_3d_exp_001_fase02b_contracts.test.mjs"
    );

    const ciYaml = fs.readFileSync(path.join(rootDir, ".github/workflows/aeternum-26-ci.yml"), "utf8");
    assert.match(ciYaml, /migration-and-rls-verification:/);
    assert.match(ciYaml, /pg_version:\s*\["15",\s*"17"\]/);
    assert.match(ciYaml, /image:\s*postgres:\$\{\{\s*matrix\.pg_version\s*\}\}/);
    assert.match(ciYaml, /verify-aa-3d-exp-001-migrations-pg15\.sh/);

    assert.equal(
      fs.existsSync(path.join(rootDir, "scripts/verify-aa-3d-exp-001-migrations-pg15.sh")),
      true
    );
    assert.equal(
      fs.existsSync(path.join(rootDir, "tests/sql/verify_aa_3d_exp_001_migrations_and_rls.sql")),
      true
    );
  });
});
