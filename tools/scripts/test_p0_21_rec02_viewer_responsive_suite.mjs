import puppeteer from "puppeteer-core";
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { spawn } from "node:child_process";

const ARTIFACT_DIR = "C:/Users/halis/.gemini/antigravity/brain/b63445c2-37f0-46a4-8ca8-5556eb65a8a3";
const LOCAL_PORT = 5173;
const BASE_URL = `http://localhost:${LOCAL_PORT}`;

function findBrowser() {
  const isWin = process.platform === "win32";
  const candidates = isWin ? [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"
  ] : ["/usr/bin/google-chrome", "/usr/bin/chromium"];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error("No browser found");
}

function isPortListening(port) {
  return new Promise((resolve) => {
    const req = http.get(`http://localhost:${port}/`, (res) => {
      res.resume();
      resolve(true);
    });
    req.on("error", () => resolve(false));
    req.setTimeout(800, () => {
      req.destroy();
      resolve(false);
    });
  });
}

const ANDROID_TABLET_UA = "Mozilla/5.0 (Linux; Android 13; SM-X906B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.6099.230 Safari/537.36";
const DESKTOP_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
const MOBILE_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

const FIXTURE_USER_ID = "825b2496-ecec-4b67-8343-f8aa3578c224";
const FIXTURE_INSTITUTION_ID = "11111111-1111-1111-1111-111111111111";

const FIXTURE_USER = {
  id: FIXTURE_USER_ID,
  email: "atlas-e2e-ai-tutor@aeternumatlas.com",
  role: "student",
  status: "active",
  name: "Estudante Aeternum Oficial",
  institution_id: FIXTURE_INSTITUTION_ID,
  institutionId: FIXTURE_INSTITUTION_ID,
  avatar_url: "",
  app_metadata: { role: "student" }
};

const FIXTURE_CARDIAC_MODEL = {
  id: "abb93126-c9be-4938-8eca-161f56864781",
  institution_id: FIXTURE_INSTITUTION_ID,
  title: "Coração Edição II — Morgue",
  slug: "coracao-humano-superficial",
  sketchfab_url: "https://sketchfab.com/3d-models/coracao-edicao-ii-morgue-d527b406b0dc430e888d0d016c02528a",
  embed_url: "https://sketchfab.com/models/d527b406b0dc430e888d0d016c02528a/embed",
  status: "active",
  anatomical_system: "Sistema cardiovascular",
  anatomical_region: "Tórax",
  difficulty_level: "intermediate",
  tags: [
    "Modelo anatômico tridimensional do coração humano baseado em peça cadavérica real (Morgue Edição II).",
    "Alta fidelidade morfológica externa escaneada com RealityScan voltada ao estudo topográfico das câmaras cardíacas."
  ]
};

const RESOLUTIONS = [
  { name: "360x800_mobile_portrait", width: 360, height: 800, isLandscape: false, isMobile: true, ua: MOBILE_UA },
  { name: "390x844_mobile_portrait", width: 390, height: 844, isLandscape: false, isMobile: true, ua: MOBILE_UA },
  { name: "768x1024_tablet_portrait", width: 768, height: 1024, isLandscape: false, isMobile: true, ua: ANDROID_TABLET_UA },
  { name: "1024x768_tablet_landscape", width: 1024, height: 768, isLandscape: true, isMobile: true, ua: ANDROID_TABLET_UA, isIncidentTarget: true },
  { name: "1280x800_tablet_landscape", width: 1280, height: 800, isLandscape: true, isMobile: true, ua: ANDROID_TABLET_UA },
  { name: "1366x768_laptop", width: 1366, height: 768, isLandscape: true, isMobile: false, ua: DESKTOP_UA },
  { name: "1440x900_desktop", width: 1440, height: 900, isLandscape: true, isMobile: false, ua: DESKTOP_UA },
  { name: "1536x864_desktop", width: 1536, height: 864, isLandscape: true, isMobile: false, ua: DESKTOP_UA },
  { name: "1920x1080_fullhd", width: 1920, height: 1080, isLandscape: true, isMobile: false, ua: DESKTOP_UA }
];

