import { useEffect, useState, useMemo } from "react";
import ViewerContext from "./ViewerContext";
import { useViewerModel } from "./hooks/useViewerModel";
import { useViewerAnnotations } from "./hooks/useViewerAnnotations";
import { useViewerProgress } from "./hooks/useViewerProgress";
import { useViewerQuiz } from "./hooks/useViewerQuiz";

import ViewerSketchfab from "./ViewerSketchfab";
import AtlasAIViewerPanel from "../atlas-viewer/ai/AtlasAIViewerPanel";
import ViewerAnnotations from "./ViewerAnnotations";
import ViewerQuiz from "./ViewerQuiz";

import LineIcon from "../../components/icons/LineIcon";
import LanguageSelector from "../../components/LanguageSelector";
import Card from "../../components/Card/Card";
import { useLanguage } from "../../context/LanguageContext";
import { trackEvent } from "../../services/analytics/analyticsService";
import { shouldUseSketchfabEngine } from "../../services/viewerEngineService";
import { hasTheoreticalQuizForModel } from "../../services/theoreticalQuizService";

function TopViewerBar({ model, structure, navigate }) {
  const { t } = useLanguage();
  const breadcrumb = structure?.breadcrumb?.length ? structure.breadcrumb : [model.system, model.region || model.category, structure?.name].filter(Boolean);

  return (
    <header className="viewer-topbar aog-toolbar">
      <div className="flex min-w-0 items-center gap-2">
        <button className="viewer-soft-button aog-control" onClick={() => navigate("/dashboard")} aria-label={t("viewer.home")}>
          <LineIcon name="home" className="h-4 w-4" />
          <span className="hidden sm:inline">{t("viewer.home")}</span>
        </button>
        <button className="viewer-soft-button aog-control" onClick={() => navigate("/models")} aria-label={t("viewer.library")}>
          <LineIcon name="library" className="h-4 w-4" />
          <span className="hidden sm:inline">{t("viewer.library")}</span>
        </button>
        <span className="md:hidden"><LanguageSelector compact /></span>
      </div>

      <div className="min-w-0 flex-1 px-1 sm:px-2">
        <div className="hidden sm:flex min-w-0 items-center gap-2 overflow-hidden text-xs uppercase tracking-[0.24em] text-textMuted">
          {breadcrumb.map((item, index) => (
            <span key={`${item}-${index}`} className="flex min-w-0 items-center gap-2">
              <span className={index === breadcrumb.length - 1 ? "truncate text-clinicalWhite" : "truncate"}>{item}</span>
              {index < breadcrumb.length - 1 ? <span className="text-agedGold/70">/</span> : null}
            </span>
          ))}
        </div>
        <div className="mt-0 sm:mt-1 truncate font-serif text-sm md:text-lg uppercase tracking-widest md:tracking-[0.18em] text-clinicalWhite atlas-text-safe">
          {structure?.name || model.title}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="hidden md:block"><LanguageSelector compact /></div>
      </div>
    </header>
  );
}

