import { useEffect, useMemo, useRef, useState } from "react";
import LineIcon from "../icons/LineIcon";
import { useLanguage } from "../../context/LanguageContext";
import {
  clearTheoreticalQuizProgress,
  createTheoreticalQuizState,
  getTheoreticalQuizForModel,
  gradeTheoreticalQuiz,
  isFillCorrect,
  loadTheoreticalQuizProgress,
  recordTheoreticalQuizAttempt,
  saveTheoreticalQuizProgress,
  sectionCompletion
} from "../../services/theoreticalQuizService";
import {
  extractTheoreticalErrorsToCards,
  convertErrorsToStudyDeckAndSchedule
} from "../../services/ai/quizErrorToFlashcardsService";

function pad2(value) {
  return String(value).padStart(2, "0");
}

function formatClock(seconds) {
  const safeSeconds = Math.max(0, Math.round(seconds || 0));
  const minutes = Math.floor(safeSeconds / 60);
  const remainingSeconds = safeSeconds % 60;
  return `${pad2(minutes)}:${pad2(remainingSeconds)}`;
}

function formatLongTime(seconds) {
  if (!Number.isFinite(seconds)) return "90 min";
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return remainingSeconds ? `${minutes} min ${remainingSeconds}s` : `${minutes} min`;
}

function answerLetter(index) {
  return String.fromCharCode(65 + index);
}

function getTotalCompletion(sections, answers, revealed) {
  return sections.reduce(
    (acc, section) => {
      const current = sectionCompletion(section, answers, revealed);
      return {
        completed: acc.completed + current.completed,
        total: acc.total + current.total
      };
    },
    { completed: 0, total: 0 }
  );
}

function normalizeStatusTone(isCorrect) {
  if (isCorrect === true) return "is-correct";
  if (isCorrect === false) return "is-incorrect";
  return "";
}

function TheoryTimer({ remaining, total, examMode = false, isPortuguese = true }) {
  const safeTotal = total || 3600;
  const elapsed = Math.max(0, safeTotal - (remaining || 0));
  const elapsedRatio = Math.min(1, Math.max(0, elapsed / safeTotal));
  const urgent = (remaining || 0) <= 60;

  const size = 220;
  const strokeWidth = 7;
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const strokeDashoffset = circumference * (1 - elapsedRatio);

  return (
    <div
      className={`theory-timer-fluid ${urgent ? "is-urgent" : ""} ${examMode ? "is-exam" : ""}`}
      aria-label={`${isPortuguese ? "Tempo restante" : "Tiempo restante"} ${formatClock(remaining)} de ${formatLongTime(safeTotal)}`}
    >
      <svg className="theory-timer-svg" width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <defs>
          <linearGradient id="theoryTimerGradientDark" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffb020" />
            <stop offset="100%" stopColor="#ff5a2c" />
          </linearGradient>
          <linearGradient id="theoryTimerGradientLight" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0d9488" />
            <stop offset="100%" stopColor="#06b6d4" />
          </linearGradient>
          <linearGradient id="theoryTimerUrgent" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ef4444" />
            <stop offset="100%" stopColor="#dc2626" />
          </linearGradient>
          <filter id="theoryTimerGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        <circle
          className="theory-timer-track"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
          fill="none"
        />

        <circle
          className="theory-timer-progress"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
          stroke={urgent ? "url(#theoryTimerUrgent)" : examMode ? "url(#theoryTimerGradientLight)" : "url(#theoryTimerGradientDark)"}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          filter="url(#theoryTimerGlow)"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: "stroke-dashoffset 1s linear, stroke 0.3s ease" }}
        />
        
        {Array.from({ length: 60 }).map((_, index) => {
          const tickAngle = (index * 6 - 90) * (Math.PI / 180);
          const innerRadius = radius - 14;
          const outerRadius = index % 5 === 0 ? radius - 5 : radius - 8;
          const x1 = size / 2 + Math.cos(tickAngle) * innerRadius;
          const y1 = size / 2 + Math.sin(tickAngle) * innerRadius;
          const x2 = size / 2 + Math.cos(tickAngle) * outerRadius;
          const y2 = size / 2 + Math.sin(tickAngle) * outerRadius;
          
          return (
            <line
              key={index}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="currentColor"
              strokeWidth={index % 5 === 0 ? 2 : 1}
              className={`theory-timer-tick ${index % 5 === 0 ? "is-major" : ""}`}
            />
          );
        })}
      </svg>

      <div className="theory-timer-face">
        <LineIcon name="timer" className="h-5 w-5" />
        <strong>{formatClock(remaining)}</strong>
        <small>{urgent ? (isPortuguese ? "Último minuto" : "Último minuto") : (isPortuguese ? "tempo restante" : "tiempo restante")}</small>
      </div>
    </div>
  );
}

