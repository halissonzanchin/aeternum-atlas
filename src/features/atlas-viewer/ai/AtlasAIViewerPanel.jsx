import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import LineIcon from '../../../components/icons/LineIcon';
import { A26IconButton, A26Surface, AeternumSiriScreenOverlay } from '../../../components/aeternum-26';
import { useLanguage } from '../../../context/LanguageContext';
import { useAtlasAITutorSession } from '../../../context/AtlasAITutorSessionContext';
import { useViewer } from '../../viewer/ViewerContext';
import AtlasAIConversation from './AtlasAIConversation';
import AtlasAIOrb from './AtlasAIOrb';
import NotebookLMToolModal from './NotebookLMToolModal';
import { actionDictionary, executeTutorAction } from './atlasAITutorActions';
import { getTutorI18nText, resolveAtlasIdentity } from './atlasTutorI18n';
import useDraggableTutorOrb, {
  getTutorPanelMorphStyle,
  getTutorPanelStyle
} from './useDraggableTutorOrb';
import '../../dashboard/components/AtlasAITutor.css';
import './AtlasAIViewerPanel.css';

const VIEWER_TUTOR_ORB_SIZE = 64;
const VIEWER_TOOLBAR_INSET = 24;
const VIEWER_BOTTOM_CONTROLS_INSET = 104;

