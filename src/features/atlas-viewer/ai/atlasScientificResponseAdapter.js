/**
 * P0.22-AEB-ARCH-009-FED-S1-PREP — Scientific UX Adapter for Real Frontend Components
 * Reconciled with `atlas.hybrid-brain/1` (v0.95-reconciled-pending-s0-blockers).
 *
 * STRICT SCIENTIFIC INTEGRITY RULES:
 * 1. Never fabricate missing Rust contract fields (`scientific_state`, `medical_review_status`, `mnemonics`).
 * 2. Never present `recommended_reading` (e.g., Latarjet & Ruiz Liard) as a consulted source.
 * 3. Strip legacy client-sent `knowledgeGraphPrompt` and `institution_id` (FE-SEC-01).
 * 4. Never expose internal `sourceFile` paths or the 95 internal SC2 relations.
 */

import { getTutorI18nBundle } from "./atlasTutorI18n.js";

export const UI_SCIENTIFIC_STATES = Object.freeze({
  STANDBY: "STANDBY_TEMPORARY",
  REVOKED: "REVOKED_CONTENT",
  UNAVAILABLE: "CONTROLLED_UNAVAILABLE",
  VALIDATION_PENDING: "VALIDATION_PENDING",
  ABSTENTION: "SAFE_ABSTENTION",
  SCIENTIFIC_GROUNDED: "SCIENTIFIC_GROUNDED"
});

export function buildSanitizedTutorContext(baseContext = {}, user = null) {
  const {
    knowledgeGraphPrompt: _droppedGraph,
    institution_id: _droppedInst,
    ...safeRest
  } = baseContext || {};
  const firstName = String(user?.name || "").trim().split(/\s+/)[0] || null;
  return {
    ...safeRest,
    userName: user?.name || null,
    userFirstName: firstName,
    userRole: user?.role || "student"
  };
}

export function normalizeRecommendedReading(raw, language = "pt") {
  const tr = getTutorI18nBundle(language);
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw
      .filter(Boolean)
      .map((item) => {
        if (typeof item === "string") {
          return {
            label: item,
            note: tr.recReadingNoteDefault,
            consultedByAi: false
          };
        }
        return {
          label: [item.title || item.label, item.display_authors, item.edition].filter(Boolean).join(" — ") || String(item),
          note: item.disclaimer || item.note || tr.recReadingNoteDefault,
          consultedByAi: false
        };
      });
  }
  if (typeof raw === "object") {
    const refs = Array.isArray(raw.references) ? raw.references : [raw];
    return refs
      .filter(Boolean)
      .map((r) => ({
        label: [r.title || r.label, r.display_authors, r.edition].filter(Boolean).join(" — ") || r.text || "Latarjet & Ruiz Liard — Anatomia Humana",
        note: raw.disclaimer || r.disclaimer || tr.recReadingNoteDefault,
        consultedByAi: false
      }));
  }
  return [];
}

// Rótulos de exibição das fontes autorizadas registradas em `sources` do store (sem inferir edição/páginas).
const RECORD_WORD = Object.freeze({ pt: ["registro", "registros"], es: ["registro", "registros"], en: ["record", "records"], de: ["Eintrag", "Einträge"] });
const SOURCE_DISPLAY_TITLES = Object.freeze({
  "SRC-ONTO-UBERON-2026-11-05-HUMAN-VIEW": "Uberon — Uber-anatomy ontology (human-view), release 2026-11-05",
  "SRC-AET-W01-INTERNAL-AUTHORSHIP": "Aeternum Atlas — conteúdo autoral W01/REV48 (prévia acadêmica interna)"
});

// P0.23-R2.1: conteúdo autoral em SCIENTIFIC_DRAFT admitido por autorização executiva interna (sem revisão médica).
const INTERNAL_PREVIEW_SOURCE = "SRC-AET-W01-INTERNAL-AUTHORSHIP";
const PREVIEW_LABELS = Object.freeze({
  pt: { state: "Prévia acadêmica interna • SCIENTIFIC_DRAFT • sem revisão médica", review: "Revisão médica: pendente" },
  es: { state: "Vista previa académica interna • SCIENTIFIC_DRAFT • sin revisión médica", review: "Revisión médica: pendiente" },
  en: { state: "Internal academic preview • SCIENTIFIC_DRAFT • not medically reviewed", review: "Medical review: pending" },
  de: { state: "Interne akademische Vorschau • SCIENTIFIC_DRAFT • ohne ärztliche Prüfung", review: "Ärztliche Prüfung: ausstehend" }
});
function usesInternalPreview(message) {
  const list = [...(Array.isArray(message.sources) ? message.sources : []), ...(Array.isArray(message.sourceIds) ? message.sourceIds : [])];
  return list.some((s) => (typeof s === "string" ? s : s && (s.source_id || s.authSourceId)) === INTERNAL_PREVIEW_SOURCE);
}

