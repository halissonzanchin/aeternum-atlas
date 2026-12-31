import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { build } from "esbuild";

const stubPlugin = {
  name: "node-test-stubs",
  setup(b) {
    b.onResolve({ filter: /(\.\.\/lib\/supabase|\.\/storage\/storageService|\.\/supabase\/supabaseClient|\.\/learningTelemetryService)$/ }, (args) => ({
      path: args.path,
      namespace: "stub"
    }));
    b.onLoad({ filter: /.*/, namespace: "stub" }, (args) => {
      if (args.path.includes("storageService")) {
        return { contents: "const store = {}; export const readStorage = (k, d) => store[k] ?? d; export const writeStorage = (k, v) => { store[k] = v; };" };
      }
      if (args.path.includes("supabaseClient")) {
        return { contents: "export const isSupabaseConfigured = () => false;" };
      }
      if (args.path.includes("learningTelemetryService")) {
        return { contents: "export const recordLearningQuizResult = () => {};" };
      }
      return { contents: "export const supabase = null;" };
    });
  }
};

const bundled = await build({
  entryPoints: [path.resolve("src/services/theoreticalQuizService.js")],
  bundle: true,
  format: "esm",
  platform: "node",
  write: false,
  plugins: [stubPlugin]
});

const moduleUrl = `data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].text, "utf8").toString("base64")}`;
const {
  hasTheoreticalQuizForModel,
  getTheoreticalQuizForModel,
  createTheoreticalQuizState,
  loadTheoreticalQuizProgress,
  gradeTheoreticalQuiz
} = await import(moduleUrl);

const LANGUAGES = ["pt", "es", "en", "de"];

const ESTERNO_MODEL = {
  id: "1fa8b516-b229-4785-bded-e93d538967d1",
  slug: "esterno-humano-3d",
  title: "Esterno — Modelo 3D",
  anatomical_system: "Sistema Esquelético",
  anatomical_region: "Tórax"
};

const L3_MODEL = {
  id: "68ff558f-b882-4ca3-8bab-8c055007fc9d",
  slug: "vertebra-lombar-l3-3d",
  title: "Terceira vértebra lombar (L3) — Modelo 3D",
  anatomical_system: "Sistema Esquelético",
  anatomical_region: "Coluna Vertebral Lombar"
};

const HEART_MODEL = {
  id: "abb93126-c9be-4938-8eca-161f56864781",
  slug: "coracao-humano-superficial",
  title: "Coração Humano — Modelo Superficial 3D",
  theoreticalQuizKey: "heart-morgue"
};

const SKULL_MODEL = {
  id: "035701b7-a49f-4f3f-a0fc-b335675745be",
  slug: "corte-sagital-cranio-humano-superficial",
  title: "Corte Sagital do Crânio Humano — Modelo Superficial 3D",
  theoreticalQuizKey: "cranio-sagital"
};

const FEMALE_MODEL = {
  id: "d999c13c-94e1-4166-a24f-90012b275df3",
  slug: "corte-sagital-sistema-reprodutor-feminino",
  title: "Corte Sagital do Sistema Reprodutor Feminino — Modelo 3D",
  theoreticalQuizKey: "female-reproductive-sagittal"
};

test("OBS-01: Esterno Humano has no theoretical quiz and never falls back to heart", () => {
  assert.equal(hasTheoreticalQuizForModel(ESTERNO_MODEL), false);
  for (const lang of LANGUAGES) {
    assert.equal(getTheoreticalQuizForModel(ESTERNO_MODEL, lang), null);
  }
});

test("OBS-01: Vértebra Lombar L3 has no theoretical quiz and never falls back to heart", () => {
  assert.equal(hasTheoreticalQuizForModel(L3_MODEL), false);
  for (const lang of LANGUAGES) {
    assert.equal(getTheoreticalQuizForModel(L3_MODEL, lang), null);
  }
});

test("OBS-01: Unknown or unrelated models return null instead of heart exam", () => {
  const unrelated = [
    {},
    null,
    undefined,
    { slug: "femur-3d", title: "Fêmur" },
    { slug: "torax-osso", title: "Costelas", anatomical_region: "Tórax" },
    { slug: "brustbein-3d", title: "Brustbein" },
    { slug: "lendenwirbel-l3", title: "Dritter Lendenwirbel (L3)" }
  ];
  for (const model of unrelated) {
    assert.equal(hasTheoreticalQuizForModel(model), false);
    assert.equal(getTheoreticalQuizForModel(model, "pt"), null);
  }
});

test("OBS-01: Validated models keep their exact respective theoretical quizzes", () => {
  assert.equal(hasTheoreticalQuizForModel(HEART_MODEL), true);
  assert.equal(hasTheoreticalQuizForModel(SKULL_MODEL), true);
  assert.equal(hasTheoreticalQuizForModel(FEMALE_MODEL), true);

  const heartQuiz = getTheoreticalQuizForModel(HEART_MODEL, "pt");
  assert.equal(heartQuiz.visualType, "heart");
  assert.equal(heartQuiz.sections.length, 5);

  const heartByIdOnly = getTheoreticalQuizForModel({ id: "abb93126-c9be-4938-8eca-161f56864781" }, "es");
  assert.equal(heartByIdOnly.visualType, "heart");

  const skullQuiz = getTheoreticalQuizForModel(SKULL_MODEL, "pt");
  assert.equal(skullQuiz.visualType, "brain");
  assert.equal(skullQuiz.sections.length, 5);

  const femaleQuiz = getTheoreticalQuizForModel(FEMALE_MODEL, "pt");
  assert.equal(femaleQuiz.visualType, "pelvis");
  assert.equal(femaleQuiz.sections.length, 5);
});

test("OBS-01: Utility helpers are null-safe when quiz is unavailable", () => {
  assert.equal(createTheoreticalQuizState(null), null);
  assert.equal(loadTheoreticalQuizProgress(ESTERNO_MODEL, { id: "u1" }, null), null);
  assert.equal(gradeTheoreticalQuiz(null, {}), null);
});

test("OBS-01: TheoreticalQuizModal displays localized unavailable state and AnatomicalQuiz remains intact", () => {
  const modalPath = path.resolve("src/components/TheoreticalQuiz/TheoreticalQuizModal.jsx");
  const modalSource = fs.readFileSync(modalPath, "utf8");
  assert.match(modalSource, /data-testid="theoretical-quiz-unavailable"/);
  assert.match(modalSource, /data-model-slug=\{model\?\.slug \|\| ""\}/);
  assert.match(modalSource, /if \(!quiz \|\| !state \|\| !sections\.length \|\| !activeSection\)/);
  assert.match(modalSource, /\bpt:\s*\{/);
  assert.match(modalSource, /\bes:\s*\{/);
  assert.match(modalSource, /\ben:\s*\{/);
  assert.match(modalSource, /\bde:\s*\{/);

  const anatModalPath = path.resolve("src/components/AnatomicalQuiz/AnatomicalQuizModal.jsx");
  const anatServicePath = path.resolve("src/services/anatomicalQuizService.js");
  assert.equal(fs.existsSync(anatModalPath), true);
  assert.equal(fs.existsSync(anatServicePath), true);

  const viewerQuizHook = fs.readFileSync(path.resolve("src/features/viewer/hooks/useViewerQuiz.js"), "utf8");
  assert.match(viewerQuizHook, /if \(!hasTheoreticalQuizForModel\(model\)\) return;/);

  const viewerPage = fs.readFileSync(path.resolve("src/features/viewer/ViewerPage.jsx"), "utf8");
  assert.match(viewerPage, /theoretical_quiz_unavailable/);
});
