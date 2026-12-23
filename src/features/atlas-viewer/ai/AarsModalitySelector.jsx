import React from "react";
import { A26Surface } from "../../../components/aeternum-26";
import "./AarsModalitySelector.css";

export const AUTO_AARS_MODALITY = null;
export const DEFAULT_AARS_MODALITY = AUTO_AARS_MODALITY;

export const AARS_AUTO_OPTION = Object.freeze({
  id: null,
  key: "AUTO",
  labels: { pt: "Auto", es: "Auto", en: "Auto", de: "Auto" },
  hints: {
    pt: "Detecção automática pela linguagem natural (padrão Acadêmico quando não especificado)",
    es: "Detección automática según lenguaje natural (Académico por defecto)",
    en: "Automatic detection from natural-language cues (defaults to Academic)",
    de: "Automatische Erkennung per Eingabe (Standard: Akademisch)"
  }
});

export const AARS_MODALITIES = Object.freeze([
  {
    id: "AARS-RAPID",
    labels: { pt: "Rápido", es: "Rápido", en: "Rapid", de: "Kurz" },
    hints: {
      pt: "Resposta direta e objetiva",
      es: "Respuesta directa y objetiva",
      en: "Direct, concise answer",
      de: "Direkte, knappe Antwort"
    }
  },
  {
    id: "AARS-ACADEMIC",
    labels: { pt: "Acadêmico", es: "Académico", en: "Academic", de: "Akademisch" },
    hints: {
      pt: "Explicação universitária estruturada",
      es: "Explicación universitaria estructurada",
      en: "Structured university-level explanation",
      de: "Strukturierte Erklärung auf Universitätsniveau"
    }
  },
  {
    id: "AARS-ADVANCED",
    labels: { pt: "Avançado", es: "Avanzado", en: "Advanced", de: "Vertieft" },
    hints: {
      pt: "Aprofundamento: relações, função, variações e correlações clínicas fundamentadas",
      es: "Profundización: relaciones, función, variaciones y correlaciones clínicas fundamentadas",
      en: "In depth: relations, function, variations and grounded clinical correlations",
      de: "Vertiefung: Beziehungen, Funktion, Varianten und belegte klinische Korrelationen"
    }
  },
  {
    id: "AARS-EXAM",
    labels: { pt: "Prova", es: "Examen", en: "Exam", de: "Prüfung" },
    hints: {
      pt: "Revisão para prova: o que reconhecer, autoteste e mnemotecnias",
      es: "Repaso para examen: qué reconocer, autoevaluación y mnemotecnias",
      en: "Exam review: what to recognize, self-test and mnemonics",
      de: "Prüfungsvorbereitung: Erkennen, Selbsttest und Eselsbrücken"
    }
  }
  // P0.23-R2.1: "Visão 3D" retirada do seletor por determinação da Direção. A exploração 3D aparece
  // como recurso contextual (SpatialAIGuidanceCard) apenas quando há modelo verificado no catálogo.
]);

/** Modalidades selecionáveis; valores legados (ex.: AARS-3D salvo em sessões antigas) voltam ao Auto. */
export function normalizeSelectableModality(value) {
  if (value === null || value === undefined || value === "AUTO") return null;
  return AARS_MODALITIES.some((m) => m.id === value) ? value : null;
}

export function resolveSelectorLang(rawLang) {
  const s = String(rawLang || "pt").trim().toLowerCase();
  if (s.startsWith("en")) return "en";
  if (s.startsWith("es")) return "es";
  if (s.startsWith("de")) return "de";
  return "pt";
}

export default function AarsModalitySelector({
  value = DEFAULT_AARS_MODALITY,
  onChange,
  language = "pt",
  disabled = false
}) {
  const lang = resolveSelectorLang(language);
  const groupLabel = {
    pt: "Modalidade didática AARS 1.0",
    es: "Modalidad didáctica AARS 1.0",
    en: "AARS 1.0 Pedagogical Modality",
    de: "AARS 1.0 Didaktischer Modus"
  }[lang];

  return (
    <A26Surface
      as="div"
      material="thin"
      tone="teal"
      className="atlas-aars-selector"
      role="radiogroup"
      aria-label={groupLabel}
      data-testid="aars-modality-selector"
    >
      <span className="atlas-aars-selector__badge">AARS 1.0</span>
      <div className="atlas-aars-selector__track">
        {(() => {
          const autoActive = normalizeSelectableModality(value) === null;
          const autoLabel = AARS_AUTO_OPTION.labels[lang] || AARS_AUTO_OPTION.labels.pt;
          const autoHint = AARS_AUTO_OPTION.hints[lang] || AARS_AUTO_OPTION.hints.pt;
          return (
            <button
              key="AUTO"
              type="button"
              role="radio"
              aria-checked={autoActive}
              title={autoHint}
              disabled={disabled}
              data-modality="AUTO"
              className={`atlas-aars-selector__pill atlas-aars-selector__pill--auto${autoActive ? " is-active" : ""}`}
              onClick={() => onChange?.(null)}
            >
              {autoLabel}
            </button>
          );
        })()}
        {AARS_MODALITIES.map((mod) => {
          const active = value === mod.id;
          const label = mod.labels[lang] || mod.labels.pt;
          const hint = mod.hints[lang] || mod.hints.pt;
          return (
            <button
              key={mod.id}
              type="button"
              role="radio"
              aria-checked={active}
              title={hint}
              disabled={disabled}
              data-modality={mod.id}
              className={`atlas-aars-selector__pill${active ? " is-active" : ""}`}
              onClick={() => onChange?.(mod.id)}
            >
              {label}
            </button>
          );
        })}
      </div>
    </A26Surface>
  );
}
