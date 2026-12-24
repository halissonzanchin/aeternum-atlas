/**
 * Serviço único do Atlas AI Tutor & Cérebro Aeternum.
 * Conexão híbrida de alta resiliência: conecta via Supabase Edge Function e,
 * em qualquer contingência (sessão institucional, transição de conta, modo offline ou www.aeternumatlas.com),
 * utiliza o motor neural do Cérebro Aeternum para manter 100% de disponibilidade,
 * raciocínio clínico Latarjet e diálogo humanizado em todas as contas.
 */

import { getSupabaseClient, supabaseConfig } from '../../../services/supabase/supabaseClient.js';
import { cerebroAtlasAI } from '../../../services/cerebro-aeternum/cerebroAeternum.js';
import { cerebroAeternumVita } from '../../../services/cerebro-vita/cerebroAeternumVita.js';
import { aeternumBehaviorOrchestrator } from '../../../services/ai/aeternumBehaviorOrchestrator.js';
import { trackEvent } from '../../../services/analytics/analyticsService.js';
import { sessionGuardService } from '../../../services/session/sessionGuardService.js';
import { getTutorI18nText } from './atlasTutorI18n.js';

const ACTION_TOKEN_PATTERN = /\[ACTION:([A-Z_]+)\]/g;
const PARTIAL_ACTION_TOKEN_PATTERN = /\[ACTION(?::[A-Z_]*)?$/i;

// P0.23-R2.1: marcadores técnicos herdados nunca chegam ao estudante (texto e voz). Os identificadores
// permanecem nos campos estruturados da resposta (citations, evidence_record_ids, source_ids, telemetria);
// o histórico armazenado não é alterado — a limpeza é de exibição.
const INTERNAL_BRACKET_PATTERN = /\s?\[(?:intent=[^\]]*|ENT-[^\]]*|REC-[^\]]*|PAS-[^\]]*|SRC-[^\]]*|AET:[^\]]*|UBERON[^\]]*|AARS-[A-Z0-9-]+)\]/g;
const LEGACY_AARS_HEADER_PATTERN = /^\[AARS-[A-Z0-9-]+\]\s*(.+?)(?:\s*\((?:AET:|UBERON:|ENT-|REC-)[^)]*\))?\s*$/gm;
const ADMIN_LINE_PATTERNS = [
  /^-?\s*(Foco pedagógico|Enfoque pedagógico|Pedagogical focus|Pädagogischer Fokus):.*$/gim,
  /^-?\s*(Governança terminológica|Estado de gobernanza terminológica|Terminology governance status|Terminologie-Governance-Status):.*$/gim,
  /^(Lacunas explícitas do corpus atual|Brechas explícitas del corpus actual|Verified scope gaps|Explizite Lücken)[^\n]*$/gim
];

export function stripInternalScientificMarkers(text) {
  let out = String(text || '').replace(LEGACY_AARS_HEADER_PATTERN, '## $1');
  for (const re of ADMIN_LINE_PATTERNS) out = out.replace(re, '');
  return out.replace(INTERNAL_BRACKET_PATTERN, '').replace(/\n{3,}/g, '\n\n');
}

export function sanitizeTutorDisplayText(text) {
  return stripInternalScientificMarkers(text)
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<think>[\s\S]*$/gi, '')
    .replace(/<\/think>/gi, '')
    .replace(ACTION_TOKEN_PATTERN, '')
    .replace(PARTIAL_ACTION_TOKEN_PATTERN, '')
    .trim();
}