function ViewerContent({ id, user, navigate, notify, onLogout }) {
  const { t } = useLanguage();

  const modelState = useViewerModel(id, user);
  const annotationsState = useViewerAnnotations(modelState.model);
  
  const [toast, setToast] = useState("");
  const [notesOpen, setNotesOpen] = useState(false);
  const [activeMarkerId, setActiveMarkerId] = useState(null);

  const progressState = useViewerProgress(modelState.model, user, setToast);
  const quizState = useViewerQuiz(modelState.model, user, annotationsState, setToast, []);

  // COR-04: Expor marcadores reais carregados do Sketchfab e marcador ativo no ViewerContext / Atlas AI Tutor
  const viewerMarkers = useMemo(() => {
    const raw = annotationsState.sketchfabAnnotations || [];
    const activeIdx = annotationsState.activeAnnotationIndex;
    return raw.map((ann, idx) => ({
      index: idx,
      annotationIndex: idx,
      id: ann?.id || ann?.uid || ann?.annotation_uid || `annotation-${idx}`,
      name: ann?.name || ann?.title || `Marcador ${idx + 1}`,
      title: ann?.title || ann?.name || `Marcador ${idx + 1}`,
      description: ann?.description || ann?.content?.raw || "",
      isActive: Number.isInteger(activeIdx) && activeIdx === idx
    }));
  }, [annotationsState.sketchfabAnnotations, annotationsState.activeAnnotationIndex]);

  const activeMarker = useMemo(() => {
    const activeIdx = annotationsState.activeAnnotationIndex;
    if (!Number.isInteger(activeIdx) || activeIdx < 0) return null;
    return viewerMarkers[activeIdx] || null;
  }, [viewerMarkers, annotationsState.activeAnnotationIndex]);

  useEffect(() => {
    const handleSelectMarkerEvent = (event) => {
      const detail = event?.detail || {};
      const currentModel = modelState.model;
      if (!currentModel) return;
      if (
        detail.modelId &&
        detail.modelId !== currentModel.id &&
        !(Array.isArray(currentModel.legacyIds) && currentModel.legacyIds.includes(detail.modelId))
      ) {
        return;
      }
      const targetIndex = detail.annotationIndex ?? detail.markerIndex;
      if (!Number.isInteger(targetIndex) || targetIndex < 0) return;
      setActiveMarkerId(detail.markerId || null);
      annotationsState.setActiveAnnotationIndex(targetIndex);
      annotationsState.setAnnotationNavigationRequest({
        index: targetIndex,
        source: "spatial_ai_guidance",
        requestId: `${currentModel.id || "model"}-ai-${targetIndex}-${Date.now()}`
      });
    };
    window.addEventListener("aeternum:select-marker", handleSelectMarkerEvent);
    return () => window.removeEventListener("aeternum:select-marker", handleSelectMarkerEvent);
  }, [modelState.model, annotationsState]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(""), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (typeof window !== "undefined" && modelState.model?.id) {
      const params = new URLSearchParams(window.location.search);
      if (params.get("mode") === "theoretical-quiz" || params.get("quiz") === "theoretical") {
        quizState.setTheoreticalQuizOpen(true);
      }
    }
  }, [modelState.model?.id]);

  function handleSelectStructure(structure) {
    if (!structure) return;
    modelState.setActiveStructure(structure);
    modelState.setActivePart(null);
    setToast(t("viewer.selectedStructure", { structure: structure.name }));
  }

  function handleSelectPart(part) {
    if (!part) return;
    modelState.setActivePart(part);
    modelState.setActiveStructure(prev => ({
      ...prev,
      name: part.name,
      latinName: part.latinName,
      description: part.description || prev.description,
      breadcrumb: [...(prev.breadcrumb || []), part.name]
    }));
    setToast(t("viewer.highlightedPart", { part: part.name }));
  }

  function handleViewerAction(action) {
    if (!modelState.model?.id) return;
    const model = modelState.model;
    const externalUrl = model.externalUrl || model.sketchfabModelUrl || model.shortUrl;
    
    const actions = {
      "Visualizador 3D Aeternum": () => {
        if (externalUrl) {
          trackEvent({ userId: user?.id, institutionId: user?.institutionId, modelId: model.id, eventType: "open_external_sketchfab" });
          window.open(externalUrl, "_blank", "noopener,noreferrer");
        }
        else setToast(t("viewer.externalLinkMissing"));
      },
      "Favoritar": progressState.handleFavorite,
      "Marcar como estudado": progressState.handleToggleStudied,
      "Copiar link do modelo": async () => {
        const link = `${window.location.origin}/viewer/${model.slug || model.id}`;
        await navigator.clipboard?.writeText(link);
        trackEvent({ userId: user?.id, institutionId: user?.institutionId, modelId: model.id, eventType: "copy_model_link" });
        setToast(t("viewer.linkCopied"));
      },
      "Registrar acesso": progressState.handleRegisterAccess,
      "Anotações": () => setNotesOpen(true),
      "Simulado Anatômico": quizState.handleOpenAnatomicalQuiz,
      "Simulado Prático": () => {
        quizState.handleOpenAnatomicalQuiz();
      },
      "Simulado Teórico": () => {
        quizState.setTheoreticalQuizOpen(true);
        trackEvent({
          userId: user?.id,
          institutionId: user?.institutionId,
          role: user?.role,
          modelId: model.id,
          eventType: hasTheoreticalQuizForModel(model) ? "start_theoretical_quiz" : "theoretical_quiz_unavailable"
        });
      },
      "Voltar para biblioteca": () => navigate("/models"),
      "Reportar problema": () => setToast(t("viewer.reportUnavailable"))
    };
    (actions[action] || (() => setToast(t("viewer.functionPrepared", { action }))))();
  }

  if (modelState.loading) {
    return (
      <main className="grid min-h-screen place-items-center p-5">
        <Card className="max-w-lg text-center atlas-text-safe">
          <p className="eyebrow atlas-nowrap-label">{t("common.loading")}</p>
          <h1 className="atlas-empty-state-title mt-2">{t("models.catalogLoading")}</h1>
        </Card>
      </main>
    );
  }

  if (!modelState.model || !modelState.activeStructure) {
    return (
      <main className="grid min-h-screen place-items-center p-5">
        <Card className="max-w-lg text-center atlas-text-safe">
          <h1 className="atlas-empty-state-title">{t("models.modelNotFound")}</h1>
          <p className="mt-4 text-textMuted atlas-empty-state-description">{t("models.emptyCatalog")}</p>
        </Card>
      </main>
    );
  }

  const contextValue = {
    ...modelState,
    annotations: annotationsState,
    progress: progressState,
    quiz: quizState,
    markers: viewerMarkers,
    activeMarker,
    activeMarkerId,
    user,
    navigate,
    notify,
    onLogout,
    toast,
    setToast,
    notesOpen,
    setNotesOpen,
    handleSelectStructure,
    handleSelectPart,
    handleViewerAction
  };

  const isSketchfabMode = shouldUseSketchfabEngine(modelState.model);

  return (
    <ViewerContext.Provider value={contextValue}>
      <div className="viewer-shell atlas-crystal-viewer a26-surface-dark" data-surface="dark">
        <TopViewerBar
          model={modelState.model}
          structure={modelState.activeStructure}
          navigate={navigate}
        />

        <main className="viewer-stage viewer-layout">
          <>
            {isSketchfabMode ? (
              <ViewerSketchfab />
            ) : (
               <div className="absolute inset-0 flex flex-col items-center justify-center bg-blackDeep z-50 p-6">
                  <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-6 max-w-md text-center">
                     <h3 className="text-xl font-bold text-amber-400 mb-2">Visualizador Indisponível</h3>
                     <p className="text-amber-200/80 mb-4 text-sm">Este modelo não possui um identificador (UID) ou Embed do Sketchfab configurado para a visualização principal.</p>
                     <p className="text-xs text-textMuted">O Atlas Viewer nativo foi desativado temporariamente da interface pública para consolidação arquitetural. Utilize o CMS para atualizar as propriedades deste modelo.</p>
                  </div>
               </div>
            )}
            <AtlasAIViewerPanel isSketchfabMode={isSketchfabMode} />
          </>
        </main>

        <ViewerAnnotations />
        <ViewerQuiz />

        {toast ? <div className="viewer-toast">{toast}</div> : null}
      </div>
    </ViewerContext.Provider>
  );
}

export default function ViewerPage(props) {
  return <ViewerContent {...props} />;
}
