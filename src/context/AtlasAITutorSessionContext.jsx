import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";
import { useLanguage } from "./LanguageContext";
import {
  atlasAITutorService,
  sanitizeTutorDisplayText
} from "../features/atlas-viewer/ai/atlasAITutorService";
import { DEFAULT_AARS_MODALITY, normalizeSelectableModality } from "../features/atlas-viewer/ai/AarsModalitySelector";
import { buildSanitizedTutorContext } from "../features/atlas-viewer/ai/atlasScientificResponseAdapter";
import { getSupabaseClient, isSupabaseConfigured } from "../services/supabase/supabaseClient";

const STORAGE_VERSION = 2;
const MAX_MESSAGES = 160;
const EXP_TECH_ALLOWED_UUID = "a3911a5c-a3d0-4318-9d45-f6be6ac38fb4";
const EXP_TECH_ALLOWED_EMAIL = "halissonzanchin@aeternumatlas.com";

function createExperimentalSessionId() {
  const shortId =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID().slice(0, 8)
      : `${Date.now().toString(36)}-${Math.random().toString(16).slice(2, 6)}`;
  return `onda01t2-exp-ui-${shortId}`;
}

function buildExperimentalWelcomeMessage() {
  return {
    id: "atlas-ai-welcome-exp",
    sender: "ai",
    mode: "live",
    experimentalScope: "ONDA_01_T2_SYNTHETIC_NON_MEDICAL",
    text: "Modo experimental técnico ativo (escopo não médico, corpus técnico sintético). As respostas deste modo são experimentais e não constituem conteúdo científico validado. Volte ao modo padrão a qualquer momento."
  };
}

export function buildPersonalizedWelcomeMessage(user, t = null) {
  const firstName = String(user?.name || "").trim().split(/\s+/)[0] || "";
  let text = "";
  if (t) {
    text = firstName
      ? t("tutor.welcomeGreeting", { name: firstName, defaultValue: `Olá, ${firstName}! Sou o Atlas AI Tutor. Esta conversa acompanha você por toda a plataforma. Posso explicar estruturas, relacionar conteúdos e manter a continuidade do seu estudo entre o Atlas, a biblioteca e os modelos 3D.` })
      : t("tutor.welcomeGreetingGeneric", { defaultValue: "Olá! Sou o Atlas AI Tutor. Esta conversa acompanha você por toda a plataforma. Posso explicar estruturas, relacionar conteúdos e manter a continuidade do seu estudo entre o Atlas, a biblioteca e os modelos 3D." });
  } else {
    text = firstName
      ? `Olá, ${firstName}! Sou o Atlas AI Tutor. Esta conversa acompanha você por toda a plataforma. Posso explicar estruturas, relacionar conteúdos e manter a continuidade do seu estudo entre o Atlas, a biblioteca e os modelos 3D.`
      : "Olá, sou o Atlas AI Tutor. Esta conversa acompanha você por toda a plataforma. Posso explicar estruturas, relacionar conteúdos e manter a continuidade do seu estudo entre o Atlas, a biblioteca e os modelos 3D.";
  }

  return {
    id: "atlas-ai-welcome",
    sender: "ai",
    text
  };
}

const AtlasAITutorSessionContext = createContext(null);

