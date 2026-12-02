import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Sparkles, Volume2, VolumeX } from 'lucide-react';
import type { DiagnosticReport, EssayProject, StageId } from '../../core/types.ts';
import { ManuscriptPreview } from '../ManuscriptPreview.tsx';
import { VoiceAuditorPanel } from '../VoiceAuditorPanel.tsx';

interface ReviewStageProps {
  project: EssayProject;
  diagnostics: DiagnosticReport;
  onGoToStage: (stage: StageId, blockId?: string) => void;
  onChangeProject: (updater: (prev: EssayProject) => EssayProject) => void;
  onNotify: (msg: string, opts?: { tone?: 'info' | 'error' }) => void;
}

export const ReviewStage: React.FC<ReviewStageProps> = ({
  project,
  diagnostics,
  onGoToStage,
  onChangeProject,
  onNotify,
}) => {
  const [speaking, setSpeaking] = useState(false);
  const [speechRate, setSpeechRate] = useState(1);

  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const fullText = useMemo(
    () =>
      [
        project.meta.title,
        project.intro.content,
        ...project.facets.map((f) => f.content),
        project.conclusion.content,
      ]
        .filter(Boolean)
        .join('. ')
        .trim(),
    [project.meta.title, project.intro.content, project.facets, project.conclusion.content]
  );

  // Always cancel ongoing speech synthesis when leaving Stage VII
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const startSpeaking = (rate: number) => {
    if (!ttsSupported || !fullText) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(fullText);
    utter.lang = 'es-MX';
    utter.rate = rate;
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
    onChangeProject((p) => ({
      ...p,
      reviewChecks: { ...p.reviewChecks, readAloud: true },
    }));
  };

  const toggleReadAloud = () => {
    if (!ttsSupported) {
      onNotify('Tu navegador no admite lectura en voz alta.', { tone: 'error' });
      return;
    }
    if (!fullText) {
      onNotify('Escribe al menos un párrafo en la Etapa VI para escucharlo.');
      return;
    }
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    startSpeaking(speechRate);
  };

  const handleRateChange = (nextRate: number) => {
    setSpeechRate(nextRate);
    if (speaking) {
      startSpeaking(nextRate);
    }
  };

  return (
    <>
      <section className="surface-well stack-md no-print" aria-label="Control de calidad final">
        <div className="row-between wrap-row">
          <h2 className="section-heading">Revisión final antes de entregar</h2>
          <div className="row-end wrap-row">
            <div className="seg-group" role="tablist" aria-label="Velocidad de lectura">
              {[0.9, 1, 1.15].map((r) => (
                <button
                  key={r}
                  type="button"
                  role="tab"
                  aria-selected={speechRate === r}
                  className={speechRate === r ? 'seg-tab active mono-num' : 'seg-tab mono-num'}
                  onClick={() => handleRateChange(r)}
                >
                  {r}x
                </button>
              ))}
            </div>
            <button
              type="button"
              className={speaking ? 'action-outline tone-accent' : 'action-outline'}
              disabled={!ttsSupported || !fullText}
              title={
                !ttsSupported
                  ? 'Lectura en voz alta no disponible en este navegador'
                  : !fullText
                    ? 'Redacta texto en la Etapa VI para escucharlo'
                    : undefined
              }
              onClick={toggleReadAloud}
            >
              {speaking ? (
                <VolumeX size={16} strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <Volume2 size={16} strokeWidth={1.5} aria-hidden="true" />
              )}
              {speaking ? 'Detener lectura' : 'Escuchar ensayo'}
            </button>
          </div>
        </div>

        <div className="review-grid">
          <label className={`check-tile ${project.reviewChecks.readAloud ? 'done' : ''}`}>
            <input
              type="checkbox"
              checked={project.reviewChecks.readAloud}
              onChange={(e) =>
                onChangeProject((p) => ({
                  ...p,
                  reviewChecks: { ...p.reviewChecks, readAloud: e.target.checked },
                }))
              }
            />
            <div>
              <strong>Leído o escuchado en voz alta</strong>
              <span>Verifiqué ritmo y claridad en cada párrafo.</span>
            </div>
          </label>

          <label className={`check-tile ${project.reviewChecks.spellingChecked ? 'done' : ''}`}>
            <input
              type="checkbox"
              checked={project.reviewChecks.spellingChecked}
              onChange={(e) =>
                onChangeProject((p) => ({
                  ...p,
                  reviewChecks: { ...p.reviewChecks, spellingChecked: e.target.checked },
                }))
              }
            />
            <div>
              <strong>Ortografía y puntuación revisadas</strong>
              <span>Revisé tildes, mayúsculas y signos de interrogación.</span>
            </div>
          </label>

          <label className={`check-tile ${project.reviewChecks.clearVoice ? 'done' : ''}`}>
            <input
              type="checkbox"
              checked={project.reviewChecks.clearVoice}
              onChange={(e) =>
                onChangeProject((p) => ({
                  ...p,
                  reviewChecks: { ...p.reviewChecks, clearVoice: e.target.checked },
                }))
              }
            />
            <div>
              <strong>
                Voz propia predominante (<span className="mono-num">{diagnostics.ownVoicePercent}%</span>)
              </strong>
              <span>Mi postura se distingue claramente de las citas.</span>
            </div>
          </label>
        </div>

        {diagnostics.items.some((i) => i.severity !== 'logro') ? (
          <div className="chip-row">
            {diagnostics.items
              .filter((i) => i.severity !== 'logro')
              .slice(0, 3)
              .map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="action-outline sm"
                  onClick={() => onGoToStage(item.stage, item.blockId)}
                >
                  <Sparkles size={14} strokeWidth={1.5} aria-hidden="true" /> {item.title}
                </button>
              ))}
          </div>
        ) : (
          <div className="status-pill-ok" role="status">
            <CheckCircle2 size={16} strokeWidth={1.5} aria-hidden="true" /> Todas las verificaciones estructurales están completas.
          </div>
        )}
      </section>

      <VoiceAuditorPanel
        project={project}
        onChangeProject={onChangeProject}
        onGoToStage={onGoToStage}
        defaultOpen={false}
      />

      <ManuscriptPreview
        project={project}
        onChangeProject={onChangeProject}
        onNotify={onNotify}
      />
    </>
  );
};
