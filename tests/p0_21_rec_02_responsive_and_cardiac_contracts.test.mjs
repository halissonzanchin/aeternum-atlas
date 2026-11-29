import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

test("P0.21-E6.2-REC.02 — Contract Suite: 3D Viewer Responsive & Cardiac Model Replacement", async (t) => {
  // ---------------------------------------------------------------------------
  // 1. REC-02-01: Substituição do Modelo Cardíaco & Resolução Multi-Identificador
  // ---------------------------------------------------------------------------
  await t.test("REC-02-01: findLocalModel resolve o modelo cardíaco por UUID, slug original e slug alternativo", async () => {
    const {
      findLocalModel,
      HEART_MODEL_SLUG,
      HEART_EDICAO_MORGUE_SLUG,
      HEART_CANONICAL_UUID,
      CRANIAL_MODEL_SLUG
    } = await import("../src/data/localModels.js");

    // Constantes canônicas
    assert.equal(HEART_MODEL_SLUG, "coracao-humano-superficial", "Slug canônico deve ser coracao-humano-superficial");
    assert.equal(HEART_CANONICAL_UUID, "abb93126-c9be-4938-8eca-161f56864781", "UUID canônico deve ser abb93126-c9be-4938-8eca-161f56864781");

    // Resolução por UUID
    const byUuid = findLocalModel("abb93126-c9be-4938-8eca-161f56864781");
    assert.ok(byUuid, "findLocalModel deve resolver por UUID canônico");
    assert.equal(byUuid.sketchfabUid, "fd61a9605f4148a9b5274463f7adbcb5", "UID do Sketchfab deve ser o modelo anterior na Alternativa A (pre-G4-B)");
    assert.match(byUuid.embedUrl, /fd61a9605f4148a9b5274463f7adbcb5/, "Embed URL deve apontar para o modelo anterior na Alternativa A");

    // Resolução por slug canônico de rota
    const bySlug = findLocalModel("coracao-humano-superficial");
    assert.ok(bySlug, "findLocalModel deve resolver por slug canônico coracao-humano-superficial");
    assert.equal(bySlug.sketchfabUid, "fd61a9605f4148a9b5274463f7adbcb5");

    // Resolução por slug alternativo Morgue (resolve para a família cardíaca canônica)
    const byMorgue = findLocalModel("coracao-edicao-morgue");
    assert.ok(byMorgue, "findLocalModel deve resolver por alias coracao-edicao-morgue");
    assert.equal(byMorgue.sketchfabUid, "fd61a9605f4148a9b5274463f7adbcb5");

    // Resolução de crânio permanece íntegra
    const cranial = findLocalModel(CRANIAL_MODEL_SLUG);
    assert.ok(cranial, "Modelo craniano deve continuar resolvendo perfeitamente");
  });

  // ---------------------------------------------------------------------------
  // 2. REC-02-02: Isolamento Viewport Lock e Zero Scroll em Paisagem
  // ---------------------------------------------------------------------------
  await t.test("REC-02-02: globals.css e A26Foundation.css bloqueiam scroll em orientação paisagem", () => {
    const globalsCss = fs.readFileSync(path.join(rootDir, "src/styles/globals.css"), "utf8");
    const foundationCss = fs.readFileSync(path.join(rootDir, "src/styles/A26Foundation.css"), "utf8");

    // Em globals.css, orientação paisagem deve ter overflow: hidden no .viewer-shell
    assert.match(
      globalsCss,
      /@media\s*\([^)]*orientation:\s*landscape[\s\S]*?\.viewer-shell\s*\{[^}]*overflow:\s*hidden/s,
      "globals.css deve impor overflow: hidden no .viewer-shell em landscape"
    );

    // .viewer-stage deve ter height calc relativo a 100dvh
    assert.match(
      globalsCss,
      /@media\s*\([^)]*orientation:\s*landscape[\s\S]*?\.viewer-stage\s*\{[^}]*height:\s*calc\(100dvh/s,
      "globals.css deve travar .viewer-stage a calc(100dvh) em landscape"
    );

    // .viewer-canvas-panel.is-sketchfab-mode deve ser flex: 1 1 0 com min-height: 0
    assert.match(
      globalsCss,
      /@media\s*\([^)]*orientation:\s*landscape[\s\S]*?\.viewer-canvas-panel\.is-sketchfab-mode\s*\{[^}]*min-height:\s*0/s,
      "globals.css deve zerar min-height do painel em landscape para viabilizar flex total"
    );

    // A26Foundation.css deve zerar min-height em landscape
    assert.match(
      foundationCss,
      /@media\s*\([^)]*orientation:\s*landscape[^)]*\)[^{]*\{[^}]*min-height:\s*0/s,
      "A26Foundation.css deve conter regra com min-height: 0 em landscape"
    );
  });

  // ---------------------------------------------------------------------------
  // 3. REC-02-03: Proteção Tátil contra Involuntary Scroll (touch-action: none)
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
  // 4. REC-02-04: Compactação da Barra de Ações e Cabeçalho em Paisagem
  // ---------------------------------------------------------------------------
  await t.test("REC-02-04: Barra de ações e cabeçalho são compactados em paisagem", () => {
    const globalsCss = fs.readFileSync(path.join(rootDir, "src/styles/globals.css"), "utf8");
    const viewerCss = fs.readFileSync(path.join(rootDir, "src/components/viewer/SketchfabApiViewer.css"), "utf8");

    // globals.css define botões de ações compactos
    assert.match(
      globalsCss,
      /\.viewer-model-actions__controls button\s*\{[^}]*min-height:\s*32px/s,
      "Controles de ação do modelo devem ter altura compacta (32px) para preservar espaço do canvas"
    );

    // SketchfabApiViewer.css compacta o cabeçalho em paisagem
    assert.match(
      viewerCss,
      /\.aa-viewer-header\s*\{[^}]*padding:\s*8px/s,
      "SketchfabApiViewer.css deve compactar padding do cabeçalho em landscape"
    );
  });
});
