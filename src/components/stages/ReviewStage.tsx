import React, { useState } from 'react';
import { CheckCircle2, Sparkles, Volume2, VolumeX } from 'lucide-react';
import type { DiagnosticReport, EssayProject, StageId } from '../../core/types.ts';
import { ManuscriptPreview } from '../ManuscriptPreview.tsx';

interface ReviewStageProps {
  project: EssayProject;
  diagnostics: DiagnosticReport;
  onGoToStage: (stage: StageId, blockId?: string) => void;
  onChangeProject: (updater: (prev: EssayProject) => EssayProject) => void;
}

export const ReviewStage: React.FC<ReviewStageProps> = ({
  project,
  diagnostics,
  onGoToStage,
  onChangeProject,
}) => {
  const [speaking, setSpeaking] = useState(false);
  const [speechRate, setSpeechRate] = useState(1);

  const toggleReadAloud = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const fullText = [
      project.meta.title,
      project.intro.content,
      ...project.facets.map((f) => f.content),
      project.conclusion.content,
    ]
      .filter(Boolean)
      .join('. ');
    if (!fullText.trim()) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(fullText);
    utter.lang = 'es-MX';
    utter.rate = speechRate;
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
    onChangeProject((p) => ({
      ...p,
      reviewChecks: { ...p.reviewChecks, readAloud: true },
    }));
  };

  return (
    <>
      <div className="glass-card card-pad stack-md no-print">
        <div className="row-between wrap-row">
          <div>
            <span className="kicker-chip">Control de calidad</span>
            <h3 className="card-h3">Revisión final antes de entregar</h3>
          </div>
          <div className="row-end wrap-row">
            <div className="segmented-liquid mini">
              {[0.9, 1, 1.15].map((r) => (
                <button
                  key={r}
                  type="button"
                  className={speechRate === r ? 'seg-btn active mono-num' : 'seg-btn mono-num'}
                  onClick={() => setSpeechRate(r)}
                >
                  {r}x
                </button>
              ))}
            </div>
            <button
              type="button"
              className={speaking ? 'btn-liquid-primary' : 'btn-glass-pill'}
              onClick={toggleReadAloud}
            >
              {speaking ? <VolumeX size={16} /> : <Volume2 size={16} />}
              {speaking ? 'Detener lectura' : 'Escuchar en voz alta'}
            </button>
          </div>
        </div>

        <div className="review-grid-3">
          <label className={`check-glass-tile ${project.reviewChecks.readAloud ? 'done' : ''}`}>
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

          <label
            className={`check-glass-tile ${project.reviewChecks.spellingChecked ? 'done' : ''}`}
          >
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

          <label className={`check-glass-tile ${project.reviewChecks.clearVoice ? 'done' : ''}`}>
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
          <div className="review-tips-strip">
            {diagnostics.items
              .filter((i) => i.severity !== 'logro')
              .slice(0, 3)
              .map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="btn-glass-pill sm"
                  onClick={() => onGoToStage(item.stage, item.blockId)}
                >
                  <Sparkles size={13} /> {item.title}
                </button>
              ))}
          </div>
        ) : (
          <div className="toast-ok-pill">
            <CheckCircle2 size={15} /> Todas las verificaciones estructurales están completas.
          </div>
        )}
      </div>

      <ManuscriptPreview project={project} onChangeProject={onChangeProject} />
    </>
  );
};
