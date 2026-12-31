import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

test("P0.21-E6.2-REC.02-G5 — Contract Suite: Viewer Navigation Recovery & Native Cardiac Asset Integration", async (t) => {
  // ---------------------------------------------------------------------------
  // 1. REC-02-01: Integração do Novo Ativo Cardíaco (Coração Edição II — Morgue)
  // ---------------------------------------------------------------------------
  await t.test("REC-02-01: findLocalModel resolve o modelo cardíaco para o novo ativo Morgue por UUID, slug original e slug alternativo", async () => {
    const {
      findLocalModel,
      HEART_MODEL_SLUG,
      HEART_EDICAO_MORGUE_SLUG,
      HEART_CANONICAL_UUID,
      CRANIAL_MODEL_SLUG
    } = await import("../src/data/localModels.js");

    const MORGUE_UID = "d527b406b0dc430e888d0d016c02528a";

    // Constantes canônicas
    assert.equal(HEART_MODEL_SLUG, "coracao-humano-superficial", "Slug canônico deve ser coracao-humano-superficial");
    assert.equal(HEART_CANONICAL_UUID, "abb93126-c9be-4938-8eca-161f56864781", "UUID canônico deve ser abb93126-c9be-4938-8eca-161f56864781");

    // Resolução por UUID
    const byUuid = findLocalModel("abb93126-c9be-4938-8eca-161f56864781");
    assert.ok(byUuid, "findLocalModel deve resolver por UUID canônico");
    assert.equal(byUuid.sketchfabUid, MORGUE_UID, "UID do Sketchfab deve ser o modelo oficial Morgue d527b406b0dc430e888d0d016c02528a");
    assert.match(byUuid.embedUrl, new RegExp(MORGUE_UID), "Embed URL deve apontar para o novo UID Morgue");
    assert.equal(byUuid.title, "Coração Edição II — Morgue", "Título deve ser Coração Edição II — Morgue");

    // Resolução por slug canônico de rota
    const bySlug = findLocalModel("coracao-humano-superficial");
    assert.ok(bySlug, "findLocalModel deve resolver por slug canônico coracao-humano-superficial");
    assert.equal(bySlug.sketchfabUid, MORGUE_UID);

    // Resolução por slug alternativo Morgue (resolve para a família cardíaca canônica)
    const byMorgue = findLocalModel("coracao-edicao-morgue");
    assert.ok(byMorgue, "findLocalModel deve resolver por alias coracao-edicao-morgue");
    assert.equal(byMorgue.sketchfabUid, MORGUE_UID);

    // Resolução de crânio permanece íntegra (controle de não-regressão)
    const cranial = findLocalModel(CRANIAL_MODEL_SLUG);
    assert.ok(cranial, "Modelo craniano deve continuar resolvendo perfeitamente");
    assert.equal(cranial.sketchfabUid, "0145e302fd94453c8f7fb2817e45060e");
  });

  // ---------------------------------------------------------------------------
  // 2. REC-02-02: Recuperação da Navegabilidade Vertical & Scrollbar em Paisagem
  // ---------------------------------------------------------------------------
  await t.test("REC-02-02: globals.css e A26Foundation.css preservam rolagem vertical intencional e scrollbar acessível", () => {
    const globalsCss = fs.readFileSync(path.join(rootDir, "src/styles/globals.css"), "utf8");
    const foundationCss = fs.readFileSync(path.join(rootDir, "src/styles/A26Foundation.css"), "utf8");

    // Em globals.css, a orientação paisagem NÃO deve travar overflow: hidden globalmente
    // Deve permitir overflow-y: auto no shell e stage
    assert.match(
      globalsCss,
      /@media\s*\([^)]*orientation:\s*landscape[\s\S]*?\.viewer-shell\s*\{[^}]*overflow-y:\s*auto/s,
      "globals.css deve permitir overflow-y: auto no .viewer-shell em landscape"
    );

    // Scrollbar estilizado Liquid Glass no .viewer-shell
    assert.match(
      globalsCss,
      /\.viewer-shell\s*\{[^}]*scrollbar-width:\s*thin/s,
      "globals.css deve declarar scrollbar-width: thin no .viewer-shell"
    );

    // .viewer-topbar deve ser sticky para permanecer acessível
    assert.match(
      globalsCss,
      /\.viewer-topbar\s*\{[^}]*position:\s*sticky/s,
      "globals.css deve declarar position: sticky para .viewer-topbar"
    );

    // A26Foundation.css não deve travar overflow: hidden em landscape
    assert.match(
      foundationCss,
      /@media\s*\([^)]*orientation:\s*landscape[^)]*\)[^{]*\{[\s\S]*?overflow:\s*visible/s,
      "A26Foundation.css deve manter overflow: visible no container do visualizador em landscape"
    );
  });

  // ---------------------------------------------------------------------------
  // 3. REC-02-03: Proteção Tátil contra Rolagem Involuntária no Canvas (touch-action: none)
  // ---------------------------------------------------------------------------
  await t.test("REC-02-03: Elementos de interação 3D possuem touch-action: none e overscroll-behavior: contain", () => {
    const globalsCss = fs.readFileSync(path.join(rootDir, "src/styles/globals.css"), "utf8");
    const viewerCss = fs.readFileSync(path.join(rootDir, "src/components/viewer/SketchfabApiViewer.css"), "utf8");

    assert.match(
      globalsCss,
      /touch-action:\s*none/,
      "globals.css deve aplicar touch-action: none no container do canvas 3D"
    );
    assert.match(
      globalsCss,
      /overscroll-behavior:\s*contain/,
      "globals.css deve aplicar overscroll-behavior: contain"
    );

    assert.match(
      viewerCss,
      /touch-action:\s*none/,
      "SketchfabApiViewer.css deve aplicar touch-action: none no stage ou iframe"
    );
  });

  // ---------------------------------------------------------------------------
  // 4. REC-02-04: Disponibilidade Integral dos 3 Grupos de Ações Acadêmicas
  // ---------------------------------------------------------------------------
  await t.test("REC-02-04: Barra de ações acomoda todos os 3 grupos com quebra de linha flex e sem corte", () => {
    const globalsCss = fs.readFileSync(path.join(rootDir, "src/styles/globals.css"), "utf8");

    // globals.css deve permitir grid/flex-wrap e white-space normal em landscape
    assert.match(
      globalsCss,
      /@media\s*\([^)]*orientation:\s*landscape[\s\S]*?\.viewer-control-strip\.viewer-model-actions\s*\{[^}]*(?:display:\s*grid|flex-wrap:\s*wrap)/s,
      "Barra de ações deve permitir layout em grid ou flex-wrap para que todos os botões fiquem acessíveis sem corte"
    );

    assert.match(
      globalsCss,
      /@media\s*\([^)]*orientation:\s*landscape[\s\S]*?\.viewer-control-strip\.viewer-model-actions\s*\{[^}]*overflow:\s*visible/s,
      "Barra de ações deve ter overflow: visible para não cortar menus ou botões"
    );
  });

  // ---------------------------------------------------------------------------
  // 5. REC-02-05: Isolamento & Desacoplamento da Marina Crystal Orb
  // ---------------------------------------------------------------------------
  await t.test("REC-02-05: Marina Crystal Orb não possui trava rígida de bottom/right em globals.css", () => {
    const globalsCss = fs.readFileSync(path.join(rootDir, "src/styles/globals.css"), "utf8");

    // Não deve existir bottom: 58px !important que quebrava o drag e cobria os botões
    assert.doesNotMatch(
      globalsCss,
      /\.atlas-viewer-ai-orb-control[^}]*bottom:\s*58px\s*!important/s,
      "globals.css NÃO deve conter bottom: 58px !important na Marina Orb"
    );
  });
});