function ResultRadar({ data = [] }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const size = 280;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const center = size / 2;
    const radius = 98;
    const points = data.length || 5;

    ctx.font = "11px Inter, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    [0.25, 0.5, 0.75, 1].forEach(scale => {
      ctx.beginPath();
      Array.from({ length: points }).forEach((_, index) => {
        const angle = -Math.PI / 2 + (index * Math.PI * 2) / points;
        const x = center + Math.cos(angle) * radius * scale;
        const y = center + Math.sin(angle) * radius * scale;
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.2)";
      ctx.stroke();
    });

    data.forEach((item, index) => {
      const angle = -Math.PI / 2 + (index * Math.PI * 2) / points;
      const x = center + Math.cos(angle) * (radius + 30);
      const y = center + Math.sin(angle) * (radius + 30);
      ctx.fillStyle = "rgba(226, 232, 240, 0.82)";
      ctx.fillText(item.topic.replace("Anatomía ", "Anat. "), x, y);
    });

    ctx.beginPath();
    data.forEach((item, index) => {
      const angle = -Math.PI / 2 + (index * Math.PI * 2) / points;
      const valueRadius = radius * Math.max(0.08, (item.percentage || 0) / 100);
      const x = center + Math.cos(angle) * valueRadius;
      const y = center + Math.sin(angle) * valueRadius;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = "rgba(47, 184, 181, 0.24)";
    ctx.fill();
    ctx.strokeStyle = "rgba(47, 184, 181, 0.9)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }, [data]);

  return <canvas className="theory-radar" ref={canvasRef} aria-label="Gráfico radar de desempenho temático" />;
}

export default function TheoreticalQuizModal({ open, model, user, onClose, onCompleted, onQuestionNavigate }) {
  const { language = "pt" } = useLanguage?.() || {};
  const isPortuguese = language === "pt";
  const quiz = useMemo(() => getTheoreticalQuizForModel(model, language), [model, language]);
  const [state, setState] = useState(null);
  const [activeSectionId, setActiveSectionId] = useState("multiple");
  const [timeRemaining, setTimeRemaining] = useState(quiz?.timeLimitSeconds || 3600);
  const [examMode, setExamMode] = useState(false);
  const [isGeneratingFlashcards, setIsGeneratingFlashcards] = useState(false);
  const [flashcardNotice, setFlashcardNotice] = useState("");
  const backdropRef = useRef(null);

  const sections = Array.isArray(quiz?.sections) ? quiz.sections : [];
  const activeSection = sections.find(section => section.id === activeSectionId) || sections[0] || null;
  const answers = state?.answers || {};
  const revealed = state?.revealed || {};
  const completion = useMemo(() => getTotalCompletion(sections, answers, revealed), [answers, revealed, sections]);
  const completionPercentage = completion.total ? Math.round((completion.completed / completion.total) * 100) : 0;
  const result = state?.result;
  const isLocked = Boolean(result);
  const modelTitle = quiz?.modelTitle || model?.title || "Modelo Anatômico";
  const modalReady = Boolean(state);

  const errorCards = useMemo(() => {
    if (!result || !quiz) return [];
    return extractTheoreticalErrorsToCards(quiz, answers, result, model);
  }, [quiz, answers, result, model]);

  async function handleCreateFlashcardsFromErrors() {
    if (!errorCards.length || isGeneratingFlashcards) return;
    setIsGeneratingFlashcards(true);
    setFlashcardNotice("");

    try {
      const res = await convertErrorsToStudyDeckAndSchedule({
        user,
        deckTitle: `${model?.title || quiz?.title || "Simulado"}`,
        cards: errorCards,
        modelId: model?.id,
        modelTitle: model?.title,
        intervalDays: 1
      });

      if (res?.deck) {
        setFlashcardNotice(`✅ Baralho com ${res.cardCount} erros criado e revisão agendada na sua Agenda de Estudos!`);
      } else {
        setFlashcardNotice("⚠️ Não foi possível gerar os flashcards.");
      }
    } catch (err) {
      console.warn("Erro ao gerar flashcards a partir dos erros:", err);
      setFlashcardNotice("⚠️ Erro ao sincronizar com a Agenda de Estudos.");
    } finally {
      setIsGeneratingFlashcards(false);
    }
  }

  useEffect(() => {
    if (!open) return;

    if (!quiz) {
      setState(null);
      setTimeRemaining(0);
      return;
    }

    const saved = loadTheoreticalQuizProgress(model, user, quiz);
    const nextState = saved || createTheoreticalQuizState(quiz);
    setState(nextState);
    setActiveSectionId("multiple");
    setTimeRemaining(quiz.timeLimitSeconds);
  }, [model, open, quiz, user]);

  useEffect(() => {
    if (!open || !quiz || !state) return;
    saveTheoreticalQuizProgress(model, user, state);
  }, [model, open, quiz, state, user]);

  function finishQuiz(status = "completed") {
    if (!quiz || !state || state.result) return;

    const nextResult = {
      ...gradeTheoreticalQuiz(quiz, state),
      status
    };
    const nextState = {
      ...state,
      finishedAt: nextResult.finishedAt,
      result: nextResult
    };

    setState(nextState);
    recordTheoreticalQuizAttempt({ quiz, model, user, state: nextState, result: nextResult })
      .catch(err => console.warn("[TheoreticalQuizModal] Falha ao registrar simulado:", err));
    onCompleted?.(nextResult);
  }

  useEffect(() => {
    if (!open || !quiz || !state?.startedAt || state?.result) return undefined;

    function tick() {
      const elapsedSeconds = Math.floor((Date.now() - new Date(state.startedAt).getTime()) / 1000);
      const remaining = Math.max(0, quiz.timeLimitSeconds - elapsedSeconds);
      setTimeRemaining(remaining);

      if (remaining <= 0) {
        const nextResult = {
          ...gradeTheoreticalQuiz(quiz, state),
          status: "time_expired"
        };
        const nextState = {
          ...state,
          finishedAt: nextResult.finishedAt,
          result: nextResult
        };
        setState(nextState);
        recordTheoreticalQuizAttempt({ quiz, model, user, state: nextState, result: nextResult })
          .catch(err => console.warn("[TheoreticalQuizModal] Falha ao registrar simulado:", err));
        onCompleted?.(nextResult);
      }
    }

    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [model, onCompleted, open, quiz, state, user]);

  useEffect(() => {
    if (!open || !modalReady) return;
    backdropRef.current?.scrollTo({ top: 0, behavior: "auto" });
  }, [activeSectionId, modalReady, open]);

  if (!open) return null;

  if (!quiz || !state || !sections.length || !activeSection) {
    const unavailableCopy = {
      pt: {
        eyebrow: "Simulado Teórico Indisponível",
        title: "Banco teórico ainda não publicado para este modelo",
        body: "Ainda não há conteúdo teórico cientificamente validado vinculado a esta estrutura anatômica. Por integridade acadêmica, não são exibidos questionários de outros modelos.",
        hint: "O Simulado Anatômico prático permanece disponível para este modelo.",
        back: "Voltar ao modelo",
        closeAria: "Fechar aviso de simulado teórico indisponível"
      },
      es: {
        eyebrow: "Simulado Teórico No Disponible",
        title: "Banco teórico aún no publicado para este modelo",
        body: "Todavía no existe contenido teórico científicamente validado vinculado a esta estructura anatómica. Por integridad académica, no se muestran cuestionarios de otros modelos.",
        hint: "El Simulado Anatómico práctico sigue disponible para este modelo.",
        back: "Volver al modelo",
        closeAria: "Cerrar aviso de simulado teórico no disponible"
      },
      en: {
        eyebrow: "Theoretical Quiz Unavailable",
        title: "Theoretical bank not yet published for this model",
        body: "There is no scientifically validated theoretical exam bank linked to this anatomical structure yet. For academic integrity, exams from unrelated models are never shown.",
        hint: "The practical Anatomical Quiz remains available for this model.",
        back: "Back to model",
        closeAria: "Close unavailable theoretical quiz notice"
      },
      de: {
        eyebrow: "Theoretische Simulation Nicht Verfügbar",
        title: "Theoretischer Fragenkatalog noch nicht veröffentlicht",
        body: "Für diese anatomische Struktur ist noch kein wissenschaftlich validierter theoretischer Fragenkatalog verknüpft. Aus Gründen der akademischen Integrität werden keine Prüfungen anderer Modelle angezeigt.",
        hint: "Die praktische anatomische Simulation bleibt für dieses Modell verfügbar.",
        back: "Zurück zum Modell",
        closeAria: "Hinweis zur nicht verfügbaren theoretischen Simulation schließen"
      }
    }[language] || {
      eyebrow: "Simulado Teórico Indisponível",
      title: "Banco teórico ainda não publicado para este modelo",
      body: "Ainda não há conteúdo teórico cientificamente validado vinculado a esta estrutura anatômica. Por integridade acadêmica, não são exibidos questionários de outros modelos.",
      hint: "O Simulado Anatômico prático permanece disponível para este modelo.",
      back: "Voltar ao modelo",
      closeAria: "Fechar aviso de simulado teórico indisponível"
    };

    return (
      <div
        className="theory-quiz-backdrop"
        role="dialog"
        aria-modal="true"
        data-testid="theoretical-quiz-unavailable"
        data-model-slug={model?.slug || ""}
      >
        <section className="theory-quiz-shell">
          <div className="theory-quiz-commandbar">
            <div><p>{unavailableCopy.eyebrow}</p></div>
            <button type="button" className="viewer-icon-button" onClick={onClose} aria-label={unavailableCopy.closeAria}>
              <LineIcon name="close" />
            </button>
          </div>
          <main className="theory-quiz-content grid place-items-center min-h-[400px] px-6">
            <div className="text-center max-w-xl">
              <p className="text-xs uppercase tracking-[0.2em] text-agedGold/80 mb-3">{model?.title || ""}</p>
              <h2 className="text-2xl font-serif text-clinicalWhite mb-3">{unavailableCopy.title}</h2>
              <p className="text-textMuted mb-3">{unavailableCopy.body}</p>
              <p className="text-sm text-techTeal/90 mb-6">{unavailableCopy.hint}</p>
              <button type="button" className="viewer-primary-button mt-2" onClick={onClose}>
                {unavailableCopy.back}
              </button>
            </div>
          </main>
        </section>
      </div>
    );
  }

  function updateAnswer(questionId, patch) {
    if (isLocked) return;
    setState(previous => ({
      ...previous,
      answers: {
        ...previous.answers,
        [questionId]: {
          ...(previous.answers[questionId] || {}),
          ...patch
        }
      }
    }));
  }

  function updateMatchingAnswer(exerciseId, pairId, optionId) {
    if (isLocked) return;
    setState(previous => ({
      ...previous,
      answers: {
        ...previous.answers,
        [exerciseId]: {
          ...(previous.answers[exerciseId] || {}),
          pairs: {
            ...(previous.answers[exerciseId]?.pairs || {}),
            [pairId]: optionId
          }
        }
      }
    }));
  }

  function toggleReveal(questionId) {
    setState(previous => ({
      ...previous,
      revealed: {
        ...previous.revealed,
        [questionId]: !previous.revealed[questionId]
      }
    }));
  }

  function restartQuiz() {
    if (!quiz) return;
    clearTheoreticalQuizProgress(model, user);
    setState(createTheoreticalQuizState(quiz));
    setTimeRemaining(quiz.timeLimitSeconds);
    setActiveSectionId("multiple");
  }

  function renderMultipleChoice(section) {
    return (
      <div className="theory-question-stack">
        {section.questions.map((question, index) => {
          const selectedIndex = answers[question.id]?.selectedIndex;
          const showExplanation = revealed[question.id] || isLocked;
          const status = isLocked ? normalizeStatusTone(selectedIndex === question.correctIndex) : "";

          return (
            <article key={question.id} className={`theory-question-card ${status}`}>
              <div className="theory-question-heading">
                <button
                  type="button"
                  className="theory-marker-btn"
                  onClick={() => onQuestionNavigate?.({ markerNumber: index + 1 })}
                  aria-label={`Ver marcador ${index + 1} no modelo 3D`}
                  title={`Focar no marcador ${index + 1} do modelo 3D`}
                >
                  {pad2(index + 1)}
                </button>
                <div>
                  <small>{question.topic}</small>
                  <h3>{question.question}</h3>
                </div>
              </div>

              <div className="theory-option-list">
                {question.options.map((option, optionIndex) => {
                  const isSelected = selectedIndex === optionIndex;
                  const isCorrect = question.correctIndex === optionIndex;
                  const optionTone = showExplanation
                    ? isCorrect
                      ? "is-correct"
                      : isSelected
                        ? "is-incorrect"
                        : ""
                    : "";

                  return (
                    <button
                      key={option}
                      type="button"
                      className={`theory-option ${isSelected ? "is-selected" : ""} ${optionTone}`}
                      onClick={() => updateAnswer(question.id, { selectedIndex: optionIndex })}
                      disabled={isLocked}
                    >
                      <strong>{answerLetter(optionIndex)})</strong>
                      <span>{option}</span>
                    </button>
                  );
                })}
              </div>

              <button type="button" className="theory-link-button" onClick={() => toggleReveal(question.id)}>
                {showExplanation ? (isPortuguese ? "Ocultar explicação" : "Ocultar explicación") : (isPortuguese ? "Mostrar explicação" : "Mostrar explicación")}
              </button>

              {showExplanation ? (
                <div className="theory-explanation">
                  <strong>{isPortuguese ? "Resposta correta:" : "Respuesta correcta:"} {answerLetter(question.correctIndex)}) {question.options[question.correctIndex]}</strong>
                  {question.explanations.map((explanation, explanationIndex) => (
                    <p key={explanation}>
                      <b>{answerLetter(explanationIndex)})</b> {explanation}
                    </p>
                  ))}
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
    );
  }

  function renderTrueFalse(section) {
    return (
      <div className="theory-question-stack">
        {section.questions.map((question, index) => {
          const selectedValue = answers[question.id]?.value;
          const showExplanation = revealed[question.id] || isLocked;
          const status = isLocked ? normalizeStatusTone(selectedValue === question.correctAnswer) : "";

          return (
            <article key={question.id} className={`theory-question-card ${status}`}>
              <div className="theory-question-heading">
                <button
                  type="button"
                  className="theory-marker-btn"
                  onClick={() => onQuestionNavigate?.({ markerNumber: index + 1 })}
                  aria-label={`Ver marcador ${index + 1} no modelo 3D`}
                  title={`Focar no marcador ${index + 1} do modelo 3D`}
                >
                  {pad2(index + 1)}
                </button>
                <div>
                  <small>{question.topic}</small>
                  <h3>{question.statement}</h3>
                </div>
              </div>

              <div className="theory-binary-row">
                {[true, false].map(value => (
                  <button
                    key={String(value)}
                    type="button"
                    className={`theory-option ${selectedValue === value ? "is-selected" : ""} ${
                      showExplanation && value === question.correctAnswer ? "is-correct" : ""
                    } ${showExplanation && selectedValue === value && selectedValue !== question.correctAnswer ? "is-incorrect" : ""}`}
                    onClick={() => updateAnswer(question.id, { value })}
                    disabled={isLocked}
                  >
                    <LineIcon name={value ? "check" : "close"} className="h-4 w-4" />
                    <span>{value ? (isPortuguese ? "Verdadeiro" : "Verdadero") : "Falso"}</span>
                  </button>
                ))}
              </div>

              <button type="button" className="theory-link-button" onClick={() => toggleReveal(question.id)}>
                {showExplanation ? (isPortuguese ? "Ocultar explicação" : "Ocultar explicación") : (isPortuguese ? "Ver explicação" : "Ver explicación")}
              </button>

              {showExplanation ? (
                <div className="theory-explanation">
                  <strong>{isPortuguese ? "Resposta correta:" : "Respuesta correcta:"} {question.correctAnswer ? (isPortuguese ? "Verdadeiro" : "Verdadero") : "Falso"}</strong>
                  <p>{question.explanation}</p>
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
    );
  }

  function renderMatching(section) {
    return (
      <div className="theory-question-stack">
        {section.questions.map((exercise, index) => {
          const showExplanation = revealed[exercise.id] || isLocked;
          const selectedPairs = answers[exercise.id]?.pairs || {};

          return (
            <article key={exercise.id} className="theory-question-card theory-matching-card">
              <div className="theory-question-heading">
                <button
                  type="button"
                  className="theory-marker-btn"
                  onClick={() => onQuestionNavigate?.({ markerNumber: index + 1 })}
                  aria-label={`Ver marcador ${index + 1} no modelo 3D`}
                  title={`Focar no marcador ${index + 1} do modelo 3D`}
                >
                  {pad2(index + 1)}
                </button>
                <div>
                  <small>{exercise.topic}</small>
                  <h3>{exercise.title}</h3>
                </div>
              </div>

              <div className="theory-matching-grid">
                {exercise.pairs.map(pair => {
                  const selectedOption = selectedPairs[pair.id] || "";
                  const isCorrect = selectedOption === pair.correctOptionId;
                  const rowTone = showExplanation && selectedOption ? normalizeStatusTone(isCorrect) : "";
                  const correctOption = exercise.options.find(option => option.id === pair.correctOptionId);

                  return (
                    <label key={pair.id} className={`theory-match-row ${rowTone}`}>
                      <span>{pair.prompt}</span>
                      <select
                        value={selectedOption}
                        onChange={event => updateMatchingAnswer(exercise.id, pair.id, event.target.value)}
                        disabled={isLocked}
                      >
                        <option value="">{isPortuguese ? "Selecionar associação" : "Seleccionar relación"}</option>
                        {exercise.options.map(option => (
                          <option key={option.id} value={option.id}>{option.text}</option>
                        ))}
                      </select>
                      {showExplanation ? <small>{isPortuguese ? "Correto:" : "Correcto:"} {correctOption?.text}</small> : null}
                    </label>
                  );
                })}
              </div>

              <button type="button" className="theory-link-button" onClick={() => toggleReveal(exercise.id)}>
                {showExplanation ? (isPortuguese ? "Ocultar correção" : "Ocultar corrección") : (isPortuguese ? "Ver correção" : "Ver corrección")}
              </button>

              {showExplanation ? (
                <div className="theory-explanation">
                  <p>{exercise.explanation}</p>
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
    );
  }

  function renderShort(section) {
    return (
      <div className="theory-question-stack">
        {section.questions.map((question, index) => {
          const showAnswer = revealed[question.id];

          return (
            <article key={question.id} className="theory-question-card">
              <div className="theory-question-heading">
                <button
                  type="button"
                  className="theory-marker-btn"
                  onClick={() => onQuestionNavigate?.({ markerNumber: index + 1 })}
                  aria-label={`Ver marcador ${index + 1} no modelo 3D`}
                  title={`Focar no marcador ${index + 1} do modelo 3D`}
                >
                  {pad2(index + 1)}
                </button>
                <div>
                  <small>{question.topic}</small>
                  <h3>{question.question}</h3>
                </div>
              </div>

              <textarea
                className="theory-textarea"
                value={answers[question.id]?.text || ""}
                onChange={event => updateAnswer(question.id, { text: event.target.value })}
                placeholder={isPortuguese ? "Desenvolva sua resposta com linguagem anatômica universitária..." : "Desarrolle su respuesta con lenguaje anatómico universitario..."}
                disabled={isLocked}
              />

              <button type="button" className="theory-link-button" onClick={() => toggleReveal(question.id)}>
                {showAnswer ? (isPortuguese ? "Ocultar resposta modelo" : "Ocultar respuesta modelo") : (isPortuguese ? "Mostrar resposta modelo" : "Mostrar respuesta modelo")}
              </button>

              {showAnswer ? (
                <div className="theory-explanation">
                  <strong>{isPortuguese ? "Resposta modelo" : "Respuesta modelo"}</strong>
                  <p>{question.expectedAnswer}</p>
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
    );
  }

  function renderFill(section) {
    return (
      <div className="theory-question-stack">
        {section.questions.map((question, index) => {
          const value = answers[question.id]?.value || "";
          const showAnswer = revealed[question.id] || isLocked;
          const isCorrect = value ? isFillCorrect(question, value) : null;
          const status = showAnswer && value ? normalizeStatusTone(isCorrect) : "";

          return (
            <article key={question.id} className={`theory-question-card ${status}`}>
              <div className="theory-question-heading">
                <button
                  type="button"
                  className="theory-marker-btn"
                  onClick={() => onQuestionNavigate?.({ markerNumber: index + 1 })}
                  aria-label={`Ver marcador ${index + 1} no modelo 3D`}
                  title={`Focar no marcador ${index + 1} do modelo 3D`}
                >
                  {pad2(index + 1)}
                </button>
                <div>
                  <small>{question.topic}</small>
                  <h3>{question.prompt}</h3>
                </div>
              </div>

              <input
                className="theory-input"
                value={value}
                onChange={event => updateAnswer(question.id, { value: event.target.value })}
                placeholder={isPortuguese ? "Palavra que falta" : "Palabra faltante"}
                disabled={isLocked}
              />

              <button type="button" className="theory-link-button" onClick={() => toggleReveal(question.id)}>
                {showAnswer ? (isPortuguese ? "Ocultar resposta" : "Ocultar respuesta") : (isPortuguese ? "Mostrar resposta" : "Mostrar respuesta")}
              </button>

              {showAnswer ? (
                <div className="theory-explanation">
                  <strong>{isPortuguese ? "Resposta:" : "Respuesta:"} {question.answer}</strong>
                  {question.acceptedAnswers?.length ? <p>{isPortuguese ? "Também aceito:" : "También válido:"} {question.acceptedAnswers.join(", ")}</p> : null}
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
    );
  }

  function renderActiveSection() {
    if (activeSection.id === "multiple") return renderMultipleChoice(activeSection);
    if (activeSection.id === "truefalse") return renderTrueFalse(activeSection);
    if (activeSection.id === "matching") return renderMatching(activeSection);
    if (activeSection.id === "short") return renderShort(activeSection);
    if (activeSection.id === "fill") return renderFill(activeSection);
    return null;
  }

  return (
    <div
      ref={backdropRef}
      className={`theory-quiz-backdrop ${examMode ? "is-exam-mode" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="theory-quiz-title"
    >
      <section className="theory-quiz-shell">
        <div className="theory-quiz-commandbar">
          <div>
            <p>{isPortuguese ? "Modo universitário premium" : "Modo universitario premium"}</p>
            <strong>{isPortuguese ? "Tempo estimado: 90 minutos" : "Tiempo estimado: 90 minutos"}</strong>
          </div>
          <div className="theory-quiz-command-actions">
            <button
              type="button"
              className={`theory-mode-toggle ${examMode ? "is-active" : ""}`}
              onClick={() => setExamMode(value => !value)}
            >
              <LineIcon name="note" className="h-4 w-4" />
              <span>{isPortuguese ? "Modo exame" : "Modo examen"}</span>
            </button>
            <button type="button" className="viewer-icon-button" onClick={onClose} aria-label={isPortuguese ? "Fechar simulado teórico" : "Cerrar simulado teórico"}>
              <LineIcon name="close" />
            </button>
          </div>
        </div>

        <header className="theory-institution-header">
          <div className="theory-institution-titles">
            <p className="theory-university">UNIVERSIDAD PRIVADA DEL ESTE</p>
            <p className="theory-faculty">FACULTAD DE CIENCIAS MÉDICAS - Prof. Dr. Manuel Riveros</p>
            <p className="theory-campus">Sede Presidente Franco</p>
            <h1 id="theory-quiz-title">{quiz.title.toUpperCase()}</h1>
            <strong>{quiz.subtitle}</strong>
            <span>{quiz.course}</span>
          </div>
        </header>

        <div className="theory-exam-fields" aria-label={isPortuguese ? "Campos institucionais da avaliação" : "Campos institucionales de la prueba"}>
          {(isPortuguese ? ["Data", "Nome", "Turno", "Matrícula"] : ["Fecha", "Nombre", "Turno", "Matrícula"]).map(label => (
            <label key={label}>
              <span>{label}</span>
              <i />
            </label>
          ))}
        </div>

        <div className="theory-quiz-body">
          <aside className="theory-quiz-sidebar">
            <TheoryTimer remaining={timeRemaining} total={quiz.timeLimitSeconds} examMode={examMode} isPortuguese={isPortuguese} />

            <div className="theory-quick-stats">
              <div>
                <span>{isPortuguese ? "Progresso geral" : "Progreso general"}</span>
                <strong>{completionPercentage}%</strong>
              </div>
              <div>
                <span>{isPortuguese ? "Atividades" : "Actividades"}</span>
                <strong>{completion.completed}/{completion.total}</strong>
              </div>
              <div>
                <span>{isPortuguese ? "Tempo total" : "Tiempo total"}</span>
                <strong>{formatLongTime(quiz.timeLimitSeconds)}</strong>
              </div>
            </div>

            <div className="theory-progressbar" aria-hidden="true">
              <span style={{ width: `${completionPercentage}%` }} />
            </div>

            <nav className="theory-section-nav" aria-label={isPortuguese ? "Seções do simulado teórico" : "Secciones del simulado teórico"}>
              {sections.map(section => {
                const current = sectionCompletion(section, answers, revealed);
                const sectionPercentage = current.total ? Math.round((current.completed / current.total) * 100) : 0;

                return (
                  <button
                    key={section.id}
                    type="button"
                    className={activeSection.id === section.id ? "is-active" : ""}
                    onClick={() => setActiveSectionId(section.id)}
                  >
                    <span>{section.title}</span>
                    <strong>{sectionPercentage}%</strong>
                  </button>
                );
              })}
            </nav>

            <div className="theory-sidebar-actions">
              {result ? (
                <button type="button" className="viewer-primary-button" onClick={restartQuiz}>
                  Refazer prova
                </button>
              ) : (
                <button type="button" className="viewer-primary-button" onClick={() => finishQuiz("completed")}>
                  Finalizar simulado
                </button>
              )}
            </div>
          </aside>

          <main className="theory-quiz-content">
            <div className="theory-model-banner">
              <div>
                <p>Avaliação vinculada ao modelo 3D</p>
                <h2>{modelTitle}</h2>
              </div>
              <div className="theory-model-glass-chip">
                <LineIcon name="cube" className="h-4 w-4" />
                <span>Modelo 3D Interativo</span>
              </div>
            </div>

            {result ? (
              <section className="theory-result-panel">
                <div>
                  <p>{isPortuguese ? "Resultado final" : "Resultado final"}</p>
                  <h2>{result.score}/{result.objectiveTotal} {isPortuguese ? "acertos" : "acertos"}</h2>
                  <strong>{result.percentage}% {isPortuguese ? "de aproveitamento" : "de aprovechamiento"}</strong>
                  <span>{quiz.resultMessage}</span>
                </div>
                <ResultRadar data={result.radar} />
                <div className="theory-section-performance">
                  {result.sectionPerformance.map(section => (
                    <article key={section.id}>
                      <span>{section.formative ? "formativo" : "objetivo"}</span>
                      <strong>{section.title}</strong>
                      <p>{section.score}/{section.total} - {section.percentage}%</p>
                    </article>
                  ))}
                </div>

                {errorCards.length > 0 ? (
                  <div className="theory-error-reinforcement-card" data-testid="theory-error-reinforcement">
                    <div className="theory-error-reinforcement-info">
                      <div className="theory-error-icon-badge">
                        <LineIcon name="clipboardCheck" className="h-5 w-5" />
                      </div>
                      <div>
                        <strong>Ciclo do Erro Integrado ({errorCards.length} {errorCards.length === 1 ? "questão para reforço" : "questões para reforço"})</strong>
                        <p>Transforme suas dúvidas em flashcards com repetição espaçada SM-2 e sincronize automaticamente com a sua Agenda de Estudos.</p>
                      </div>
                    </div>

                    <div className="theory-error-reinforcement-actions">
                      <button
                        type="button"
                        className="viewer-primary-button theory-error-cta-btn"
                        onClick={handleCreateFlashcardsFromErrors}
                        disabled={isGeneratingFlashcards}
                      >
                        <LineIcon name="note" className="h-4 w-4" />
                        {isGeneratingFlashcards ? "Criando e agendando..." : "Transformar Erros em Flashcards & Agendar"}
                      </button>
                    </div>

                    {flashcardNotice ? (
                      <div className="theory-error-notice" role="status">
                        <span>{flashcardNotice}</span>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <div className="theory-perfect-score-card">
                    <span>🏆 Desempenho Impecável! 100% de aproveitamento neste simulado anatômico.</span>
                  </div>
                )}
              </section>
            ) : null}

            <section className="theory-section-heading">
              <div>
                <p>{activeSection.title}</p>
                <h2>{activeSection.expectedCount} {isPortuguese ? "questões" : "ejercicios"}</h2>
              </div>
              <span>{activeSection.id === "short" ? (isPortuguese ? "Avaliação formativa com resposta modelo" : "Evaluación formativa con respuesta modelo") : (isPortuguese ? "Correção automática disponível" : "Corrección automática disponible")}</span>
            </section>

            {renderActiveSection()}

            <footer className="theory-exam-footer">
              <span>{isPortuguese ? "Plataforma acadêmica desenvolvida para simulação de avaliação universitária" : "Plataforma académica desarrollada para simulación de evaluación universitaria"}</span>
              <strong>Aeternum Atlas</strong>
            </footer>
          </main>
        </div>
      </section>
    </div>
  );
}