async function runResponsiveSuite() {
  console.log("================================================================================");
  console.log("P0.21-E6.2-REC.02 — 3D VIEWER RESPONSIVE RECOVERY & HOMOLOGATION SUITE");
  console.log("================================================================================");

  const listening = await isPortListening(LOCAL_PORT);
  if (!listening) {
    throw new Error(`Servidor Vite local não está ativo na porta ${LOCAL_PORT}`);
  }

  const browserPath = findBrowser();
  console.log("Navegador:", browserPath);

  const browser = await puppeteer.launch({
    executablePath: browserPath,
    headless: "new",
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-gpu",
      "--disable-dev-shm-usage"
    ]
  });

  const page = await browser.newPage();

  await page.setRequestInterception(true);
  page.on("request", (req) => {
    const url = req.url();
    const method = req.method();

    if (url.startsWith("http://localhost:") || url.startsWith("http://127.0.0.1:") || url.startsWith("data:")) {
      req.continue();
      return;
    }

    const origin = req.headers()["origin"] || BASE_URL;
    const reqHeaders = req.headers()["access-control-request-headers"] || "*";
    const corsHeaders = {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS, PATCH",
      "Access-Control-Allow-Headers": reqHeaders,
      "Access-Control-Allow-Credentials": "true"
    };

    if (method === "OPTIONS") {
      req.respond({ status: 200, headers: corsHeaders, body: "" });
      return;
    }

    if (url.includes("/auth/v1/token") || url.includes("/auth/v1/recover")) {
      req.respond({
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          access_token: "mock-jwt.eyJzdWIiOiI4MjViMjQ5Ni1lY2VjLTRiNjctODM0My1mOGFhMzU3OGMyMjQiLCJlbWFpbCI6ImF0bGFzLWUyZS1haS10dXRvckBhZXRlcm51bWF0bGFzLmNvbSIsInJvbGUiOiJhdXRoZW50aWNhdGVkIiwic2Vzc2lvbl9pZCI6IjAwMDAwMDAwLTAwMDAtMDAwMC0wMDAwLTAwMDAwMDAwMDAwMSJ9.sig",
          token_type: "bearer",
          expires_in: 3600,
          refresh_token: "mock-refresh",
          user: FIXTURE_USER
        })
      });
      return;
    }

    if (url.includes("/auth/v1/user") || url.includes("/auth/v1/session")) {
      req.respond({
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        body: JSON.stringify(FIXTURE_USER)
      });
      return;
    }

    if (url.includes("/rest/v1/users")) {
      const isSingle = (req.headers()["accept"] || "").includes("vnd.pgrst.object+json");
      req.respond({
        status: 200,
        headers: { ...corsHeaders, "Content-Type": isSingle ? "application/vnd.pgrst.object+json" : "application/json" },
        body: JSON.stringify(isSingle ? FIXTURE_USER : [FIXTURE_USER])
      });
      return;
    }

    if (url.includes("/rest/v1/atlas_models")) {
      const isSingle = (req.headers()["accept"] || "").includes("vnd.pgrst.object+json");
      if (isSingle) {
        req.respond({
          status: 406,
          headers: { ...corsHeaders, "Content-Type": "application/vnd.pgrst.object+json" },
          body: JSON.stringify({ code: "PGRST116", details: "The result contains 0 rows", hint: null, message: "No rows" })
        });
      } else {
        req.respond({
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          body: JSON.stringify([])
        });
      }
      return;
    }

    if (url.includes("/rest/v1/models_3d")) {
      const isSingle = (req.headers()["accept"] || "").includes("vnd.pgrst.object+json");
      req.respond({
        status: 200,
        headers: { ...corsHeaders, "Content-Type": isSingle ? "application/vnd.pgrst.object+json" : "application/json" },
        body: JSON.stringify(isSingle ? FIXTURE_CARDIAC_MODEL : [FIXTURE_CARDIAC_MODEL])
      });
      return;
    }

    if (url.includes("/rest/v1/model_annotations")) {
      req.respond({
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        body: JSON.stringify([])
      });
      return;
    }

    if (url.includes("/rest/v1/institutions")) {
      req.respond({
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        body: JSON.stringify([{ id: FIXTURE_INSTITUTION_ID, name: "Faculdade de Medicina Modelo", active: true }])
      });
      return;
    }

    // Default mock response
    req.respond({
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      body: JSON.stringify([])
    });
  });

  // Autenticar uma vez via login
  console.log("\n[Auth] Efetuando login sintético determinístico...");
  await page.setViewport({ width: 1024, height: 768, isLandscape: true });
  await page.goto(`${BASE_URL}/login?redirect=%2Fviewer%2Fcoracao-humano-superficial`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("input[name='email']", { timeout: 10000 });
  await page.type("input[name='email']", FIXTURE_USER.email, { delay: 10 });
  await page.type("input[name='password']", "MockPass123!", { delay: 10 });
  await page.click("button[type='submit']");

  console.log("[Auth] Aguardando redirecionamento para o visualizador...");
  await page.waitForFunction(() => window.location.pathname.includes("/viewer/"), { timeout: 15000 });
  await page.waitForSelector(".viewer-shell, .viewer-stage", { timeout: 15000 });
  await new Promise(r => setTimeout(r, 2000));
  console.log("[Auth] Visualizador carregado com sucesso em:", page.url());

  const suiteResults = [];

  for (const res of RESOLUTIONS) {
    console.log(`\n--------------------------------------------------------------------------------`);
    console.log(`Testando resolução: ${res.name} (${res.width}x${res.height}, landscape=${res.isLandscape})`);
    console.log(`--------------------------------------------------------------------------------`);

    await page.setUserAgent(res.ua);
    await page.setViewport({
      width: res.width,
      height: res.height,
      isLandscape: res.isLandscape,
      hasTouch: res.isMobile,
      isMobile: res.isMobile,
      deviceScaleFactor: 2
    });

    await new Promise(r => setTimeout(r, 1200));

    const metrics = await page.evaluate((resInfo) => {
      const getBox = (selector) => {
        const el = document.querySelector(selector);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const style = window.getComputedStyle(el);
        return {
          width: Math.round(r.width),
          height: Math.round(r.height),
          top: Math.round(r.top),
          bottom: Math.round(r.bottom),
          left: Math.round(r.left),
          right: Math.round(r.right),
          overflow: style.overflow,
          overflowY: style.overflowY,
          minHeight: style.minHeight,
          touchAction: style.touchAction
        };
      };

      const docHeight = document.documentElement.scrollHeight;
      const docClientHeight = document.documentElement.clientHeight;
      const bodyScrollHeight = document.body.scrollHeight;
      const isPageScrollable = (docHeight > docClientHeight + 2) || (bodyScrollHeight > window.innerHeight + 2);

      const shell = getBox(".viewer-shell");
      const topbar = getBox(".viewer-topbar");
      const stage = getBox(".viewer-stage");
      const canvasPanel = getBox(".viewer-canvas-panel.is-sketchfab-mode");
      const canvas = getBox(".viewer-canvas--sketchfab");
      const iframe = getBox(".aa-sketchfab-iframe");
      const header = getBox(".aa-viewer-header");
      const actions = getBox(".viewer-control-strip.viewer-model-actions");
      const marinaOrb = getBox(".atlas-viewer-ai-orb-control");

      // Verificação de contenção no viewport
      const isWithinViewport = (box) => box ? (box.bottom <= window.innerHeight + 2 && box.top >= 0) : false;
      const isFullViewportLocked = resInfo.isLandscape ? !isPageScrollable : true;

      return {
        viewport: { width: window.innerWidth, height: window.innerHeight },
        isPageScrollable,
        isFullViewportLocked,
        shell,
        topbar,
        stage,
        canvasPanel,
        canvas,
        iframe,
        header,
        actions,
        marinaOrb,
        canvasHeight: canvas ? canvas.height : 0,
        actionsVisibleInViewport: isWithinViewport(actions),
        iframeFillsCanvas: (iframe && canvas) ? (iframe.width >= canvas.width - 4 && iframe.height >= canvas.height - 4) : false
      };
    }, res);

    const shotPath = path.join(ARTIFACT_DIR, `rec02_viewer_${res.name}.png`);
    await page.screenshot({ path: shotPath, fullPage: false });

    const passed = res.isLandscape
      ? (!metrics.isPageScrollable && metrics.canvasHeight > 300 && metrics.actionsVisibleInViewport)
      : (metrics.canvasHeight > 250 && metrics.shell !== null && metrics.actions !== null);

    console.log(`   [Resultado]: ${passed ? "PASS" : "FAIL"}`);
    console.log(`   [Scrollable]: ${metrics.isPageScrollable} (Esperado: ${res.isLandscape ? "false" : "qualquer"})`);
    console.log(`   [Canvas Height]: ${metrics.canvasHeight}px`);
    console.log(`   [Actions in Viewport]: ${metrics.actionsVisibleInViewport}`);
    console.log(`   [Screenshot]: ${shotPath}`);

    suiteResults.push({
      resolution: res.name,
      dimensions: `${res.width}x${res.height}`,
      isLandscape: res.isLandscape,
      passed,
      metrics
    });
  }

  await browser.close();

  const allPassed = suiteResults.every(r => r.passed);
  console.log("\n================================================================================");
  console.log(`RESUMO DA SUÍTE RESPONSIVA: ${allPassed ? "100% APROVADA" : "FALHAS ENCONTRADAS"}`);
  console.log(`RESOLUÇÕES TESTADAS: ${suiteResults.length}`);
  console.log(`PASSOU: ${suiteResults.filter(r => r.passed).length} / ${suiteResults.length}`);
  console.log("================================================================================");

  const resultsJsonPath = path.join(ARTIFACT_DIR, "rec02_responsive_homologation_results.json");
  fs.writeFileSync(resultsJsonPath, JSON.stringify({ timestamp: new Date().toISOString(), allPassed, suiteResults }, null, 2));
  console.log(`Resultados salvos em: ${resultsJsonPath}`);

  return allPassed;
}

runResponsiveSuite().then(ok => {
  process.exit(ok ? 0 : 1);
}).catch(err => {
  console.error("Erro fatal na execução da suíte:", err);
  process.exit(1);
});
