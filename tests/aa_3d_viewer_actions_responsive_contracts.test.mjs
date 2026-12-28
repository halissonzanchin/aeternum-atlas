import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const modelViewer = fs.readFileSync(path.join(rootDir, "src/components/ModelViewer/ModelViewer.jsx"), "utf8");
const tutorPanel = fs.readFileSync(path.join(rootDir, "src/features/atlas-viewer/ai/AtlasAIViewerPanel.jsx"), "utf8");
const tutorPanelCss = fs.readFileSync(path.join(rootDir, "src/features/atlas-viewer/ai/AtlasAIViewerPanel.css"), "utf8");
const draggableHook = fs.readFileSync(path.join(rootDir, "src/features/atlas-viewer/ai/useDraggableTutorOrb.js"), "utf8");
const foundationCss = fs.readFileSync(path.join(rootDir, "src/styles/A26Foundation.css"), "utf8");
const globalsCss = fs.readFileSync(path.join(rootDir, "src/styles/globals.css"), "utf8");

test("Viewer 3D bottom action panel: 5-column responsive CSS Grid + dedicated Atlas AI Tutor dock", async (t) => {
  await t.test("ModelViewer preserva os 10 comandos e adiciona container de grupos + doca dedicada", () => {
    const requiredActions = [
      "Visualizador 3D Aeternum",
      "Favoritar",
      "Marcar como estudado",
      "Copiar link do modelo",
      "Registrar acesso",
      "Anotações",
      "Simulado Anatômico",
      "Simulado Teórico",
      "Voltar para biblioteca",
      "Reportar problema"
    ];

    for (const action of requiredActions) {
      assert.ok(modelViewer.includes(`action: "${action}"`), `Ação obrigatória ausente: ${action}`);
    }

    assert.match(modelViewer, /className="viewer-model-actions__groups"/);
    assert.match(modelViewer, /className="viewer-model-actions__tutor-dock"/);
    assert.match(modelViewer, /id="atlas-viewer-tutor-dock-slot"/);
    assert.match(modelViewer, /data-tutor-dock="viewer-actions"/);
    assert.match(modelViewer, /className="viewer-model-actions__tutor-label">ATLAS AI</);
  });

  await t.test("A26Foundation.css define grid simétrico 5 colunas, alinhamento 3+2 e breakpoints responsivos", () => {
    assert.match(foundationCss, /\.viewer-control-strip\.viewer-model-actions\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)\s+92px;/);
    assert.match(foundationCss, /\.viewer-model-actions__groups\s*\{[\s\S]*?grid-template-columns:\s*repeat\(5,\s*minmax\(0,\s*1fr\)\);/);
    assert.match(foundationCss, /\.viewer-model-actions__group\[data-action-group="model"\]\s*\{[\s\S]*?grid-column:\s*1\s*\/\s*-1;/);
    assert.match(foundationCss, /\.viewer-model-actions__group\[data-action-group="study"\]\s*\{[\s\S]*?grid-column:\s*1\s*\/\s*span\s+3;/);
    assert.match(foundationCss, /\.viewer-model-actions__group\[data-action-group="support"\]\s*\{[\s\S]*?grid-column:\s*4\s*\/\s*span\s+2;/);
    assert.match(foundationCss, /\.viewer-model-actions__group\[data-action-group="support"\]::before\s*\{/);
    assert.match(foundationCss, /\.viewer-model-actions__tutor-dock\s*\{[\s\S]*?border-left:/);
    assert.match(foundationCss, /\.viewer-model-actions__tutor-label\s*\{[\s\S]*?order:\s*2;/);

    // Tablet portrait (640-959px): simetria 3+2 no grupo model
    assert.match(foundationCss, /@media\s*\(max-width:\s*959px\)\s+and\s+\(min-width:\s*640px\)[\s\S]*?grid-template-columns:\s*repeat\(6,\s*minmax\(0,\s*1fr\)\)/);
    assert.match(foundationCss, /:nth-child\(-n\s*\+\s*3\)\s*\{\s*grid-column:\s*span\s+2;/);
    assert.match(foundationCss, /:nth-child\(n\s*\+\s*4\)\s*\{\s*grid-column:\s*span\s+3;/);

    // Smartphone (<= 639px): 2 colunas e item ímpar final ocupa toda a linha
    assert.match(foundationCss, /@media\s*\(max-width:\s*639px\)[\s\S]*?grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
    assert.match(foundationCss, /\.viewer-model-actions__controls\s+\.a26-button:last-child:nth-child\(odd\)\s*\{\s*grid-column:\s*1\s*\/\s*-1;/);

    // Invariante A26: zero seletores ai-orb sob .atlas-crystal-viewer em A26Foundation.css
    assert.doesNotMatch(foundationCss, /\.atlas-crystal-viewer[^\n{]*(?:ai-orb|atlas-ai-token|atlas-ai-orb|ai-tutor-fab)[^{]*\{/i);
  });

  await t.test("globals.css remove os overrides legados com padding morto à direita e display: flex !important", () => {
    assert.doesNotMatch(globalsCss, /padding-right:\s*84px\s*!important/);
    assert.doesNotMatch(globalsCss, /padding:\s*12px\s+88px\s+12px\s+18px\s*!important/);
    assert.doesNotMatch(globalsCss, /\.viewer-control-strip\.viewer-model-actions\s*\{[^}]*display:\s*flex\s*!important/s);
    assert.doesNotMatch(globalsCss, /\.viewer-model-actions__controls\s+button\s*\{[^}]*white-space:\s*nowrap/s);
  });

  await t.test("AtlasAIViewerPanel encaixa o orb na doca dedicada preservando arraste livre e foco acessível", () => {
    assert.match(tutorPanel, /document\.getElementById\("atlas-viewer-tutor-dock-slot"\)/);
    assert.match(tutorPanel, /MutationObserver/);
    assert.match(tutorPanel, /hasUserDragged/);
    assert.match(tutorPanel, /isDocked\s*\?\s*" is-docked"\s*:\s*""/);
    assert.match(tutorPanel, /style=\{isDocked\s*\?\s*undefined\s*:/);
    assert.match(tutorPanel, /createPortal\(orbControl,\s*dockSlot\)/);
    assert.match(tutorPanel, /setOrbPosition\(origin\)/);
    assert.match(draggableHook, /setOrbPosition:\s*updatePosition/);

    assert.match(tutorPanelCss, /\.viewer-control-strip\s+\.atlas-viewer-ai-orb-control\.is-docked,[\s\S]*?position:\s*relative;[\s\S]*?border:\s*0;[\s\S]*?border-radius:\s*50%;[\s\S]*?background:\s*transparent;/);
    assert.match(tutorPanelCss, /\.atlas-viewer-ai-orb-control\.is-docked:focus-visible\s*\{[\s\S]*?outline:/);
  });
});