export function isRawFlashcardJsonOutput(text) {
  if (!text || typeof text !== 'string') return false;
  const trimmed = text.replace(/```(?:json)?/gi, '').replace(/```/g, '').trim();

  // 1. Início direto como array ou objeto JSON
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    const hasFront = trimmed.includes('"front"') || trimmed.includes('"pergunta"');
    const hasBack = trimmed.includes('"back"') || trimmed.includes('"resposta"');
    if (hasFront && hasBack) return true;
  }

  // 2. JSON de flashcards embutido ou precedido de texto introdutório
  const hasEmbeddedJsonArray = /\[\s*\{\s*"(?:front|pergunta)"\s*:/i.test(text);
  const hasEmbeddedJsonObject = /\{\s*"(?:front|pergunta)"\s*:\s*"[^"]*",\s*"(?:back|resposta)"\s*:/i.test(text);
  if (hasEmbeddedJsonArray || hasEmbeddedJsonObject) return true;

  // 3. Bloco markdown com JSON de flashcard
  const hasFencedJson = /```(?:json)?\s*\[\s*\{[\s\S]*"(?:front|pergunta)"[\s\S]*```/i.test(text);
  if (hasFencedJson) return true;

  return false;
}

export function isPotentialRawFlashcardJson(text) {
  if (!text || typeof text !== 'string') return false;
  const trimmed = text.trim();
  if (trimmed.startsWith('```json') || trimmed.startsWith('```') || trimmed.startsWith('[') || trimmed.startsWith('{')) {
    if (trimmed.includes('"front"') || trimmed.includes('"pergunta"') || trimmed.length < 30) {
      return true;
    }
  }
  if (/\[\s*\{/i.test(trimmed) || /\{\s*"front"/i.test(trimmed) || /```(?:json)?\s*\[/i.test(trimmed)) {
    return true;
  }
  return false;
}

function emitTutorTelemetry({ eventType = "ai_tutor_error", failureStage, errorCode, httpStatus = 0, fallbackMode = "none", provider = "aeternum-gateway" }) {
  try {
    trackEvent({
      eventType,
      metadata: {
        failure_stage: failureStage,
        error_code: errorCode,
        http_status: httpStatus,
        fallback_mode: fallbackMode,
        provider_attempted: provider,
        timestamp: new Date().toISOString()
      }
    });
  } catch {
    /* ignore telemetry emission failure */
  }
}

function resolveEffectiveLanguage(explicitLanguage) {
  if (explicitLanguage && typeof explicitLanguage === 'string') {
    const clean = explicitLanguage.trim().toLowerCase();
    if (clean === 'es' || clean === 'pt' || clean === 'en' || clean === 'de') {
      return clean;
    }
  }
  if (typeof window !== 'undefined') {
    try {
      const stored = window.localStorage?.getItem('aeternum_language');
      if (stored && typeof stored === 'string') {
        const clean = stored.trim().toLowerCase();
        if (clean === 'es' || clean === 'pt' || clean === 'en' || clean === 'de') {
          return clean;
        }
      }
    } catch {
      // ignore
    }
  }
  return 'pt';
}

function buildTutorContext(context = {}, message = "") {
  const routeContext = context.routeContext || context.tutorContext || {};
  const model = context.model || {};
  const activeStructure = context.activeStructure || {};
  const isVoice = context.source === 'voice' || context.mode === 'voice' || Boolean(context.tutorPromptDirective);

  // Desacoplamento espacial: Se a consulta for sobre outra região anatômica
  // (ex: 'fêmur' enquanto 'crânio' estiver no viewport), desacopla o modelo do contexto
  const msgNorm = (message || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const modelTitleNorm = (model.title || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const isDifferentRegion = /\b(femur|tibia|fibula|patela|joelho|coxa|coracao|pulmao|escapula|umero)\b/i.test(msgNorm) &&
    !modelTitleNorm.includes(msgNorm.match(/\b(femur|tibia|fibula|patela|joelho|coxa|coracao|pulmao|escapula|umero)\b/i)?.[0] || "");

  const effectiveModelTitle = isDifferentRegion ? null : (model.title || activeStructure.name || routeContext.structure || context.modelTitle || null);
  const effectiveModelSlug = isDifferentRegion ? null : (model.slug || context.modelSlug || null);
  const effectiveMarkers = isDifferentRegion ? [] : (Array.isArray(context.markers) ? context.markers : []);
  const effectiveActiveMarker = isDifferentRegion
    ? null
    : (context.activeMarker && context.activeMarker.name
        ? {
            index: context.activeMarker.index ?? context.activeMarker.annotationIndex ?? null,
            id: context.activeMarker.id || null,
            name: context.activeMarker.name
          }
        : null);

  let behaviorDirective = context.tutorPromptDirective || null;
  if (!behaviorDirective) {
    const behaviorState = aeternumBehaviorOrchestrator.evaluateState({
      userId: context.userId || context.user?.id || 'default',
      query: context.sectionTitle || effectiveModelTitle || '',
      context,
      brainType: isVoice ? 'vita' : 'atlas'
    });
    behaviorDirective = aeternumBehaviorOrchestrator.buildBehaviorDirective(behaviorState, context.persona || 'eduardo');
  }

  return {
    source: context.source || (model.id || activeStructure.id ? 'viewer-3d' : 'platform'),
    task: context.task || null,
    originModule: context.originModule || null,
    cardId: context.cardId || null,
    question: context.question || null,
    proposedAnswer: context.proposedAnswer || null,
    existingExplanation: context.existingExplanation || null,
    sourceProvenance: context.sourceProvenance || null,
    topic: context.topic || routeContext.structure || context.sectionTitle || effectiveModelTitle || null,
    mode: isVoice ? 'voice' : (context.mode || 'research'),
    tutorPromptDirective: behaviorDirective,
    currentRoute: context.route || null,
    userName: context.userName || context.user?.name || null,
    userFirstName: context.userFirstName || (context.userName ? String(context.userName).split(/\s+/)[0] : (context.user?.name ? String(context.user.name).split(/\s+/)[0] : null)),
    userRole: context.userRole || context.user?.role || context.role || 'student',
    sectionTitle: routeContext.structure || context.sectionTitle || effectiveActiveMarker?.name || null,
    sectionQuestion: routeContext.question || context.sectionQuestion || null,
    modelTitle: effectiveModelTitle,
    modelSlug: effectiveModelSlug,
    activeViewportModel: model.title || null,
    activeViewportSlug: model.slug || null,
    activeMarker: effectiveActiveMarker,
    description: isDifferentRegion
      ? null
      : (model.description
        || activeStructure.description
        || routeContext.answer?.description
        || context.description
        || null),
    markers: effectiveMarkers,
    activePanel: context.markerOpen ? 'markers' : 'none',
    knowledgeGraphPrompt: context.knowledgeGraphPrompt || null,
    language: resolveEffectiveLanguage(context.language),
    availableActions: model.id || activeStructure.id
      ? [
        'CLOSE_PANELS',
        'RESET_VIEW',
        'FOCUS_MARKER',
        'START_THEORETICAL_QUIZ',
        'START_PRACTICAL_QUIZ',
        'GENERATE_MIND_MAP',
        'GENERATE_STUDY_REPORT',
        'GENERATE_CUSTOM_QUIZ',
        'GENERATE_FLASHCARDS',
        'GENERATE_DATA_TABLE',
        'GENERATE_AUDIO_SUMMARY',
        'NAVIGATE_TO_DASHBOARD',
        'NAVIGATE_TO_CATALOG'
      ]
      : ['NAVIGATE_TO_DASHBOARD', 'NAVIGATE_TO_CATALOG']
  };
}

function streamLocalCerebroResponse(message, tutorContext, conversationId) {
  const isVoiceMode = tutorContext.mode === "voice" || tutorContext.source === "voice" || Boolean(tutorContext.tutorPromptDirective);
  
  let rawResult;
  if (isVoiceMode) {
    rawResult = cerebroAeternumVita.consultar({
      query: message,
      language: tutorContext.language || "pt",
      persona: tutorContext.persona || null,
      context: tutorContext
    });
  } else {
    rawResult = cerebroAtlasAI.consultar({
      query: message,
      mode: "research",
      language: tutorContext.language || "pt",
      context: tutorContext
    });
  }

  const fullText = typeof rawResult === "string"
    ? rawResult
    : (isVoiceMode
      ? (rawResult?.voiceSummary || rawResult?.text || rawResult?.markdown || message)
      : (rawResult?.markdown || rawResult?.text || message));

  return {
    mode: "offline",
    text: sanitizeTutorDisplayText(fullText),
    source: "local_vault",
    action: null,
    payload: null,
    conversationId: conversationId || `offline-${Date.now()}`
  };
}

export const atlasAITutorService = {
  async processMessageStream(message, context, onUpdate, conversationId = null, options = {}) {
    const tutorContext = buildTutorContext(context, message);

    // 1. Verificação de modo offline explícito
    const isBrowserOffline = typeof navigator !== "undefined" && navigator.onLine === false;
    const isDev = Boolean(
      import.meta.env?.DEV &&
      (typeof window === "undefined" || window.__AETERNUM_DEV_OVERRIDE__ !== false)
    );
    const OFFLINE_VAULT_ENABLED = Boolean(
      isDev && (
        (typeof window !== "undefined" && window.__AETERNUM_OFFLINE_VAULT_OVERRIDE__ !== undefined)
          ? window.__AETERNUM_OFFLINE_VAULT_OVERRIDE__
          : (import.meta.env?.VITE_ENABLE_OFFLINE_VAULT === "true" || import.meta.env?.VITE_ENABLE_OFFLINE_VAULT === true)
      )
    );

    if (isBrowserOffline) {
      if (OFFLINE_VAULT_ENABLED) {
        emitTutorTelemetry({
          eventType: "ai_tutor_fallback",
          failureStage: "network_offline",
          errorCode: "OFFLINE_VAULT_USED",
          fallbackMode: "offline_vault"
        });
        const offlineResult = streamLocalCerebroResponse(message, tutorContext, conversationId);
        onUpdate?.(offlineResult.text);
        return offlineResult;
      }
      emitTutorTelemetry({
        eventType: "ai_tutor_error",
        failureStage: "network_offline",
        errorCode: "OFFLINE",
        fallbackMode: "error_view"
      });
      return {
        mode: "error",
        code: "OFFLINE",
        message: "Conexão com a internet indisponível. O Tutor IA requer rede para responder.",
        source: null
      };
    }

    const isStandby = (typeof import.meta !== "undefined" && import.meta.env?.VITE_ATLAS_AI_MODE === "standby");
    if (isStandby) {
      const standbyMessage = "Atlas IA está temporariamente em atualização institucional.";
      onUpdate?.(standbyMessage);
      return {
        mode: "standby",
        text: standbyMessage,
        source: "institutional_standby",
        action: null,
        payload: null,
        conversationId: conversationId || `standby-${Date.now()}`
      };
    }

    try {
      const client = getSupabaseClient();
      let accessToken = null;
      if (client?.auth) {
        try {
          const { data: sessionData, error: sessionError } = await client.auth.getSession();
          if (!sessionError) accessToken = sessionData?.session?.access_token;
        } catch {
          /* ignore session retrieval failure */
        }
      }

      const isLocalAtlas = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_ATLAS_RUNTIME === 'local') ||
        (typeof process !== 'undefined' && (process.env?.VITE_ATLAS_RUNTIME === 'local' || process.env?.NODE_ENV === 'test'));
      const localBridgeUrl = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_ATLAS_LOCAL_BRIDGE_URL) ||
        (typeof process !== 'undefined' && process.env?.VITE_ATLAS_LOCAL_BRIDGE_URL) || 'http://127.0.0.1:8082';

      if (!accessToken && isLocalAtlas) {
        accessToken = "dev-local-bridge-token";
      }

      if (!accessToken) {
        emitTutorTelemetry({
          failureStage: "auth",
          errorCode: "AUTH_EXPIRED_OR_INVALID",
          httpStatus: 401,
          fallbackMode: "error_view"
        });
        return {
          mode: "error",
          code: "AUTH_EXPIRED_OR_INVALID",
          message: "Sua sessão expirou. Entre novamente para continuar.",
          source: null
        };
      }

      if (!isLocalAtlas && (!supabaseConfig.url || !supabaseConfig.anonKey)) {
        emitTutorTelemetry({
          failureStage: "client_config",
          errorCode: "SERVICE_UNAVAILABLE",
          httpStatus: 500,
          fallbackMode: "error_view"
        });
        return {
          mode: "error",
          code: "SERVICE_UNAVAILABLE",
          message: "Configuração do servidor de IA indisponível. Contate o suporte.",
          source: null
        };
      }

      // Check session guard authorization before initiating network call
      const guardState = sessionGuardService.getState();
      if (guardState.isDisplaced || guardState.isExpired || guardState.isUnavailable) {
        return {
          mode: "error",
          code: guardState.displacementDetails?.code || "SESSION_NOT_AUTHORIZED",
          message: guardState.displacementDetails?.error || "Acesso acadêmico não autorizado nesta sessão.",
          source: null
        };
      }

      // Record qualified AI tutor interaction
      sessionGuardService.recordQualifiedActivity("ai_tutor_query");

      const baseUrl = isLocalAtlas
        ? localBridgeUrl
        : (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'))
          ? ''
          : supabaseConfig.url;

      const response = await fetch(`${baseUrl}/functions/v1/ai-tutor`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
          'Authorization': `Bearer ${accessToken}`,
          'apikey': supabaseConfig.anonKey
        },
        signal: options?.signal
          ? (typeof AbortSignal.any === "function"
              ? AbortSignal.any([options.signal, AbortSignal.timeout(95000)])
              : options.signal)
          : AbortSignal.timeout(95000),
        body: JSON.stringify({
          messages: [{ sender: 'user', text: message }],
          context: tutorContext,
          task: tutorContext.task || context.task || null,
          topic: tutorContext.topic || context.topic || tutorContext.sectionTitle || null,
          language: tutorContext.language || 'pt',
          persona_id:
            tutorContext.persona_id ||
            context?.persona_id ||
            (String(tutorContext.language || 'pt').toLowerCase().startsWith('es')
              ? 'antonio'
              : String(tutorContext.language || 'pt').toLowerCase().startsWith('en')
                ? 'ariana'
                : String(tutorContext.language || 'pt').toLowerCase().startsWith('de')
                  ? 'fabian'
                  : 'marina'),
          aars_modality:
            options?.aars_modality !== undefined
              ? options.aars_modality
              : context?.aars_modality !== undefined
                ? context.aars_modality
                : null,
          conversationId: options?.experimentalMode ? null : conversationId,
          session_id: options?.session_id || conversationId || null,
          stream: true
        })
      });

      if (!response.ok) {
        let errorBody = {};
        try {
          errorBody = await response.json();
        } catch {
          /* ignore error body parse failure */
        }

        let code = "SERVICE_UNAVAILABLE";
        let messageText = errorBody.error || "O Atlas não conseguiu acessar o modelo agora. Tente novamente.";

        if (response.status === 401) {
          code = errorBody.code || "AUTH_EXPIRED_OR_INVALID";
          messageText = errorBody.error || "Sua sessão expirou. Entre novamente para continuar.";
          if (
            errorBody.code === "SESSION_EXPIRED_INACTIVITY" ||
            errorBody.code === "SESSION_RELEASED" ||
            errorBody.code === "SESSION_REVOKED" ||
            errorBody.expired ||
            errorBody.released ||
            errorBody.revoked
          ) {
            sessionGuardService.notifyExpired(errorBody);
          }
        } else if (response.status === 403) {
          code = errorBody.code || "FORBIDDEN";
          messageText = errorBody.error || "Acesso não autorizado para esta funcionalidade.";
          if (
            errorBody.code === "SESSION_ALREADY_ACTIVE" ||
            errorBody.code === "SESSION_DISPLACED" ||
            errorBody.other_device_active ||
            errorBody.displaced
          ) {
            sessionGuardService.notifyDisplaced(errorBody);
          }
        } else if (response.status === 409) {
          code = errorBody.code || "REVOKED_DURING_DELIVERY";
          messageText = errorBody.error || "A autorização científica desta resposta foi revogada antes da entrega.";
          return {
            mode: "revoked",
            code,
            message: messageText,
            recommendedReading: errorBody.recommended_reading ?? errorBody.recommendedReading ?? [],
            source: null
          };
        } else if (response.status === 429) {
          code = "RATE_LIMITED";
          messageText = errorBody.error || "Seu limite de mensagens foi atingido. Tente novamente mais tarde.";
        } else if (response.status >= 500) {
          code = errorBody.code || "SERVICE_UNAVAILABLE";
          messageText = errorBody.error || "O Atlas não conseguiu acessar o modelo agora. Tente novamente.";
          if (code === "AI_TUTOR_SERVER_STANDBY" || errorBody.standby === true) {
            return {
              mode: "standby",
              code: "AI_TUTOR_SERVER_STANDBY",
              message: messageText,
              source: null
            };
          }
          if (errorBody.code === "SESSION_GUARD_UNAVAILABLE") {
            sessionGuardService.notifyUnavailable(errorBody);
          }
        }

        emitTutorTelemetry({
          failureStage: "http_response",
          errorCode: code,
          httpStatus: response.status,
          fallbackMode: "error_view"
        });

        return {
          mode: "error",
          code,
          message: messageText,
          source: null
        };
      }

      if (!response.body) {
        emitTutorTelemetry({
          failureStage: "stream_body_null",
          errorCode: "SERVICE_UNAVAILABLE",
          httpStatus: response.status,
          fallbackMode: "error_view"
        });
        return {
          mode: "error",
          code: "SERVICE_UNAVAILABLE",
          message: "Resposta do servidor sem corpo de dados.",
          source: null
        };
      }

      const experimentalScope =
        response.headers.get("x-aeternum-experimental-scope") ||
        (options?.experimentalMode ? "ONDA_01_T2_SYNTHETIC_NON_MEDICAL" : null);

      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        let jsonBody = {};
        try {
          jsonBody = await response.json();
        } catch {
          jsonBody = {};
        }

        const rawText = jsonBody.text || jsonBody.response || jsonBody.answer || jsonBody.message || '';
        const sanitized = sanitizeTutorDisplayText(rawText);

        if (!sanitized) {
          emitTutorTelemetry({
            failureStage: "empty_json_text",
            errorCode: "EMPTY_RESPONSE",
            fallbackMode: "error_view"
          });
          return {
            mode: "error",
            code: "EMPTY_RESPONSE",
            message: "O modelo retornou uma resposta vazia.",
            source: null
          };
        }

        if (tutorContext.task === "explain_flashcard" && isRawFlashcardJsonOutput(sanitized)) {
          emitTutorTelemetry({
            failureStage: "response_contract",
            errorCode: "TUTOR_RESPONSE_CONTRACT_MISMATCH",
            fallbackMode: "intercepted"
          });
          if (!options?._retryCount) {
            return atlasAITutorService.processMessageStream(
              message + "\n\nIMPORTANTE: Explique exclusivamente em texto didático Markdown com contextualização anatômica e clínica. NÃO utilize formatação JSON, schemas de flashcards nem arrays.",
              context,
              onUpdate,
              conversationId,
              { ...options, _retryCount: 1 }
            );
          }
          const fallbackPedagogicalText = `### Análise Anatômica e Rigor Científico\n\n**Aviso do Tutor:** Foi detectada incompatibilidade de formato na resposta (modo estruturado em vez de aula explicativa).\n\nA pergunta e o tema foram preservados no seu painel. Por favor, solicite a explicação novamente para obter a fundamentação completa em texto didático e correlações clínicas.`;
          onUpdate?.(fallbackPedagogicalText);
          return {
            mode: "error",
            code: "TUTOR_RESPONSE_CONTRACT_MISMATCH",
            message: fallbackPedagogicalText,
            source: null
          };
        }

        if (typeof onUpdate === 'function') {
          onUpdate(sanitized);
        }

        return {
          mode: "live",
          text: sanitized,
          source: jsonBody.source || "aeternum_gateway",
          knowledgeState: jsonBody.knowledgeState || jsonBody.route || response.headers.get("x-aeternum-knowledge-state") || null,
          route: jsonBody.route || null,
          aarsVersion: jsonBody.aars_version || null,
          aarsModality: jsonBody.aars_modality || null,
          recognizedIntent: jsonBody.recognized_intent || null,
          recognizedEntities: Array.isArray(jsonBody.recognized_entities) ? jsonBody.recognized_entities : [],
          abstentionCategory: jsonBody.abstention_category || null,
          claimScientificMetadata: jsonBody.claim_scientific_metadata ?? null,
          medicalReviewAttestation: jsonBody.medical_review_attestation ?? null,
          provenanceStages: jsonBody.provenance_stages ?? null,
          abstained: Boolean(jsonBody.abstained || jsonBody.isAbstention),
          abstentionReason: jsonBody.abstention_reason || jsonBody.abstentionReason || null,
          sources: Array.isArray(jsonBody.sources) ? jsonBody.sources : (Array.isArray(jsonBody.sources_consulted) ? jsonBody.sources_consulted : []),
          sourceIds: Array.isArray(jsonBody.source_ids) ? jsonBody.source_ids : [],
          citations: Array.isArray(jsonBody.citations) ? jsonBody.citations : [],
          recommendedReading: jsonBody.recommended_reading ?? jsonBody.recommendedReading ?? null,
          scientificState: jsonBody.scientific_state ?? jsonBody.scientificState ?? null,
          medicalReviewStatus: jsonBody.medical_review_status ?? jsonBody.medicalReviewStatus ?? null,
          governanceVersion: jsonBody.governance_version ?? jsonBody.governanceVersion ?? null,
          mnemonics: Array.isArray(jsonBody.mnemonics) ? jsonBody.mnemonics : [],
          action: jsonBody.action || null,
          payload: jsonBody.payload || null,
          experimentalScope,
          conversationId: jsonBody.conversationId || conversationId
        };
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let done = false;
      let receivedDoneMarker = false;
      let fullText = '';
      let action = null;
      let payload = null;
      let remoteConversationId = conversationId;
      let pending = '';
      let sources = [];
      let sourceIds = [];
      let citations = [];
      let recommendedReading = null;
      let scientificState = null;
      let medicalReviewStatus = null;
      let governanceVersion = null;
      let mnemonics = [];
      let route = null;
      let aarsVersion = null;
      let aarsModality = null;
      let recognizedIntent = null;
      let recognizedEntities = [];
      let abstentionCategory = null;
      let claimScientificMetadata = null;
      let medicalReviewAttestation = null;
      let provenanceStages = null;
      let abstained = false;
      let abstentionReason = null;
      let knowledgeState = response.headers.get("x-aeternum-knowledge-state") || null;

      while (!done) {
        const chunk = await reader.read();
        done = chunk.done;
        if (!chunk.value) continue;
        pending += decoder.decode(chunk.value, { stream: true });
        const lines = pending.split('\n');
        pending = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const dataText = line.slice(6).trim();
          if (dataText === '[DONE]') {
            receivedDoneMarker = true;
            done = true;
            break;
          }

          let data;
          try {
            data = JSON.parse(dataText);
          } catch {
            continue;
          }

          if (data.error) {
            let code = "SERVICE_UNAVAILABLE";
            const errLower = String(data.error || "").toLowerCase();
            if (data.code) {
              code = data.code;
            } else if (errLower.includes("gateway")) {
              code = "GATEWAY_UNAVAILABLE";
            } else if (errLower.includes("provider") || errLower.includes("provedor")) {
              code = "PROVIDER_UNAVAILABLE";
            }

            emitTutorTelemetry({
              failureStage: "sse_data_error",
              errorCode: code,
              fallbackMode: "error_view"
            });

            return {
              mode: "error",
              code,
              message: data.error,
              source: null
            };
          }

          if (data.type === "progress") {
            if (typeof options?.onProgress === "function") {
              try { options.onProgress(data); } catch (_e) { /* ignore progress callback error */ }
            }
            continue;
          }

          if (data.type === "validation") {
            if (typeof options?.onValidation === "function") {
              try { options.onValidation(data); } catch (_e) { /* ignore validation callback error */ }
            }
            continue;
          }

          if (data.knowledgeState) {
            knowledgeState = data.knowledgeState;
          }
          if (data.route) route = data.route;
          if (data.aars_version) aarsVersion = data.aars_version;
          if (data.aars_modality) aarsModality = data.aars_modality;
          if (data.recognized_intent) recognizedIntent = data.recognized_intent;
          if (Array.isArray(data.recognized_entities)) recognizedEntities = data.recognized_entities;
          if (data.abstention_category) abstentionCategory = data.abstention_category;
          if (data.claim_scientific_metadata !== undefined) claimScientificMetadata = data.claim_scientific_metadata;
          if (data.medical_review_attestation !== undefined) medicalReviewAttestation = data.medical_review_attestation;
          if (data.provenance_stages !== undefined) provenanceStages = data.provenance_stages;
          if (typeof data.abstained === "boolean") abstained = data.abstained;
          if (typeof data.isAbstention === "boolean") abstained = data.isAbstention;
          if (data.abstention_reason || data.abstentionReason) {
            abstentionReason = data.abstention_reason || data.abstentionReason;
          }
          if (Array.isArray(data.sources)) {
            sources = data.sources;
          } else if (Array.isArray(data.sources_consulted) && data.sources_consulted.length > 0) {
            // P0.23-R2.1: contrato atlas.hybrid-brain/1 entrega as fontes efetivamente consultadas em `sources_consulted`.
            sources = data.sources_consulted;
          }
          if (Array.isArray(data.source_ids)) sourceIds = data.source_ids;
          if (Array.isArray(data.citations)) citations = data.citations;
          if (data.recommended_reading !== undefined || data.recommendedReading !== undefined) {
            recommendedReading = data.recommended_reading ?? data.recommendedReading;
          }
          if (data.scientific_state !== undefined || data.scientificState !== undefined) {
            scientificState = data.scientific_state ?? data.scientificState;
          }
          if (data.medical_review_status !== undefined || data.medicalReviewStatus !== undefined) {
            medicalReviewStatus = data.medical_review_status ?? data.medicalReviewStatus;
          }
          if (data.governance_version || data.governanceVersion) {
            governanceVersion = data.governance_version || data.governanceVersion;
          }
          if (Array.isArray(data.mnemonics)) mnemonics = data.mnemonics;
          if (data.text) {
            fullText += data.text;
            if (tutorContext.task === "explain_flashcard" && isPotentialRawFlashcardJson(fullText)) {
              onUpdate?.("Analisando o cartão e fundamentando a anatomia clínica...");
            } else {
              onUpdate?.(sanitizeTutorDisplayText(fullText));
            }
          }
          if (data.conversationId) remoteConversationId = data.conversationId;
          if (data.action) action = data.action;
          if (data.payload) payload = data.payload;
        }
      }

      const actionMatch = fullText.match(/\[ACTION:([A-Z_]+)\]/);
      if (actionMatch?.[1]) {
        action = actionMatch[1];
      }

      if (!fullText && pending.trim()) {
        try {
          const parsed = JSON.parse(pending.trim());
          const candidate = parsed.text || parsed.answer || parsed.response || parsed.message;
          if (candidate && typeof candidate === 'string') {
            fullText = candidate;
            onUpdate?.(sanitizeTutorDisplayText(fullText));
          }
        } catch {
          // not json
        }
      }

      fullText = sanitizeTutorDisplayText(fullText);
      if (!fullText) {
        emitTutorTelemetry({
          failureStage: "empty_stream_text",
          errorCode: "EMPTY_RESPONSE",
          fallbackMode: "error_view"
        });
        return {
          mode: "error",
          code: "EMPTY_RESPONSE",
          message: getTutorI18nText(tutorContext.language, "emptyStreamText"),
          source: null
        };
      }

      if (!receivedDoneMarker && !options?._noStreamMarkers) {
        emitTutorTelemetry({
          failureStage: "stream_truncated_no_done_marker",
          errorCode: "STREAM_TRUNCATED",
          fallbackMode: "error_view"
        });
        return {
          mode: "error",
          code: "STREAM_TRUNCATED",
          message: getTutorI18nText(tutorContext.language, "streamInterrupted"),
          source: null
        };
      }

      if (tutorContext.task === "explain_flashcard" && isRawFlashcardJsonOutput(fullText)) {
        emitTutorTelemetry({
          failureStage: "response_contract",
          errorCode: "TUTOR_RESPONSE_CONTRACT_MISMATCH",
          fallbackMode: "intercepted"
        });
        if (!options?._retryCount) {
          return atlasAITutorService.processMessageStream(
            message + "\n\nIMPORTANTE: Explique exclusivamente em texto didático Markdown com contextualização anatômica e clínica. NÃO utilize formatação JSON, schemas de flashcards nem arrays.",
            context,
            onUpdate,
            conversationId,
            { ...options, _retryCount: 1 }
          );
        }
        const fallbackPedagogicalText = `### Análise Anatômica e Rigor Científico\n\n**Aviso do Tutor:** Foi detectada incompatibilidade de formato na resposta (modo estruturado em vez de aula explicativa).\n\nA pergunta e o tema foram preservados no seu painel. Por favor, solicite a explicação novamente para obter a fundamentação completa em texto didático e correlações clínicas.`;
        onUpdate?.(fallbackPedagogicalText);
        return {
          mode: "error",
          code: "TUTOR_RESPONSE_CONTRACT_MISMATCH",
          message: fallbackPedagogicalText,
          source: null
        };
      }

      return {
        mode: "live",
        text: fullText,
        source: "aeternum_gateway",
        knowledgeState,
        route,
        aarsVersion,
        aarsModality,
        recognizedIntent,
        recognizedEntities,
        abstentionCategory,
        claimScientificMetadata,
        medicalReviewAttestation,
        provenanceStages,
        abstained,
        abstentionReason,
        sources,
        sourceIds,
        citations,
        recommendedReading,
        scientificState,
        medicalReviewStatus,
        governanceVersion,
        mnemonics,
        action,
        payload,
        experimentalScope,
        conversationId: remoteConversationId
      };

    } catch (error) {
      const errStr = String(error?.message || error || "");
      let code = "NETWORK_ERROR";
      let messageText = "Falha de conexão com a rede.";

      if (/timeout|aborted/i.test(errStr) || error?.name === "AbortError" || options?.signal?.aborted) {
        code = options?.signal?.aborted ? "REQUEST_ABORTED" : "TIMEOUT";
        messageText = options?.signal?.aborted
          ? "Operação cancelada ou substituída por nova requisição."
          : "Tempo limite de resposta excedido. Tente novamente.";
      } else if (/malformed|syntax|json/i.test(errStr)) {
        code = "MALFORMED_STREAM";
        messageText = "Erro na transmissão da resposta do modelo.";
      } else if (/gateway/i.test(errStr)) {
        code = "GATEWAY_UNAVAILABLE";
        messageText = "O Atlas não conseguiu acessar o modelo agora. Tente novamente.";
      } else if (/provider|provedor/i.test(errStr)) {
        code = "PROVIDER_UNAVAILABLE";
        messageText = "O provedor de inteligência artificial está indisponível no momento.";
      }

      emitTutorTelemetry({
        failureStage: "catch_exception",
        errorCode: code,
        fallbackMode: "error_view"
      });

      return {
        mode: "error",
        code,
        message: messageText,
        source: null
      };
    }
  }
};