export default function AtlasAIViewerPanel({ isSketchfabMode }) {
  const { t, language } = useLanguage();
  const activeIdentity = resolveAtlasIdentity(language);
  const [isOpen, setIsOpen] = useState(false);
  const [isSiriActive, setIsSiriActive] = useState(false);
  const [panelMode, setPanelMode] = useState("compact");
  const [toolModalType, setToolModalType] = useState(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const [isCharging, setIsCharging] = useState(false);
  const holdTimerRef = useRef(null);
  const didTriggerHoldRef = useRef(false);
  const triggerRef = useRef(null);
  const dockPointerOriginRef = useRef(null);
  const [dockSlot, setDockSlot] = useState(null);
  const [hasUserDragged, setHasUserDragged] = useState(false);
  const [dockAnchorPosition, setDockAnchorPosition] = useState(null);
  
  // Study path state
  const [activeStudyPath, setActiveStudyPath] = useState(null);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);

  const viewerContext = useViewer();
  const model = viewerContext?.model;
  const activeStructure = viewerContext?.activeStructure;
  const markers = viewerContext?.markers || [];
  const markerOpen = viewerContext?.markerOpen || false;
  const routeContext = viewerContext?.routeContext || null;
  const currentStructure = activeStructure?.name
    || model?.title
    || 'Modelo anatômico 3D';
  const {
    user,
    messages,
    draft,
    setDraft,
    isThinking,
    sendMessage,
    appendMessage,
    tutorRequest,
    consumeTutorRequest
  } = useAtlasAITutorSession();
  const {
    position,
    viewport,
    isDragging,
    setOrbPosition,
    consumeDragClick,
    dragHandlers
  } = useDraggableTutorOrb({
    storageKey: 'aeternum_atlas_viewer_tutor_orb_position_v3',
    orbSize: VIEWER_TUTOR_ORB_SIZE,
    rightInset: VIEWER_TOOLBAR_INSET,
    bottomInset: VIEWER_BOTTOM_CONTROLS_INSET
  });

  useEffect(() => {
    if (typeof document === "undefined") return undefined;

    const findDockSlot = () => {
      const nextSlot = document.getElementById("atlas-viewer-tutor-dock-slot");
      setDockSlot((prev) => (prev === nextSlot ? prev : nextSlot));
    };

    findDockSlot();
    const observer = new MutationObserver(findDockSlot);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  const isDocked = Boolean(dockSlot && !hasUserDragged);

  const syncDockAnchor = useCallback(() => {
    if (!isDocked || !triggerRef.current) return null;
    const rect = triggerRef.current.getBoundingClientRect();
    const nextAnchor = { x: rect.left, y: rect.top };
    setDockAnchorPosition((prev) => (
      prev && Math.abs(prev.x - nextAnchor.x) < 1 && Math.abs(prev.y - nextAnchor.y) < 1
        ? prev
        : nextAnchor
    ));
    return nextAnchor;
  }, [isDocked]);

  useEffect(() => {
    if (!isDocked) return undefined;
    syncDockAnchor();
    const handleViewportChange = () => syncDockAnchor();
    window.addEventListener("resize", handleViewportChange);
    window.addEventListener("scroll", handleViewportChange, true);
    return () => {
      window.removeEventListener("resize", handleViewportChange);
      window.removeEventListener("scroll", handleViewportChange, true);
    };
  }, [isDocked, isOpen, syncDockAnchor]);

  useEffect(() => {
    const handleOpenTutorEvent = (e) => {
      setIsOpen(true);
      setPanelMode("expanded");
      if (e.detail?.prompt) {
        sendMessage({
          text: e.detail.prompt,
          context: {
            source: "viewer-3d",
            ...(e.detail.context || {})
          },
          contextLabel: e.detail.contextLabel || currentStructure
        });
      }
    };
    window.addEventListener("aeternum:open-tutor", handleOpenTutorEvent);
    return () => window.removeEventListener("aeternum:open-tutor", handleOpenTutorEvent);
  }, [currentStructure, sendMessage]);

  useEffect(() => {
    if (!tutorRequest) return;
    setIsOpen(true);
    setPanelMode("expanded");
    if (tutorRequest.prompt) {
      void sendMessage({
        text: tutorRequest.prompt,
        context: {
          source: "viewer-3d",
          ...(tutorRequest.context || {})
        },
        contextLabel: tutorRequest.contextLabel
      });
    }
    consumeTutorRequest(tutorRequest.id);
  }, [consumeTutorRequest, sendMessage, tutorRequest]);

  const handleSendMessage = async (textOverride = null) => {
    // Auto expand for long responses or tools
    if (panelMode === "compact" && (textOverride || draft).length > 20) {
      setPanelMode("expanded");
    }

    const queryText = String(textOverride ?? draft).trim();
    const queryNorm = queryText.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const modelNorm = (currentStructure || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const isDifferentRegion = /\b(femur|tibia|fibula|patela|joelho|coxa|coracao|pulmao|escapula|umero)\b/i.test(queryNorm) &&
      !modelNorm.includes(queryNorm.match(/\b(femur|tibia|fibula|patela|joelho|coxa|coracao|pulmao|escapula|umero)\b/i)?.[0] || "");
    const effectiveContextLabel = isDifferentRegion
      ? "Consulta Anatômica"
      : currentStructure;

    const response = await sendMessage({
      text: textOverride ?? draft,
      context: viewerContext,
      contextLabel: effectiveContextLabel,
      role: user?.role || 'student'
    });

    if (response?.action) {
      const actionConfig = actionDictionary[response.action];
      if (actionConfig?.autoExecute) {
        executeTutorAction(response.action, response.payload, viewerContext);
      }
    }
  };

  const handleActionClick = async (actionId, payload) => {
    // Intercept NotebookLM Tool Modals
    if (actionId === 'GENERATE_STUDY_REPORT') {
      setToolModalType('report');
      return;
    }
    if (actionId === 'GENERATE_CUSTOM_QUIZ') {
      setToolModalType('quiz');
      return;
    }
    if (actionId === 'GENERATE_MIND_MAP') {
      setToolModalType('mindmap');
      return;
    }

    // Intercept Study Path Logic
    if (actionId === 'START_STUDY_PATH' || actionId === 'SHOW_STUDY_PATH') {
      setPanelMode("expanded");
      const { generateStudyPaths } = await import('./atlasAIStudyPaths');
      const paths = generateStudyPaths(viewerContext.markers);
      
      if (!paths.length) {
         appendMessage({
           sender: 'ai',
           text: "Não há trilhas configuradas ou marcadores suficientes neste modelo.",
           contextLabel: currentStructure
         });
         return;
      }
      
      if (actionId === 'SHOW_STUDY_PATH') {
         const pathText = paths.map((p, i) => `**${i+1}. ${p.title}**\n${p.description}`).join('\n\n');
         appendMessage({
           sender: 'ai', 
           text: `Encontrei as seguintes trilhas:\n\n${pathText}`,
           action: 'START_STUDY_PATH',
           payload: paths[0].id,
           contextLabel: currentStructure
         });
         return;
      }

      const chosenPath = paths.find(p => p.id === payload) || paths[0];
      setActiveStudyPath(chosenPath);
      setCurrentStepIndex(0);
      
      const firstStep = chosenPath.steps[0];
      
      appendMessage({
        sender: 'ai', 
        text: `Iniciando a trilha **${chosenPath.title}**.\n\nPasso 1: **${firstStep.title || firstStep.name}**\n${firstStep.description || ''}`,
        action: 'NEXT_STUDY_STEP',
        contextLabel: currentStructure
      });
      
      executeTutorAction('FOCUS_MARKER', firstStep.id || `marker-${firstStep.title}`, viewerContext);
      return;
    }

    if (actionId === 'NEXT_STUDY_STEP') {
       if (!activeStudyPath) return;
       
       const nextIndex = currentStepIndex + 1;
       if (nextIndex >= activeStudyPath.steps.length) {
          setShowConfetti(true);
          setTimeout(() => setShowConfetti(false), 3500);
          
          appendMessage({
            sender: 'ai', 
            text: `Parabéns! Você completou a trilha **${activeStudyPath.title}**.`,
            action: 'START_PRACTICAL_QUIZ',
            contextLabel: currentStructure
          });
          setActiveStudyPath(null);
          setCurrentStepIndex(0);
          return;
       }
       
       setCurrentStepIndex(nextIndex);
       const step = activeStudyPath.steps[nextIndex];
       
       appendMessage({
         sender: 'ai', 
         text: `Passo ${nextIndex + 1}: **${step.title || step.name}**\n${step.description || ''}`,
         action: 'NEXT_STUDY_STEP',
         contextLabel: currentStructure
       });
       
       executeTutorAction('FOCUS_MARKER', step.id || `marker-${step.title}`, viewerContext);
       return;
    }

    const success = executeTutorAction(actionId, payload, viewerContext);
    
    if (!success) {
      const errorMsg = { 
        sender: 'ai', 
        text: "Essa ação ainda não está disponível neste visualizador.",
        contextLabel: currentStructure
      };
      appendMessage(errorMsg);
    }
  };

  const quickQuestions = [
    "Explique este modelo",
    "Como devo estudar?",
    "Como usar o viewer?"
  ];

  // Determine Orb State
  const orbState = isThinking ? 'thinking' : (isSiriActive || isCharging) ? 'listening' : isOpen ? 'focus' : 'idle';

  const handlePointerDown = (e) => {
    if (isDocked && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const origin = { x: rect.left, y: rect.top };
      setOrbPosition(origin);
      setDockAnchorPosition(origin);
      dockPointerOriginRef.current = { x: e.clientX, y: e.clientY };
    } else {
      dockPointerOriginRef.current = null;
    }
    dragHandlers.onPointerDown?.(e);
    didTriggerHoldRef.current = false;
    setIsCharging(true);

    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
    }

    holdTimerRef.current = setTimeout(() => {
      didTriggerHoldRef.current = true;
      setIsCharging(false);
      setIsSiriActive((prev) => {
        const next = !prev;
        if (next) {
          setIsOpen(false);
        }
        return next;
      });
      if (typeof navigator !== "undefined" && navigator.vibrate) {
        navigator.vibrate([30, 40, 70]);
      }
    }, 550);
  };

  const handlePointerUpOrLeave = (e) => {
    if (e?.type === "pointerup") {
      dockPointerOriginRef.current = null;
      dragHandlers.onPointerUp?.(e);
    }
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setIsCharging(false);
  };

  const handlePointerMove = (e) => {
    if (isDocked && dockPointerOriginRef.current) {
      const distance = Math.hypot(
        e.clientX - dockPointerOriginRef.current.x,
        e.clientY - dockPointerOriginRef.current.y
      );
      if (distance > 5) {
        dockPointerOriginRef.current = null;
        setHasUserDragged(true);
      }
    }
    dragHandlers.onPointerMove?.(e);
    if (isDragging && holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
      setIsCharging(false);
    }
  };

  const handleOrbClick = (e) => {
    e?.stopPropagation?.();
    if (consumeDragClick()) return;
    if (didTriggerHoldRef.current) {
      didTriggerHoldRef.current = false;
      return;
    }

    if (isSiriActive) {
      setIsSiriActive(false);
      return;
    }

    if (isDocked) {
      syncDockAnchor();
    }
    setIsOpen((open) => !open);
  };

  const handleClose = useCallback((triggerSource = "pointer") => {
    setIsOpen(false);
    setIsSiriActive(false);
    setIsCharging(false);
    if (triggerSource === "keyboard") {
      window.requestAnimationFrame(() => triggerRef.current?.focus({ preventScroll: true }));
    } else {
      triggerRef.current?.blur?.();
    }
  }, []);

  useEffect(() => {
    if (!isOpen && !isSiriActive) return undefined;
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      handleClose("keyboard");
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleClose, isOpen, isSiriActive]);

  if (typeof document === 'undefined') return null;

  const effectivePosition = isDocked && dockAnchorPosition ? dockAnchorPosition : position;
  const panelStyle = getTutorPanelStyle(effectivePosition, viewport, {
    orbSize: VIEWER_TUTOR_ORB_SIZE,
    width: 460,
    maxHeight: 760,
    panelMode
  });
  const panelMorphStyle = getTutorPanelMorphStyle(panelStyle, effectivePosition, {
    orbSize: VIEWER_TUTOR_ORB_SIZE
  });

  const orbControl = (
    <button
      ref={triggerRef}
      type="button"
      className={`atlas-viewer-ai-orb-control aog-morph-source${isDocked ? " is-docked" : ""}${isOpen ? " is-open" : ""}${isDragging ? " is-dragging" : ""}${isSiriActive ? " is-siri-active" : ""}`}
      style={isDocked ? undefined : {
        top: position.y,
        left: position.x
      }}
      aria-label={`${getTutorI18nText(language, "viewerAriaLabel")} (${activeIdentity.name})`}
      aria-expanded={isOpen}
      aria-controls="atlas-viewer-ai-panel"
      title={`${getTutorI18nText(language, "systemTitle")} • ${activeIdentity.name}`}
      onClick={handleOrbClick}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUpOrLeave}
      onPointerLeave={handlePointerUpOrLeave}
      onPointerCancel={handlePointerUpOrLeave}
    >
      {isCharging && <div className="a26-tutor-charging-aura" aria-hidden="true" />}
      <div className={isSiriActive ? "a26-orb--vibrating" : ""}>
        <AtlasAIOrb
          state={orbState}
          size="md"
        />
      </div>
    </button>
  );

  return (
    <>
      {createPortal(
        <>
          <AeternumSiriScreenOverlay
            active={isSiriActive}
            state={orbState}
            context={{
              source: "viewer-3d",
              model,
              activeStructure,
              markers,
              markerOpen,
              routeContext
            }}
            onDeactivate={() => setIsSiriActive(false)}
          />

          {showConfetti && (
            <div className="celebration-container">
              {[...Array(50)].map((_, i) => (
                <div
                  key={i}
                  className={`aeternum-confetti ${Math.random() > 0.5 ? 'gold' : ''} ${Math.random() > 0.7 ? 'blue' : ''} ${Math.random() > 0.5 ? 'circle' : ''}`}
                  style={{
                    left: `${Math.random() * 100}vw`,
                    animationDelay: `${Math.random() * 0.5}s`,
                    transform: `scale(${Math.random() * 0.5 + 0.5})`
                  }}
                />
              ))}
            </div>
          )}

          {isOpen && !isSiriActive ? <div className="aog-focus-dimmer aog-focus-dimmer--viewer" aria-hidden="true" onClick={handleClose} /> : null}

          {isOpen && !isSiriActive && (
            <A26Surface
              as="section"
              id="atlas-viewer-ai-panel"
              className={`upe-ai-panel upe-ai-panel--positioned atlas-viewer-ai-panel aog-morph-panel ${panelMode === "expanded" ? "is-expanded" : ""}`}
              material="substantial"
              tone="teal"
              role="dialog"
              aria-modal="false"
              aria-labelledby="atlas-viewer-ai-title"
              style={panelMorphStyle}
            >
              <header className="upe-ai-panel__header">
                <AtlasAIOrb state={orbState} size="sm" />
                <div>
                  <span className="upe-ai-panel__eyebrow">{t("tutor.contextualAssistance", { defaultValue: getTutorI18nText(language, "contextualAssistance") })}</span>
                  <h2 id="atlas-viewer-ai-title">{getTutorI18nText(language, "systemTitle")} • {activeIdentity.name}</h2>
                  <p>{isThinking ? t("tutor.analyzingQuestion", { defaultValue: getTutorI18nText(language, "analyzingQuestion") }) : t("tutor.synchronizedConversation", { defaultValue: getTutorI18nText(language, "synchronizedConversation") })}</p>
                </div>
                <div className="flex items-center gap-1">
                  <A26IconButton
                    className="upe-ai-panel__close text-textMuted hover:text-amber-300 transition-colors"
                    label={panelMode === "expanded" ? t("tutor.compactMode", { defaultValue: getTutorI18nText(language, "compactMode") }) : t("tutor.expandedMode", { defaultValue: getTutorI18nText(language, "expandedMode") })}
                    icon={panelMode === "expanded" ? "minimize" : "maximize"}
                    onClick={() => setPanelMode((prev) => (prev === "expanded" ? "compact" : "expanded"))}
                  />
                  <A26IconButton
                    className="upe-ai-panel__close"
                    label={t("tutor.close", { defaultValue: getTutorI18nText(language, "closeLabel") })}
                    icon="close"
                    onClick={handleClose}
                  />
                </div>
              </header>

              <AtlasAIConversation
                contextLabel={getTutorI18nText(language, "viewerModelStudy")}
                contextTitle={currentStructure}
                contextPrompt={isSketchfabMode
                  ? getTutorI18nText(language, "viewerPromptSketchfab")
                  : getTutorI18nText(language, "viewerPromptNative")}
                messages={messages}
                isThinking={isThinking}
                draft={draft}
                setDraft={setDraft}
                onSend={handleSendMessage}
                quickQuestions={quickQuestions}
                onAction={handleActionClick}
                resolveActionLabel={(actionId) => {
                  const action = actionDictionary[actionId];
                  return action && !action.autoExecute ? action.label : null;
                }}
                placeholder={getTutorI18nText(language, "viewerPlaceholder")}
              />
            </A26Surface>
          )}

          {toolModalType && (
            <NotebookLMToolModal
              toolType={toolModalType}
              currentStructure={currentStructure}
              onClose={() => setToolModalType(null)}
              onGenerate={(prompt) => {
                setToolModalType(null);
                setPanelMode("expanded");
                handleSendMessage(prompt);
              }}
            />
          )}

          {isDragging ? (
            <div
              className="upe-ai-orb-drag-surface atlas-viewer-ai-orb-drag-surface"
              aria-hidden="true"
            />
          ) : null}

          {!isDocked ? orbControl : null}
        </>,
        document.body
      )}
      {isDocked ? createPortal(orbControl, dockSlot) : null}
    </>
  );
}