function createMessageId(prefix) {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function normalizeStoredMessages(messages, welcomeMessage) {
  const fallbackWelcome = welcomeMessage || buildPersonalizedWelcomeMessage(null);
  if (!Array.isArray(messages) || messages.length === 0) {
    return [fallbackWelcome];
  }

  const normalized = messages
    .filter((message) => message && typeof message.text === "string" && message.text.trim() && message.mode !== "error")
    .slice(-MAX_MESSAGES)
    .map((message) => {
      const isWelcome = message.id === "atlas-ai-welcome";
      return {
        id: message.id || createMessageId(message.sender || "message"),
        sender: message.sender === "user" ? "user" : "ai",
        mode: message.mode || (message.sender === "user" ? "user" : "live"),
        source: message.source || (message.sender === "user" ? null : "aeternum_gateway"),
        code: message.code || null,
        text: isWelcome && welcomeMessage
          ? welcomeMessage.text
          : message.sender === "user"
            ? message.text
            : sanitizeTutorDisplayText(message.text),
        action: message.action || null,
        payload: message.payload ?? null,
        contextLabel: message.contextLabel || null,
        createdAt: message.createdAt || null
      };
    });

  return normalized.length ? normalized : [fallbackWelcome];
}

function readStoredSession(storageKey, welcomeMessage) {
  const fallbackWelcome = welcomeMessage || buildPersonalizedWelcomeMessage(null);
  if (typeof window === "undefined") {
    return {
      messages: [fallbackWelcome],
      draft: "",
      connectionMode: "idle",
      conversationId: null
    };
  }

  try {
    const stored = JSON.parse(window.localStorage.getItem(storageKey) || "null");
    if (stored?.version >= 1 && stored?.version <= STORAGE_VERSION) {
      return {
        messages: normalizeStoredMessages(stored.messages, welcomeMessage),
        draft: typeof stored.draft === "string" ? stored.draft : "",
        connectionMode: stored.connectionMode || "idle",
        conversationId: typeof stored.conversationId === "string" ? stored.conversationId : null,
        aarsModality: normalizeSelectableModality(typeof stored.aarsModality === "string" ? stored.aarsModality : DEFAULT_AARS_MODALITY)
      };
    }
  } catch {
    // Uma sessão corrompida é descartada sem impedir o uso do Tutor IA.
  }

  return {
    messages: [fallbackWelcome],
    draft: "",
    connectionMode: "idle",
    conversationId: null,
    aarsModality: DEFAULT_AARS_MODALITY
  };
}

// P0.23-R2.1 (unificação): o seletor Tier 1/Tier 2 não faz parte da experiência acadêmica normal.
// Só é exposto à conta allowlistada quando o diagnóstico é ativado explicitamente nesta aba
// (`?atlas_diag=1`; `?atlas_diag=0` desativa). A autorização efetiva continua no servidor (Edge).
const DIAGNOSTIC_FLAG_KEY = "aeternum_atlas_diag";
function readDiagnosticFlag() {
  if (typeof window === "undefined") return false;
  try {
    const param = new URLSearchParams(window.location.search).get("atlas_diag");
    if (param === "1") window.sessionStorage.setItem(DIAGNOSTIC_FLAG_KEY, "1");
    if (param === "0") window.sessionStorage.removeItem(DIAGNOSTIC_FLAG_KEY);
    return window.sessionStorage.getItem(DIAGNOSTIC_FLAG_KEY) === "1";
  } catch {
    return false;
  }
}

export function AtlasAITutorSessionProvider({ children, user }) {
  const { t } = useLanguage();
  const identity = user?.id || user?.email || "anonymous";
  const isExperimentalHybridEligible = useMemo(() => {
    const uid = String(user?.id || "").trim().toLowerCase();
    const email = String(user?.email || "").trim().toLowerCase();
    const allowlisted = uid === EXP_TECH_ALLOWED_UUID || email === EXP_TECH_ALLOWED_EMAIL;
    return allowlisted && readDiagnosticFlag();
  }, [user?.email, user?.id]);
  const storageKey = `aeternum_atlas_ai_session:${identity}`;
  const expStorageKey = `aeternum_atlas_ai_exp_session:${identity}`;
  const personalizedWelcome = useMemo(() => buildPersonalizedWelcomeMessage(user, t), [user?.name, t]);
  const initialSession = useMemo(() => readStoredSession(storageKey, personalizedWelcome), [storageKey, personalizedWelcome]);
  const [messages, setMessages] = useState(initialSession.messages);
  const [draft, setDraftState] = useState(initialSession.draft);
  const [isThinking, setIsThinking] = useState(false);
  const [connectionMode, setConnectionMode] = useState(initialSession.connectionMode);
  const [conversationId, setConversationId] = useState(initialSession.conversationId);
  const [aarsModality, setAarsModality] = useState(initialSession.aarsModality ?? DEFAULT_AARS_MODALITY);
  const [experimentalHybridMode, setExperimentalHybridMode] = useState(false);
  const [experimentalSessionId, setExperimentalSessionId] = useState(() => {
    if (typeof window === "undefined") return createExperimentalSessionId();
    try {
      const saved = JSON.parse(window.localStorage.getItem(expStorageKey) || "null");
      if (typeof saved?.sessionId === "string" && saved.sessionId.startsWith("onda01t2-exp-")) {
        return saved.sessionId;
      }
    } catch { /* Ignora indisponibilidade ou corrupção de localStorage na sessão experimental. */ }
    return createExperimentalSessionId();
  });
  const [expMessages, setExpMessages] = useState(() => {
    if (typeof window === "undefined") return [buildExperimentalWelcomeMessage()];
    try {
      const saved = JSON.parse(window.localStorage.getItem(expStorageKey) || "null");
      if (Array.isArray(saved?.messages) && saved.messages.length > 0) {
        return saved.messages.slice(-MAX_MESSAGES);
      }
    } catch { /* Ignora indisponibilidade ou corrupção de localStorage ao restaurar histórico experimental. */ }
    return [buildExperimentalWelcomeMessage()];
  });
  const [tutorRequest, setTutorRequest] = useState(null);
  const draftRef = useRef(initialSession.draft);
  const thinkingRef = useRef(false);
  const activeExperimental = isExperimentalHybridEligible && experimentalHybridMode;
  const activeExperimentalRef = useRef(activeExperimental);
  activeExperimentalRef.current = activeExperimental;

  useEffect(() => {
    setMessages((currentMessages) => {
      if (!Array.isArray(currentMessages) || currentMessages.length === 0) {
        return [personalizedWelcome];
      }
      if (currentMessages[0]?.id === "atlas-ai-welcome" && currentMessages[0]?.text !== personalizedWelcome.text) {
        return [{ ...currentMessages[0], text: personalizedWelcome.text }, ...currentMessages.slice(1)];
      }
      return currentMessages;
    });
  }, [personalizedWelcome]);

  const commitMessages = useCallback((updater, forceExperimental = activeExperimentalRef.current) => {
    const targetSetter = forceExperimental ? setExpMessages : setMessages;
    targetSetter((currentMessages) => {
      const nextMessages = typeof updater === "function"
        ? updater(currentMessages)
        : updater;
      const limitedMessages = nextMessages.slice(-MAX_MESSAGES);
      return limitedMessages;
    });
  }, []);

  const setDraft = useCallback((value) => {
    const nextDraft = typeof value === "function" ? value(draftRef.current) : value;
    draftRef.current = nextDraft;
    setDraftState(nextDraft);
  }, []);

  const appendMessage = useCallback((message) => {
    const normalizedMessage = {
      id: message.id || createMessageId(message.sender || "message"),
      sender: message.sender === "user" ? "user" : "ai",
      mode: message.mode || (message.sender === "user" ? "user" : "live"),
      source: message.source || (message.sender === "user" ? null : "aeternum_gateway"),
      code: message.code || null,
      text: message.sender === "user"
        ? message.text || ""
        : sanitizeTutorDisplayText(message.text),
      action: message.action || null,
      payload: message.payload ?? null,
      contextLabel: message.contextLabel || null,
      createdAt: message.createdAt || new Date().toISOString()
    };
    commitMessages((currentMessages) => [...currentMessages, normalizedMessage]);
    return normalizedMessage;
  }, [commitMessages]);

  const openTutor = useCallback((request = {}) => {
    setTutorRequest({
      id: createMessageId("tutor-request"),
      prompt: String(request.prompt || "").trim(),
      context: request.context || {},
      contextLabel: request.contextLabel || "Plataforma Aeternum Atlas"
    });
  }, []);

  const consumeTutorRequest = useCallback((requestId) => {
    setTutorRequest((currentRequest) => (
      currentRequest?.id === requestId ? null : currentRequest
    ));
  }, []);

  const updateMessage = useCallback((messageId, patch, forceExperimental = activeExperimental) => {
    commitMessages((currentMessages) => currentMessages.map((message) => (
      message.id === messageId ? { ...message, ...patch } : message
    )), forceExperimental);
  }, [activeExperimental, commitMessages]);

  const toggleExperimentalHybridMode = useCallback((nextVal) => {
    if (!isExperimentalHybridEligible) {
      setExperimentalHybridMode(false);
      return;
    }
    setExperimentalHybridMode((prev) => (typeof nextVal === "boolean" ? nextVal : !prev));
  }, [isExperimentalHybridEligible]);

  const startNewExperimentalSession = useCallback(() => {
    if (!isExperimentalHybridEligible) return null;
    const nextId = createExperimentalSessionId();
    setExperimentalSessionId(nextId);
    setExpMessages([buildExperimentalWelcomeMessage()]);
    return nextId;
  }, [isExperimentalHybridEligible]);

  useEffect(() => {
    if (!user?.id || !isSupabaseConfigured()) return undefined;
    let cancelled = false;

    async function restoreRemoteConversation() {
      const client = getSupabaseClient();
      let remoteConversationId = conversationId;

      if (remoteConversationId) {
        const { data: convCheck } = await client
          .from("ai_conversations")
          .select("id")
          .eq("id", remoteConversationId)
          .eq("user_id", user.id)
          .maybeSingle();
        if (!convCheck) {
          remoteConversationId = null;
          setConversationId(null);
        }
      }

      if (!remoteConversationId) {
        const { data: conversations, error: conversationError } = await client
          .from("ai_conversations")
          .select("id")
          .eq("user_id", user.id)
          .order("updated_at", { ascending: false })
          .limit(1);
        if (conversationError || cancelled) return;
        remoteConversationId = conversations?.[0]?.id || null;
      }

      if (!remoteConversationId || cancelled) return;

      const { data: remoteMessages, error: messagesError } = await client
        .from("ai_messages")
        .select("id, role, content, created_at")
        .eq("conversation_id", remoteConversationId)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(MAX_MESSAGES - 1);

      if (messagesError || cancelled) return;
      setConversationId(remoteConversationId);
      if (remoteMessages?.length) {
        commitMessages([
          personalizedWelcome,
          ...remoteMessages.slice().reverse().map((message) => ({
            id: message.id,
            sender: message.role === "user" ? "user" : "ai",
            text: message.role === "user"
              ? message.content
              : sanitizeTutorDisplayText(message.content),
            createdAt: message.created_at,
            contextLabel: "Histórico sincronizado"
          }))
        ], false);
        setConnectionMode("online");
      }
    }

    void restoreRemoteConversation();
    return () => {
      cancelled = true;
    };
  }, [commitMessages, conversationId, personalizedWelcome, user?.id]);

  const sendMessage = useCallback(async ({
    text,
    context = {},
    contextLabel = "Plataforma Aeternum Atlas",
    signal = null
  } = {}) => {
    const normalizedText = String(text ?? draftRef.current).trim();
    if (!normalizedText || thinkingRef.current) return null;

    const createdAt = new Date().toISOString();
    const useExpRoute = activeExperimental;
    const expSessionForTurn = useExpRoute ? experimentalSessionId : null;
    const userMessage = {
      id: createMessageId("user"),
      sender: "user",
      mode: "user",
      text: normalizedText,
      contextLabel,
      createdAt
    };
    const aiMessageId = createMessageId("ai");
    const aiPlaceholder = {
      id: aiMessageId,
      sender: "ai",
      mode: "live",
      text: "",
      contextLabel,
      experimentalScope: useExpRoute ? "ONDA_01_T2_SYNTHETIC_NON_MEDICAL" : null,
      createdAt,
      isStreaming: true
    };

    commitMessages((currentMessages) => [...currentMessages, userMessage, aiPlaceholder], useExpRoute);
    setDraft("");
    thinkingRef.current = true;
    setIsThinking(true);

    try {
      // FE-SEC-01 (P0.22-AEB-ARCH-009-FED-S1-PREP):
      // Removida injeção legada de `knowledgeGraphPrompt` (e `institution_id` do cliente).
      // Informações fornecidas pelo cliente jamais são tratadas como evidência científica autorizada.
      const enrichedContext = buildSanitizedTutorContext(context, user);
      const selectedModality =
        context?.aars_modality !== undefined ? context.aars_modality : aarsModality;
      enrichedContext.aars_modality = selectedModality ?? null;

      const response = await atlasAITutorService.processMessageStream(
        normalizedText,
        enrichedContext,
        (chunkText) => updateMessage(aiMessageId, {
          text: sanitizeTutorDisplayText(chunkText),
          mode: "live",
          experimentalScope: useExpRoute ? "ONDA_01_T2_SYNTHETIC_NON_MEDICAL" : null,
          isStreaming: true
        }, useExpRoute),
        useExpRoute ? null : conversationId,
        {
          signal,
          aars_modality: selectedModality,
          experimentalMode: useExpRoute,
          session_id: expSessionForTurn
        }
      );

      if (response.mode === "standby" || response.code === "AI_TUTOR_SERVER_STANDBY") {
        updateMessage(aiMessageId, {
          text: response.message || "Atlas AI Tutor está temporariamente em standby no servidor.",
          mode: "standby",
          code: "AI_TUTOR_SERVER_STANDBY",
          knowledgeState: "SERVER_STANDBY",
          source: null,
          isStreaming: false
        }, useExpRoute);
        setConnectionMode("standby");
      } else if (response.mode === "revoked" || response.code === "REVOKED_DURING_DELIVERY") {
        updateMessage(aiMessageId, {
          text: response.message || "A autorização científica desta resposta foi revogada antes da entrega.",
          mode: "revoked",
          code: "REVOKED_DURING_DELIVERY",
          knowledgeState: "REVOKED_DURING_DELIVERY",
          recommendedReading: response.recommendedReading || [],
          source: null,
          isStreaming: false
        }, useExpRoute);
        setConnectionMode("revoked");
      } else if (response.mode === "error") {
        if (!useExpRoute && (response.code === "FORBIDDEN" || response.code === "SESSION_ALREADY_ACTIVE" || response.code === "SESSION_DISPLACED")) {
          setConversationId(null);
        }
        updateMessage(aiMessageId, {
          text: response.message || "Acesso acadêmico indisponível no momento.",
          mode: "error",
          code: response.code || "SERVICE_UNAVAILABLE",
          source: null,
          action: null,
          payload: null,
          isStreaming: false
        }, useExpRoute);
        setConnectionMode("error");
      } else {
        updateMessage(aiMessageId, {
          text: sanitizeTutorDisplayText(response.text),
          mode: response.mode || "live",
          code: null,
          source: response.source || "aeternum_gateway",
          experimentalScope: response.experimentalScope || (useExpRoute ? "ONDA_01_T2_SYNTHETIC_NON_MEDICAL" : null),
          knowledgeState: response.knowledgeState || null,
          route: response.route || null,
          aarsVersion: response.aarsVersion || null,
          aarsModality: response.aarsModality || selectedModality,
          recognizedIntent: response.recognizedIntent || null,
          recognizedEntities: Array.isArray(response.recognizedEntities) ? response.recognizedEntities : [],
          abstentionCategory: response.abstentionCategory || null,
          abstained: Boolean(response.abstained),
          abstentionReason: response.abstentionReason || null,
          sources: Array.isArray(response.sources) ? response.sources : [],
          sourceIds: Array.isArray(response.sourceIds) ? response.sourceIds : [],
          citations: Array.isArray(response.citations) ? response.citations : [],
          recommendedReading: response.recommendedReading ?? null,
          scientificState: response.scientificState ?? null,
          medicalReviewStatus: response.medicalReviewStatus ?? null,
          governanceVersion: response.governanceVersion ?? null,
          mnemonics: Array.isArray(response.mnemonics) ? response.mnemonics : [],
          action: response.action || null,
          payload: response.payload ?? null,
          isStreaming: false
        }, useExpRoute);
        setConnectionMode(response.mode || "live");
        if (!useExpRoute && response.conversationId) setConversationId(response.conversationId);

        // Persistência soberana de memória conversacional produtiva (somente Tier 2 / corpus produtivo)
        if (!useExpRoute && user?.id && isSupabaseConfigured()) {
          void (async () => {
            try {
              const client = getSupabaseClient();
              let currentConvId = conversationId || response.conversationId;
              if (!currentConvId) {
                const { data: convData, error: convError } = await client
                  .from("ai_conversations")
                  .insert({
                    user_id: user.id,
                    institution_id: user.institution_id || null,
                    title: enrichedContext.sectionTitle || normalizedText.slice(0, 60),
                    context: enrichedContext
                  })
                  .select("id")
                  .maybeSingle();
                if (convError) {
                  console.error("[Atlas AI Session] Erro ao criar conversa no Supabase:", convError);
                  return;
                }
                if (convData?.id) {
                  currentConvId = convData.id;
                  setConversationId(currentConvId);
                }
              }

              if (currentConvId) {
                const { error: msgError } = await client.from("ai_messages").insert([
                  {
                    conversation_id: currentConvId,
                    user_id: user.id,
                    role: "user",
                    content: normalizedText,
                    metadata: { context: enrichedContext, channel: "text", clientMessageId: userMessage.id }
                  },
                  {
                    conversation_id: currentConvId,
                    user_id: user.id,
                    role: "assistant",
                    content: sanitizeTutorDisplayText(response.text),
                    metadata: {
                      source: response.source || "aeternum_gateway",
                      action: response.action || null,
                      payload: response.payload ?? null,
                      citations: response.citations || [],
                      clientMessageId: aiMessageId
                    }
                  }
                ]);
                if (msgError) {
                  console.error("[Atlas AI Session] Erro ao gravar mensagens no Supabase:", JSON.stringify(msgError));
                }
              }
            } catch (err) {
              console.warn("[Atlas AI Session] Falha ao persistir turno de conversa:", err);
            }
          })();
        }
      }
      return response;
    } catch (error) {
      console.error("[Atlas AI Session] Falha inesperada:", error);
      const errorMessage = "O Atlas não conseguiu acessar o modelo agora. Tente novamente.";
      const errorResponse = {
        mode: "error",
        code: "SERVICE_UNAVAILABLE",
        message: errorMessage,
        source: null
      };
      updateMessage(aiMessageId, {
        text: errorMessage,
        mode: "error",
        code: "SERVICE_UNAVAILABLE",
        source: null,
        isStreaming: false
      }, useExpRoute);
      setConnectionMode("error");
      return errorResponse;
    } finally {
      thinkingRef.current = false;
      setIsThinking(false);
    }
  }, [aarsModality, activeExperimental, commitMessages, conversationId, experimentalSessionId, setDraft, updateMessage, user]);

  useEffect(() => {
    if (typeof window === "undefined" || !isExperimentalHybridEligible) return;
    const persistentExp = expMessages
      .filter((message) => !message.isStreaming && message.text?.trim() && message.mode !== "error")
      .slice(-MAX_MESSAGES);
    try {
      window.localStorage.setItem(expStorageKey, JSON.stringify({
        sessionId: experimentalSessionId,
        messages: persistentExp
      }));
    } catch { /* Ignora falhas de persistência em localStorage (ex.: quota ou modo privado). */ }
  }, [expMessages, expStorageKey, experimentalSessionId, isExperimentalHybridEligible]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const persistentMessages = messages
      .filter((message) => !message.isStreaming && message.text?.trim() && message.mode !== "error")
      .slice(-MAX_MESSAGES);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify({
        version: STORAGE_VERSION,
        messages: persistentMessages,
        draft,
        connectionMode,
        conversationId,
        aarsModality
      }));
    } catch {
      // O histórico permanece em memória quando o storage do navegador está indisponível.
    }
  }, [aarsModality, connectionMode, conversationId, draft, messages, storageKey]);

  const visibleMessages = activeExperimental ? expMessages : messages;

  const value = useMemo(() => ({
    user,
    messages: visibleMessages,
    draft,
    setDraft,
    isThinking,
    connectionMode,
    conversationId: activeExperimental ? experimentalSessionId : conversationId,
    aarsModality,
    setAarsModality,
    isExperimentalHybridEligible,
    experimentalHybridMode: activeExperimental,
    experimentalSessionId,
    toggleExperimentalHybridMode,
    startNewExperimentalSession,
    sendMessage,
    appendMessage,
    tutorRequest,
    openTutor,
    consumeTutorRequest
  }), [
    aarsModality,
    activeExperimental,
    appendMessage,
    consumeTutorRequest,
    connectionMode,
    conversationId,
    draft,
    experimentalSessionId,
    isExperimentalHybridEligible,
    isThinking,
    openTutor,
    sendMessage,
    setDraft,
    startNewExperimentalSession,
    toggleExperimentalHybridMode,
    tutorRequest,
    user,
    visibleMessages
  ]);

  return (
    <AtlasAITutorSessionContext.Provider value={value}>
      {children}
    </AtlasAITutorSessionContext.Provider>
  );
}

export function useAtlasAITutorSession() {
  const context = useContext(AtlasAITutorSessionContext);
  if (!context) {
    throw new Error("useAtlasAITutorSession precisa estar dentro de AtlasAITutorSessionProvider.");
  }
  return context;
}