export function normalizeConsultedSources(envelope = {}, language = "pt") {
  const tr = getTutorI18nBundle(language);
  const rawSources = Array.isArray(envelope.sources) ? envelope.sources : [];
  // P0.23-R2.1: `sources_consulted` (atlas.hybrid-brain/1) chega por registro; agrupa por fonte autorizada,
  // exibindo a obra/ontologia, a licença declarada e os registros efetivamente usados (sem páginas inventadas).
  if (rawSources.length > 0 && rawSources.every((s) => s && s.record_id && s.source_id)) {
    const bySource = new Map();
    for (const s of rawSources) {
      if (!bySource.has(s.source_id)) bySource.set(s.source_id, { license: s.license_declared || null, records: [] });
      bySource.get(s.source_id).records.push(s.title || s.record_id);
    }
    return [...bySource.entries()].map(([sourceId, info]) => ({
      authSourceId: null,
      bookTitle: SOURCE_DISPLAY_TITLES[sourceId] || sourceId,
      // P0.23-R2.1: cada estrutura W01 chega como 5 blocos com o mesmo título; lista-se cada estrutura uma vez.
      citationRef: (() => {
        const names = [...new Set(info.records)];
        return `${info.records.length} ${(RECORD_WORD[langKey(language)] || RECORD_WORD.pt)[info.records.length === 1 ? 0 : 1]}: ${names.slice(0, 6).join(", ")}${names.length > 6 ? "…" : ""}`;
      })(),
      pageNumber: null,
      eligibilityClass: null,
      declaredSpdx: info.license
    }));
  }
  if (rawSources.length > 0) {
    return rawSources.map((s) => ({
      authSourceId: s.authSourceId || s.source_id || null,
      bookTitle: s.bookTitle || s.book_title || s.title || s.source_id || tr.authorizedSourceFallback,
      citationRef: s.citationRef || s.citation || null,
      pageNumber: s.pageNumber ?? s.page_number ?? null,
      eligibilityClass: s.eligibilityClass || s.eligibility_class || null,
      declaredSpdx: s.declaredSpdx || s.declared_spdx || null
      // sourceFile intentionally never exposed!
    }));
  }
  const ids = Array.isArray(envelope.sourceIds || envelope.source_ids) ? (envelope.sourceIds || envelope.source_ids) : [];
  const cits = Array.isArray(envelope.citations) ? envelope.citations : [];
  return ids.map((id, idx) => ({
    authSourceId: id,
    bookTitle: id,
    citationRef: cits[idx] || null,
    pageNumber: null,
    eligibilityClass: null,
    declaredSpdx: null
  }));
}

