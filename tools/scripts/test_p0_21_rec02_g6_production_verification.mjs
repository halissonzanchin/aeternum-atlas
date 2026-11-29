import puppeteer from "puppeteer-core";
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const PROD_URL = "https://www.aeternumatlas.com";
const ARTIFACT_DIR = "C:/Users/halis/.gemini/antigravity/brain/b63445c2-37f0-46a4-8ca8-5556eb65a8a3";

const TARGET_TEST_EMAIL = "atlas-e2e-ai-tutor@aeternumatlas.com";
const EXPECTED_MORGUE_UID = "d527b406b0dc430e888d0d016c02528a";
const EXPECTED_CRANIAL_UID = "0145e302fd94453c8f7fb2817e45060e";

function findBrowser() {
  const candidates = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error("No browser found");
}

function getCredential(target) {
  const psCode = `
$ProgressPreference = 'SilentlyContinue';
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using System.Text;
public class CredManager {
    [DllImport("advapi32.dll", EntryPoint = "CredReadW", CharSet = CharSet.Unicode, SetLastError = true)]
    public static extern bool CredRead(string target, int type, int reservedFlag, out IntPtr credentialPtr);
    [DllImport("advapi32.dll", EntryPoint = "CredFree", SetLastError = true)]
    public static extern void CredFree(IntPtr credentialPtr);
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    public struct CREDENTIAL {
        public int Flags;
        public int Type;
        public string TargetName;
        public string Comment;
        public System.Runtime.InteropServices.ComTypes.FILETIME LastWritten;
        public int CredentialBlobSize;
        public IntPtr CredentialBlob;
        public int Persist;
        public int AttributeCount;
        public IntPtr Attributes;
        public string TargetAlias;
        public string UserName;
    }
    public static string GetSecret(string target) {
        IntPtr credPtr;
        if (CredRead(target, 1, 0, out credPtr)) {
            try {
                CREDENTIAL cred = (CREDENTIAL)Marshal.PtrToStructure(credPtr, typeof(CREDENTIAL));
                if (cred.CredentialBlobSize > 0) {
                    byte[] blob = new byte[cred.CredentialBlobSize];
                    Marshal.Copy(cred.CredentialBlob, blob, 0, cred.CredentialBlobSize);
                    if (cred.CredentialBlobSize >= 2 && blob[1] == 0) return Encoding.Unicode.GetString(blob);
                    return Encoding.UTF8.GetString(blob);
                }
            } finally {
                CredFree(credPtr);
            }
        }
        return null;
    }
}
"@
[CredManager]::GetSecret("${target}")
`;
  const base64 = Buffer.from(psCode, "utf16le").toString("base64");
  const raw = execSync(`powershell -NoProfile -EncodedCommand ${base64}`, { encoding: "utf8" });
  const lines = raw.split("\n").map(l => l.trim()).filter(l => l && !l.startsWith("#") && !l.startsWith("<"));
  return lines[lines.length - 1] || "";
}

const ANDROID_TABLET_UA = "Mozilla/5.0 (Linux; Android 13; SM-X906B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.6099.230 Safari/537.36";

