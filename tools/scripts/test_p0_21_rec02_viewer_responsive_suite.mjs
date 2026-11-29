import puppeteer from "puppeteer-core";
import fs from "node:fs";
import path from "node:path";
import http from "node:http";

const ARTIFACT_DIR = "C:/Users/halis/.gemini/antigravity/brain/b63445c2-37f0-46a4-8ca8-5556eb65a8a3";
const LOCAL_PORT = 5173;
const BASE_URL = `http://127.0.0.1:${LOCAL_PORT}`;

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
    const req = http.get(`http://127.0.0.1:${port}/`, (res) => {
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
  email: "atlas-e2e-ai-tutor@aeternum-atlas.com",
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
  sketchfab_uid: "d527b406b0dc430e888d0d016c02528a",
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

const FIXTURE_CRANIAL_MODEL = {
  id: "corte-sagital-cranio-humano-superficial",
  institution_id: FIXTURE_INSTITUTION_ID,
  title: "Corte Sagital do Crânio Humano — Modelo Superficial 3D",
  slug: "corte-sagital-cranio-humano-superficial",
  sketchfab_uid: "0145e302fd94453c8f7fb2817e45060e",
  sketchfab_url: "https://sketchfab.com/models/0145e302fd94453c8f7fb2817e45060e",
  embed_url: "https://sketchfab.com/models/0145e302fd94453c8f7fb2817e45060e/embed",
  status: "active"
};

const RESOLUTIONS = [
  { name: "360x800_mobile_portrait", width: 360, height: 800, isLandscape: false, isMobile: true, ua: MOBILE_UA },
  { name: "390x844_mobile_portrait", width: 390, height: 844, isLandscape: false, isMobile: true, ua: MOBILE_UA },
  { name: "768x1024_tablet_portrait", width: 768, height: 1024, isLandscape: false, isMobile: true, ua: ANDROID_TABLET_UA },
  { name: "1024x768_tablet_landscape", width: 1024, height: 768, isLandscape: true, isMobile: true, ua: ANDROID_TABLET_UA, isIncidentTarget: true },
  { name: "1024x600_tablet_landscape_browser_bars", width: 1024, height: 600, isLandscape: true, isMobile: true, ua: ANDROID_TABLET_UA, isReducedViewport: true },
  { name: "1280x800_tablet_landscape", width: 1280, height: 800, isLandscape: true, isMobile: true, ua: ANDROID_TABLET_UA },
  { name: "1366x768_laptop", width: 1366, height: 768, isLandscape: true, isMobile: false, ua: DESKTOP_UA },
  { name: "1440x900_desktop", width: 1440, height: 900, isLandscape: true, isMobile: false, ua: DESKTOP_UA },
  { name: "1536x864_desktop", width: 1536, height: 864, isLandscape: true, isMobile: false, ua: DESKTOP_UA },
  { name: "1920x1080_fullhd", width: 1920, height: 1080, isLandscape: true, isMobile: false, ua: DESKTOP_UA }
];

async function runResponsiveSuite() {
  console.log("================================================================================");
  console.log("P0.21-E6.2-REC.02-G5 — ACADEMIC VIEWER NAVIGATION RECOVERY & NATIVE CARDIAC ASSET");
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
          access_token: "mock-jwt.eyJzdWIiOiI4MjViMjQ5Ni1lY2VjLTRiNjctODM0My1mOGFhMzU3OGMyMjQiLCJlbWFpbCI6ImF0bGFzLWUyZS1haS10dXRvckBhZXRlcm51bS1hdGxhcy5jb20iLCJyb2xlIjoiYXV0aGVudGljYXRlZCIsInNlc3Npb25faWQiOiIwMDAwMDAwMC0wMDAwLTAwMDAtMDAwMC0wMDAwMDAwMDAwMDEifQ.sig",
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

    if (url.includes("/rest/v1/models_3d")) {
      const isSingle = (req.headers()["accept"] || "").includes("vnd.pgrst.object+json");
      const isCranial = url.includes("cranio");
      const modelPayload = isCranial ? FIXTURE_CRANIAL_MODEL : FIXTURE_CARDIAC_MODEL;
      req.respond({
        status: 200,
        headers: { ...corsHeaders, "Content-Type": isSingle ? "application/vnd.pgrst.object+json" : "application/json" },
        body: JSON.stringify(isSingle ? modelPayload : [modelPayload])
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

    if (url.includes("sketchfab-viewer-1.12.1.js")) {
      req.respond({
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/javascript"
        },
        body: `
          window.Sketchfab = function(version, iframe) {
            this.init = function(uid, options) {
              if (iframe) {
                iframe.src = "https://sketchfab.com/models/" + uid + "/embed?autostart=1";
              }
              setTimeout(function() {
                if (options && options.success) {
                  options.success({
                    addEventListener: function(event, cb) {
                      if (event === "viewerready") setTimeout(cb, 50);
                    },
                    start: function() {},
                    stop: function() {},
                    getAnnotationList: function(cb) { cb([]); }
                  });
                }
              }, 50);
            };
          };
        `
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

  // Autenticação mock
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

    // Reset scroll to top
    await page.evaluate(() => {
      const shell = document.querySelector(".viewer-shell");
      if (shell) shell.scrollTop = 0;
      window.scrollTo(0, 0);
    });

    await new Promise(r => setTimeout(r, 1000));

    // Captura inicial no topo
    const topShotPath = path.join(ARTIFACT_DIR, `rec02_g5_viewer_${res.name}_top.png`);
    await page.screenshot({ path: topShotPath, fullPage: false });

    // Métricas na posição inicial (topo)
    const topMetrics = await page.evaluate(() => {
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
          position: style.position,
          overflowY: style.overflowY,
          touchAction: style.touchAction
        };
      };

      const shellEl = document.querySelector(".viewer-shell");
      const shellScrollHeight = shellEl ? shellEl.scrollHeight : document.documentElement.scrollHeight;
      const shellClientHeight = shellEl ? shellEl.clientHeight : document.documentElement.clientHeight;
      const canScrollVertically = shellScrollHeight > shellClientHeight + 10;

      const iframeEl = document.querySelector(".aa-sketchfab-iframe") || document.querySelector("iframe");
      const iframeSrc = iframeEl ? (iframeEl.getAttribute("src") || iframeEl.src || "") : "";

      const topbar = getBox(".viewer-topbar");
      const canvas = getBox(".viewer-canvas--sketchfab");
      const actions = getBox(".viewer-control-strip.viewer-model-actions");
      const marinaOrb = getBox(".atlas-viewer-ai-orb-control");

      return {
        topbar,
        canvas,
        actions,
        marinaOrb,
        shellScrollHeight,
        shellClientHeight,
        canScrollVertically,
        iframeSrc,
        hasMorgueUid: iframeSrc.includes("d527b406b0dc430e888d0d016c02528a"),
        canvasTouchAction: canvas ? canvas.touchAction : ""
      };
    });

    // Executa rolagem intencional até a base (para revelar todos os controles e informações)
    await page.evaluate(() => {
      const shell = document.querySelector(".viewer-shell");
      if (shell) {
        shell.scrollTop = shell.scrollHeight;
      }
      window.scrollTo(0, document.body.scrollHeight);
    });

    await new Promise(r => setTimeout(r, 800));

    // Captura após rolagem intencional
    const scrolledShotPath = path.join(ARTIFACT_DIR, `rec02_g5_viewer_${res.name}_scrolled.png`);
    await page.screenshot({ path: scrolledShotPath, fullPage: false });

    // Métricas após rolagem
    const scrolledMetrics = await page.evaluate(() => {
      const getBox = (selector) => {
        const el = document.querySelector(selector);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return {
          width: Math.round(r.width),
          height: Math.round(r.height),
          top: Math.round(r.top),
          bottom: Math.round(r.bottom),
          left: Math.round(r.left),
          right: Math.round(r.right)
        };
      };

      const topbar = getBox(".viewer-topbar");
      const actions = getBox(".viewer-control-strip.viewer-model-actions");
      const marinaOrb = getBox(".atlas-viewer-ai-orb-control");

      // Auditando grupos de ações
      const groups = Array.from(document.querySelectorAll(".viewer-model-actions__group")).map(g => ({
        id: g.getAttribute("data-action-group"),
        buttonCount: g.querySelectorAll("button").length
      }));

      // Verificando os 10 botões auditados
      const expectedButtons = [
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

      const foundButtons = expectedButtons.map(name => {
        const btn = document.querySelector(`[data-viewer-action="${name}"]`);
        return {
          name,
          found: Boolean(btn),
          height: btn ? btn.getBoundingClientRect().height : 0
        };
      });

      const allButtonsFound = foundButtons.every(b => b.found && b.height >= 28);
      const isHeaderSticky = topbar ? topbar.top <= 2 : false;
      const isActionsReachable = actions ? (actions.top < window.innerHeight && actions.bottom > 0) : false;

      // Verificação se Marina sobrepõe botões de ações
      let marinaOverlapsButtons = false;
      const actionButtons = Array.from(document.querySelectorAll("[data-viewer-action]"));
      if (marinaOrb) {
        for (const btn of actionButtons) {
          const br = btn.getBoundingClientRect();
          const overlap = !(
            marinaOrb.bottom < br.top ||
            marinaOrb.top > br.bottom ||
            marinaOrb.right < br.left ||
            marinaOrb.left > br.right
          );
          if (overlap) {
            marinaOverlapsButtons = true;
            break;
          }
        }
      }

      return {
        topbar,
        actions,
        marinaOrb,
        groups,
        allButtonsFound,
        isHeaderSticky,
        isActionsReachable,
        marinaOverlapsButtons,
        foundButtonsCount: foundButtons.filter(b => b.found).length
      };
    });

    const passed = Boolean(
      topMetrics.hasMorgueUid &&
      topMetrics.canvas && topMetrics.canvas.height >= 380 &&
      topMetrics.canvasTouchAction === "none" &&
      scrolledMetrics.allButtonsFound &&
      scrolledMetrics.isHeaderSticky &&
      scrolledMetrics.isActionsReachable &&
      !scrolledMetrics.marinaOverlapsButtons
    );

    console.log(`   [Resultado]: ${passed ? "PASS" : "FAIL"}`);
    console.log(`   [Morgue UID no iframe]: ${topMetrics.hasMorgueUid ? "SIM (d527b406b0dc430e888d0d016c02528a)" : "NÃO"}`);
    console.log(`   [Canvas Height]: ${topMetrics.canvas?.height}px (touchAction: ${topMetrics.canvasTouchAction})`);
    console.log(`   [Rolagem Intencional]: ${topMetrics.canScrollVertically ? "DISPONÍVEL" : "CONTEÚDO JÁ COUBE EM TELA"}`);
    console.log(`   [Header Sticky no topo pós-scroll]: ${scrolledMetrics.isHeaderSticky}`);
    console.log(`   [Ações alcançáveis pós-scroll]: ${scrolledMetrics.isActionsReachable}`);
    console.log(`   [Todos os 10 botões acessíveis]: ${scrolledMetrics.allButtonsFound} (${scrolledMetrics.foundButtonsCount}/10)`);
    console.log(`   [Marina sobrepõe botões]: ${scrolledMetrics.marinaOverlapsButtons ? "SIM (ALERTA)" : "NÃO (LIVRE)"}`);
    console.log(`   [Screenshot Topo]: ${topShotPath}`);
    console.log(`   [Screenshot Scrolled]: ${scrolledShotPath}`);

    suiteResults.push({
      resolution: res.name,
      dimensions: `${res.width}x${res.height}`,
      isLandscape: res.isLandscape,
      passed,
      topMetrics,
      scrolledMetrics
    });
  }

  // ---------------------------------------------------------------------------
  // Controle de Não-Regressão Craniano
  // ---------------------------------------------------------------------------
  console.log(`\n--------------------------------------------------------------------------------`);
  console.log(`Executando Controle de Não-Regressão no Modelo Craniano...`);
  console.log(`--------------------------------------------------------------------------------`);
  await page.goto(`${BASE_URL}/viewer/corte-sagital-cranio-humano-superficial`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".viewer-shell", { timeout: 15000 });
  await new Promise(r => setTimeout(r, 2000));

  const cranialMetrics = await page.evaluate(() => {
    const iframeEl = document.querySelector(".aa-sketchfab-iframe") || document.querySelector("iframe");
    const iframeSrc = iframeEl ? (iframeEl.getAttribute("src") || iframeEl.src || "") : "";
    const topbar = document.querySelector(".viewer-topbar");
    const canvas = document.querySelector(".viewer-canvas--sketchfab");
    return {
      iframeSrc,
      hasCranialUid: iframeSrc.includes("0145e302fd94453c8f7fb2817e45060e"),
      headerVisible: Boolean(topbar),
      canvasVisible: Boolean(canvas)
    };
  });

  const cranialShotPath = path.join(ARTIFACT_DIR, `rec02_g5_cranial_non_regression.png`);
  await page.screenshot({ path: cranialShotPath, fullPage: false });

  console.log(`   [Cranial UID]: ${cranialMetrics.hasCranialUid ? "CONFIRMADO (0145e302fd94453c8f7fb2817e45060e)" : "FALHA"}`);
  console.log(`   [Header Visível]: ${cranialMetrics.headerVisible}`);
  console.log(`   [Canvas Visível]: ${cranialMetrics.canvasVisible}`);
  console.log(`   [Screenshot Craniano]: ${cranialShotPath}`);

  await browser.close();

  const allPassed = suiteResults.every(r => r.passed) && cranialMetrics.hasCranialUid;
  console.log("\n================================================================================");
  console.log(`RESUMO DA SUÍTE RESPONSIVA G5: ${allPassed ? "100% APROVADA" : "FALHAS ENCONTRADAS"}`);
  console.log(`RESOLUÇÕES TESTADAS: ${suiteResults.length}`);
  console.log(`PASSOU: ${suiteResults.filter(r => r.passed).length} / ${suiteResults.length}`);
  console.log(`CONTROLE CRANIANO: ${cranialMetrics.hasCranialUid ? "APROVADO" : "FALHA"}`);
  console.log("================================================================================");

  const resultsJsonPath = path.join(ARTIFACT_DIR, "rec02_g5_responsive_homologation_results.json");
  fs.writeFileSync(resultsJsonPath, JSON.stringify({ timestamp: new Date().toISOString(), allPassed, suiteResults, cranialMetrics }, null, 2));
  console.log(`Resultados salvos em: ${resultsJsonPath}`);

  return allPassed;
}

runResponsiveSuite().then(ok => {
  process.exit(ok ? 0 : 1);
}).catch(err => {
  console.error("Erro fatal na execução da suíte G5:", err);
  process.exit(1);
});