// P0.23-R2.1 (UI): códigos internos de rota/abstenção nunca são exibidos crus ao estudante.
// O código original permanece disponível em `routeCode` (atributo data-* para diagnóstico).
const ROUTE_CODE_LABELS = Object.freeze({
  pt: {
    A_DIRECT_ANSWER: "Resposta direta do corpus autorizado",
    B_DETERMINISTIC_COMPOSITION: "Composição do corpus autorizado",
    C_SELECTIVE_INFERENCE: "Síntese assistida",
    D_SAFE_ABSTENTION: "Abstenção segura",
    OUT_OF_DOMAIN: "Fora do domínio anatômico",
    UNRECOGNIZED_ANATOMICAL_ENTITY: "Estrutura sem cobertura no corpus",
    ENTITY_RECOGNIZED_INSUFFICIENT_CONTENT: "Conteúdo autorizado insuficiente",
    CONTENT_BLOCKED_BY_GOVERNANCE_OR_PENDING_REVIEW: "Conteúdo em revisão",
    TERMINOLOGY_PENDING_OR_DISTINCT_ENTITY: "Terminologia em revisão",
    AMBIGUOUS_ENTITY_CLARIFICATION_REQUIRED: "Esclarecimento necessário",
    PURPOSE_NOT_AUTHORIZED: "Uso não autorizado",
    SAFETY_POLICY_REFUSAL: "Recusa por segurança",
    GENERATIVE_CAPACITY_OR_BUDGET_UNAVAILABLE: "Capacidade temporariamente indisponível"
  },
  es: {
    A_DIRECT_ANSWER: "Respuesta directa del corpus autorizado",
    B_DETERMINISTIC_COMPOSITION: "Composición del corpus autorizado",
    C_SELECTIVE_INFERENCE: "Síntesis asistida",
    D_SAFE_ABSTENTION: "Abstención segura",
    OUT_OF_DOMAIN: "Fuera del dominio anatómico",
    UNRECOGNIZED_ANATOMICAL_ENTITY: "Estructura sin cobertura en el corpus",
    ENTITY_RECOGNIZED_INSUFFICIENT_CONTENT: "Contenido autorizado insuficiente",
    CONTENT_BLOCKED_BY_GOVERNANCE_OR_PENDING_REVIEW: "Contenido en revisión",
    TERMINOLOGY_PENDING_OR_DISTINCT_ENTITY: "Terminología en revisión",
    AMBIGUOUS_ENTITY_CLARIFICATION_REQUIRED: "Aclaración necesaria",
    PURPOSE_NOT_AUTHORIZED: "Uso no autorizado",
    SAFETY_POLICY_REFUSAL: "Rechazo por seguridad",
    GENERATIVE_CAPACITY_OR_BUDGET_UNAVAILABLE: "Capacidad temporalmente no disponible"
  },
  en: {
    A_DIRECT_ANSWER: "Direct answer from authorized corpus",
    B_DETERMINISTIC_COMPOSITION: "Composed from authorized corpus",
    C_SELECTIVE_INFERENCE: "Assisted synthesis",
    D_SAFE_ABSTENTION: "Safe abstention",
    OUT_OF_DOMAIN: "Outside the anatomical domain",
    UNRECOGNIZED_ANATOMICAL_ENTITY: "Structure not covered by the corpus",
    ENTITY_RECOGNIZED_INSUFFICIENT_CONTENT: "Insufficient authorized content",
    CONTENT_BLOCKED_BY_GOVERNANCE_OR_PENDING_REVIEW: "Content under review",
    TERMINOLOGY_PENDING_OR_DISTINCT_ENTITY: "Terminology under review",
    AMBIGUOUS_ENTITY_CLARIFICATION_REQUIRED: "Clarification needed",
    PURPOSE_NOT_AUTHORIZED: "Use not authorized",
    SAFETY_POLICY_REFUSAL: "Safety refusal",
    GENERATIVE_CAPACITY_OR_BUDGET_UNAVAILABLE: "Capacity temporarily unavailable"
  },
  de: {
    A_DIRECT_ANSWER: "Direkte Antwort aus dem autorisierten Korpus",
    B_DETERMINISTIC_COMPOSITION: "Zusammengesetzt aus dem autorisierten Korpus",
    C_SELECTIVE_INFERENCE: "Unterstützte Synthese",
    D_SAFE_ABSTENTION: "Sichere Enthaltung",
    OUT_OF_DOMAIN: "Außerhalb des anatomischen Bereichs",
    UNRECOGNIZED_ANATOMICAL_ENTITY: "Struktur nicht im Korpus abgedeckt",
    ENTITY_RECOGNIZED_INSUFFICIENT_CONTENT: "Unzureichender autorisierter Inhalt",
    CONTENT_BLOCKED_BY_GOVERNANCE_OR_PENDING_REVIEW: "Inhalt in Prüfung",
    TERMINOLOGY_PENDING_OR_DISTINCT_ENTITY: "Terminologie in Prüfung",
    AMBIGUOUS_ENTITY_CLARIFICATION_REQUIRED: "Klärung erforderlich",
    PURPOSE_NOT_AUTHORIZED: "Nutzung nicht autorisiert",
    SAFETY_POLICY_REFUSAL: "Ablehnung aus Sicherheitsgründen",
    GENERATIVE_CAPACITY_OR_BUDGET_UNAVAILABLE: "Kapazität vorübergehend nicht verfügbar"
  }
});