export async function runProductionVerification(options = {}) {
  const targetUrl = options.targetUrl || PROD_URL;
  console.log("================================================================================");
  console.log("AETERNUM ATLAS — P0.21-E6.2-REC.02-G6: PRODUCTION VERIFICATION SUITE");
  console.log(`TARGET: ${targetUrl}`);
  console.log("================================================================================");

  const qaEmail = TARGET_TEST_EMAIL;
  const qaPassword = getCredential("AeternumAtlas:AutomationTestAccount");
  if (!qaPassword) {
    throw new Error("Credencial de teste de automação não encontrada no Credential Manager.");
  }

  const browserPath = findBrowser();
  const browser = await puppeteer.launch({
    executablePath: browserPath,
    headless: "new",
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu"
    ]
  });

  const results = {
    target: targetUrl,
    timestamp: new Date().toISOString(),
    tests: {},
    allPassed: true
  };

  try {
    const page = await browser.newPage();
    await page.setUserAgent(ANDROID_TABLET_UA);

    // 1. HOME PÚBLICA
    console.log("\n[G6-Prod 1] Testando Home Pública...");
    await page.setViewport({ width: 1024, height: 768, isLandscape: true });
    await page.goto(`${targetUrl}/`, { waitUntil: "networkidle2", timeout: 35000 });
    const homeTitle = await page.title();
    console.log(`  Home title: "${homeTitle}"`);
    results.tests.home = { status: "PASS", title: homeTitle };

    // 2. LOGIN REAL COM CONTA DE TESTE
    console.log(`\n[G6-Prod 2] Autenticando com usuário de automação: ${qaEmail}...`);
    await page.goto(`${targetUrl}/login`, { waitUntil: "networkidle2", timeout: 35000 });

    await page.evaluate((email, password) => {
      const emailInput = document.querySelector('input[name="email"], input[type="email"]');
      const passInput = document.querySelector('input[name="password"], input[type="password"]');
      const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;

      nativeSetter.call(emailInput, email);
      emailInput.dispatchEvent(new Event("input", { bubbles: true }));

      nativeSetter.call(passInput, password);
      passInput.dispatchEvent(new Event("input", { bubbles: true }));
    }, qaEmail, qaPassword);

    await new Promise(r => setTimeout(r, 600));
    const submitBtn = await page.$("button.atlas-auth-submit, button[type='submit']");
    if (!submitBtn) throw new Error("Botão de submit de login não encontrado.");
    await submitBtn.click();

    console.log("  Aguardando redirecionamento para o dashboard acadêmico...");
    await page.waitForFunction(
      () => window.location.pathname.includes("/student") || window.location.pathname.includes("/dashboard"),
      { timeout: 35000 }
    );
    console.log(`  Login concluído com sucesso. URL atual: ${page.url()}`);
    results.tests.authentication = { status: "PASS", postLoginUrl: page.url() };

    // 3. VISUALIZADOR CARDÍACO EM TABLET LANDSCAPE (1024x768 - ALVO DO INCIDENTE)
    console.log("\n[G6-Prod 3] Testando Visualizador Cardíaco em Tablet Android Landscape (1024x768)...");
    await page.setViewport({ width: 1024, height: 768, isLandscape: true });
    await page.goto(`${targetUrl}/viewer/coracao-humano-superficial`, { waitUntil: "networkidle2", timeout: 35000 });
    await page.waitForSelector(".viewer-shell, .viewer-stage", { timeout: 20000 });
    await new Promise(r => setTimeout(r, 4000));

    // Captura inicial no topo
    const topShotPath = path.join(ARTIFACT_DIR, "g6_prod_cardiac_top_1024x768.png");
    await page.screenshot({ path: topShotPath, fullPage: false });

    // Métricas no topo
    const topMetrics = await page.evaluate(() => {
      const getBox = (sel) => {
        const el = document.querySelector(sel);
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

      const shell = document.querySelector(".viewer-shell");
      const shellScrollHeight = shell ? shell.scrollHeight : document.documentElement.scrollHeight;
      const shellClientHeight = shell ? shell.clientHeight : document.documentElement.clientHeight;
      const canScrollVertically = shellScrollHeight > shellClientHeight + 10;

      const iframe = document.querySelector(".aa-sketchfab-iframe, iframe[src*='sketchfab']");
      const iframeSrc = iframe ? iframe.src : "";
      let uidLoaded = "";
      const match = iframeSrc.match(/models\/([a-f0-9]{32})/);
      if (match) uidLoaded = match[1];

      const canvas = getBox(".viewer-canvas--sketchfab");
      const canvasEl = document.querySelector(".viewer-canvas--sketchfab");
      const canvasTouchAction = canvasEl ? window.getComputedStyle(canvasEl).touchAction : "";

      return {
        topbar: getBox(".viewer-topbar"),
        canvas,
        canvasTouchAction,
        shellScrollHeight,
        shellClientHeight,
        canScrollVertically,
        iframeSrc,
        uidLoaded
      };
    });

    console.log("  [Métricas Topo]:", topMetrics);

    // Rolagem intencional até a base
    await page.evaluate(() => {
      const shell = document.querySelector(".viewer-shell");
      if (shell) shell.scrollTop = shell.scrollHeight;
      window.scrollTo(0, document.body.scrollHeight);
    });
    await new Promise(r => setTimeout(r, 1200));

    // Captura após rolagem
    const scrolledShotPath = path.join(ARTIFACT_DIR, "g6_prod_cardiac_scrolled_1024x768.png");
    await page.screenshot({ path: scrolledShotPath, fullPage: false });

    // Métricas pós-rolagem
    const scrolledMetrics = await page.evaluate(() => {
      const getBox = (sel) => {
        const el = document.querySelector(sel);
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

      let marinaOverlapsButtons = false;
      const actionButtons = Array.from(document.querySelectorAll("[data-viewer-action]"));
      if (marinaOrb && typeof marinaOrb.left === "number" && typeof marinaOrb.right === "number") {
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
        allButtonsFound,
        isHeaderSticky,
        isActionsReachable,
        marinaOverlapsButtons,
        foundButtonsCount: foundButtons.filter(b => b.found).length
      };
    });

    console.log("  [Métricas Pós-Rolagem]:", scrolledMetrics);

    const isMorgueUid = topMetrics.uidLoaded === EXPECTED_MORGUE_UID;
    const canvasHeightOk = topMetrics.canvas && topMetrics.canvas.height >= 480;
    const touchProtected = topMetrics.canvasTouchAction === "none";
    const headerStickyOk = scrolledMetrics.isHeaderSticky;
    const actionsReachableOk = scrolledMetrics.isActionsReachable;
    const allButtonsOk = scrolledMetrics.allButtonsFound;
    const marinaNoOverlap = !scrolledMetrics.marinaOverlapsButtons;

    const cardiacViewerPass = isMorgueUid &&
                              canvasHeightOk &&
                              touchProtected &&
                              headerStickyOk &&
                              actionsReachableOk &&
                              allButtonsOk &&
                              marinaNoOverlap;

    results.tests.cardiac_viewer = {
      status: cardiacViewerPass ? "PASS" : "FAIL",
      isMorgueUid,
      morgueUidLoaded: topMetrics.uidLoaded,
      expectedUid: EXPECTED_MORGUE_UID,
      canvasHeight: topMetrics.canvas?.height,
      canvasTouchAction: topMetrics.canvasTouchAction,
      canScrollVertically: topMetrics.canScrollVertically,
      isHeaderSticky: scrolledMetrics.isHeaderSticky,
      isActionsReachable: scrolledMetrics.isActionsReachable,
      allButtonsFound: scrolledMetrics.allButtonsFound,
      marinaOverlapsButtons: scrolledMetrics.marinaOverlapsButtons,
      screenshots: { top: topShotPath, scrolled: scrolledShotPath }
    };

    // 4. CONTROLE DE NÃO-REGRESSÃO CRANIANO
    console.log("\n[G6-Prod 4] Executando Controle de Não-Regressão Craniano...");
    await page.goto(`${targetUrl}/viewer/corte-sagital-cranio-humano-superficial`, { waitUntil: "networkidle2", timeout: 35000 });
    await page.waitForSelector(".viewer-shell", { timeout: 20000 });
    await new Promise(r => setTimeout(r, 3000));

    const cranialMetrics = await page.evaluate(() => {
      const iframe = document.querySelector(".aa-sketchfab-iframe, iframe[src*='sketchfab']");
      const iframeSrc = iframe ? iframe.src : "";
      let uidLoaded = "";
      const match = iframeSrc.match(/models\/([a-f0-9]{32})/);
      if (match) uidLoaded = match[1];
      const topbar = document.querySelector(".viewer-topbar");
      const canvas = document.querySelector(".viewer-canvas--sketchfab");
      return {
        iframeSrc,
        uidLoaded,
        headerVisible: Boolean(topbar),
        canvasVisible: Boolean(canvas)
      };
    });

    const cranialShotPath = path.join(ARTIFACT_DIR, "g6_prod_cranial_non_regression.png");
    await page.screenshot({ path: cranialShotPath, fullPage: false });

    const cranialPass = cranialMetrics.uidLoaded === EXPECTED_CRANIAL_UID &&
                        cranialMetrics.headerVisible &&
                        cranialMetrics.canvasVisible;

    results.tests.cranial_viewer = {
      status: cranialPass ? "PASS" : "FAIL",
      cranialUidLoaded: cranialMetrics.uidLoaded,
      expectedUid: EXPECTED_CRANIAL_UID,
      headerVisible: cranialMetrics.headerVisible,
      canvasVisible: cranialMetrics.canvasVisible,
      screenshot: cranialShotPath
    };

    results.allPassed = Boolean(
      results.tests.home.status === "PASS" &&
      results.tests.authentication.status === "PASS" &&
      cardiacViewerPass &&
      cranialPass
    );

    console.log("\n================================================================================");
    console.log(`RESULTADO DA VERIFICAÇÃO PRODUTIVA G6: ${results.allPassed ? "100% APROVADA" : "FALHAS ENCONTRADAS"}`);
    console.log(`HOME: ${results.tests.home.status}`);
    console.log(`AUTH: ${results.tests.authentication.status}`);
    console.log(`VISUALIZADOR CARDÍACO: ${results.tests.cardiac_viewer.status} (UID: ${topMetrics.uidLoaded})`);
    console.log(`CONTROLE CRANIANO: ${results.tests.cranial_viewer.status} (UID: ${cranialMetrics.uidLoaded})`);
    console.log("================================================================================");

    const jsonPath = path.join(ARTIFACT_DIR, "p0_21_rec02_g6_production_verification_results.json");
    fs.writeFileSync(jsonPath, JSON.stringify(results, null, 2));
    console.log(`Relatório JSON salvo em: ${jsonPath}`);

    await browser.close();
    return results;

  } catch (err) {
    console.error("Erro fatal durante verificação produtiva:", err);
    await browser.close();
    results.allPassed = false;
    results.error = err.message;
    return results;
  }
}

// Execução direta via CLI se chamado
if (process.argv[1] && process.argv[1].endsWith("test_p0_21_rec02_g6_production_verification.mjs")) {
  const target = process.argv[2] || PROD_URL;
  runProductionVerification({ targetUrl: target }).then(res => {
    process.exit(res.allPassed ? 0 : 1);
  });
}