const EXPERIMENTAL_LABELS = Object.freeze({
  pt: { badge: "Experimental • não validado cientificamente", title: "Resposta experimental técnica", state: "Sem validação científica" },
  es: { badge: "Experimental • no validado científicamente", title: "Respuesta experimental técnica", state: "Sin validación científica" },
  en: { badge: "Experimental • not scientifically validated", title: "Technical experimental response", state: "No scientific validation" },
  de: { badge: "Experimentell • nicht wissenschaftlich validiert", title: "Technische experimentelle Antwort", state: "Keine wissenschaftliche Validierung" }
});

function langKey(lang) {
  const l = String(lang || "pt").slice(0, 2).toLowerCase();
  return ROUTE_CODE_LABELS[l] ? l : "pt";
}

export function humanizeRouteCode(code, language = "pt") {
  if (!code) return null;
  const key = String(code).trim().toUpperCase();
  return ROUTE_CODE_LABELS[langKey(language)][key] || null;
}

function applyExperimentalLabels(vm, message, language) {
  if (message.experimentalScope !== "ONDA_01_T2_SYNTHETIC_NON_MEDICAL" || vm.isAbstention) return vm;
  const ex = EXPERIMENTAL_LABELS[langKey(language)];
  return { ...vm, badge: ex.badge, title: ex.title, scientificStateLabel: ex.state, medicalReviewLabel: null, isExperimental: true };
}

export function mapMessageToScientificViewModel(message = {}, language = "pt") {
  const effectiveLang = message.language || language || "pt";
  let vm = mapMessageToScientificViewModelRaw(message, effectiveLang);
  if (!vm.isAbstention && usesInternalPreview(message)) {
    const pl = PREVIEW_LABELS[langKey(effectiveLang)];
    vm = { ...vm, scientificStateLabel: pl.state, medicalReviewLabel: pl.review, isInternalPreview: true };
  }
  return applyExperimentalLabels(vm, message, effectiveLang);
}

function mapMessageToScientificViewModelRaw(message = {}, language = "pt") {
  const effectiveLang = language;
  const tr = getTutorI18nBundle(effectiveLang);
  const code = message.code || null;
  const mode = message.mode || "live";

  // 1. Standby temporário (calm A26 card, NO retry)
  if (mode === "standby" || code === "AI_TUTOR_SERVER_STANDBY" || message.knowledgeState === "SERVER_STANDBY") {
    return {
      uiState: UI_SCIENTIFIC_STATES.STANDBY,
      showRetryButton: false,
      badge: tr.standbyBadge,
      title: tr.standbyTitle,
      text: message.text || tr.standbyText,
      sourcesConsulted: [],
      recommendedReading: [],
      scientificStateLabel: null,
      medicalReviewLabel: null,
      mnemonics: [],
      isAbstention: true
    };
  }

  // 2. Conteúdo revogado (fail-closed, NO retry, zero revoked text)
  if (mode === "revoked" || code === "REVOKED_DURING_DELIVERY" || String(message.abstentionReason || "").startsWith("DELIVERY_GATE")) {
    return {
      uiState: UI_SCIENTIFIC_STATES.REVOKED,
      showRetryButton: false,
      badge: tr.revokedBadge,
      title: tr.revokedTitle,
      text: message.text || tr.revokedText,
      sourcesConsulted: [],
      recommendedReading: normalizeRecommendedReading(message.recommendedReading, effectiveLang),
      scientificStateLabel: tr.revokedStateLabel,
      medicalReviewLabel: tr.revokedMedicalLabel,
      mnemonics: [],
      isAbstention: true
    };
  }

  // 3. Indisponibilidade temporária controlada (retry allowed)
  if (mode === "error") {
    return {
      uiState: UI_SCIENTIFIC_STATES.UNAVAILABLE,
      showRetryButton: true,
      badge: tr.unavailableTitle,
      routeCode: code || "SERVICE_UNAVAILABLE",
      title: tr.unavailableTitle,
      text: message.text || tr.unavailableText,
      sourcesConsulted: [],
      recommendedReading: [],
      scientificStateLabel: null,
      medicalReviewLabel: null,
      mnemonics: [],
      isAbstention: true
    };
  }

  const abstentionReason = message.abstentionReason || message.abstention_reason || null;
  const knowledgeState = message.knowledgeState || message.route || null;
  const isPending =
    abstentionReason === "IDENTITY_RECOGNIZED_CLAIMS_PENDING_VALIDATION" ||
    knowledgeState === "VALIDATION_PENDING";

  const sourcesConsulted = normalizeConsultedSources(message, effectiveLang);
  const recommendedReading = normalizeRecommendedReading(message.recommendedReading ?? message.recommended_reading, effectiveLang);
  const mnemonics = Array.isArray(message.mnemonics) && message.mnemonics.length > 0 ? message.mnemonics : [];

  // Strict Non-Fabrication Rule (Section 5):
  // Never fabricate SC0-SC6 or medical review status when not supplied by the contract!
  const rawSciState = message.scientificState ?? message.scientific_state ?? null;
  const rawMedReview = message.medicalReviewStatus ?? message.medical_review_status ?? null;

  // 4. Estrutura reconhecida com conteúdo em validação (abstenção determinística)
  if (isPending) {
    return {
      uiState: UI_SCIENTIFIC_STATES.VALIDATION_PENDING,
      showRetryButton: false,
      badge: tr.pendingBadge,
      title: tr.pendingTitle,
      text: message.text || tr.pendingText,
      sourcesConsulted: [],
      recommendedReading,
      scientificStateLabel: rawSciState ? `${tr.sciStatePrefix} ${rawSciState}` : `${tr.sciStatePrefix} ${tr.sciStatePending}`,
      medicalReviewLabel: rawMedReview ? `${tr.medReviewPrefix} ${rawMedReview}` : `${tr.medReviewPrefix} ${tr.medReviewPending}`,
      mnemonics: [],
      isAbstention: true
    };
  }

  // 5. Abstenção fundamentada
  const isAbstention = Boolean(
    message.abstained === true ||
    message.isAbstention === true ||
    knowledgeState === "D_SAFE_ABSTENTION" ||
    knowledgeState === "INSUFFICIENT_AUTHORIZED_EVIDENCE" ||
    knowledgeState === "INSUFFICIENT_EVIDENCE" ||
    knowledgeState === "AI_PROCESSING_NOT_AUTHORIZED"
  );
  if (isAbstention) {
    return {
      uiState: UI_SCIENTIFIC_STATES.ABSTENTION,
      showRetryButton: false,
      badge: humanizeRouteCode(abstentionReason, effectiveLang) || humanizeRouteCode(knowledgeState, effectiveLang) || tr.abstentionBadgeDefault,
      routeCode: abstentionReason || knowledgeState || null,
      title: tr.abstentionTitle,
      text: message.text || tr.abstentionTextDefault,
      sourcesConsulted: [],
      recommendedReading,
      scientificStateLabel: rawSciState ? `${tr.sciStatePrefix} ${rawSciState}` : `${tr.sciStatePrefix} ${tr.sciStateUnavailable}`,
      medicalReviewLabel: rawMedReview ? `${tr.medReviewPrefix} ${rawMedReview}` : `${tr.medReviewPrefix} ${tr.medReviewUnavailable}`,
      mnemonics: [],
      isAbstention: true
    };
  }

  // 6. Resposta científica fundamentada com proveniência
  return {
    uiState: UI_SCIENTIFIC_STATES.SCIENTIFIC_GROUNDED,
    showRetryButton: false,
    badge: humanizeRouteCode(knowledgeState, effectiveLang) || tr.groundedBadgeDefault,
    routeCode: knowledgeState || null,
    title: tr.groundedTitle,
    text: message.text || "",
    sourcesConsulted,
    recommendedReading,
    scientificStateLabel: rawSciState ? `${tr.sciStatePrefix} ${rawSciState}` : `${tr.sciStatePrefix} ${tr.sciStateUnavailable}`,
    medicalReviewLabel: rawMedReview ? `${tr.medReviewPrefix} ${rawMedReview}` : `${tr.medReviewPrefix} ${tr.medReviewUnavailable}`,
    governanceVersion: message.governanceVersion || message.governance_version || null,
    mnemonics,
    isAbstention: false
  };
}
