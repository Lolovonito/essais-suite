import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Compass, Volume2, VolumeX } from 'lucide-react';
import type { DiagnosticReport, EssayProject, StageId } from '../../core/types.ts';
import { runVoiceAudit } from '../../services/auditor/voiceAuditor.ts';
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

  const voiceAudit = useMemo(() => runVoiceAudit(project), [project]);
  const totalAuditNotices =
    voiceAudit.cliches.length +
    voiceAudit.burstiness.filter((b) => b.isMonotonous).length +
    voiceAudit.matches.filter((m) => m.status === 'possible_copy').length;
  const uncheckedCount =
    Number(!project.reviewChecks.readAloud) +
    Number(!project.reviewChecks.spellingChecked) +
    Number(!project.reviewChecks.clearVoice);
  const structuralIssues = diagnostics.items.filter((i) => i.severity !== 'logro');
  const allReady = structuralIssues.length === 0 && uncheckedCount === 0 && totalAuditNotices === 0;

  return (
    <div className="review-2col">
      <div className="review-rail no-print">
        <section className="surface-well stack-md" aria-label="Control de calidad final">
          <div className="stack-sm">
            <h2 className="section-heading">Revisión final antes de entregar</h2>
            <div className="row-between wrap-row">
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
                className={speaking ? 'action-outline sm tone-accent' : 'action-outline sm'}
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
                  <VolumeX size={15} strokeWidth={1.5} aria-hidden="true" />
                ) : (
                  <Volume2 size={15} strokeWidth={1.5} aria-hidden="true" />
                )}
                {speaking ? 'Detener' : 'Escuchar ensayo'}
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

          {allReady ? (
            <div className="status-pill-ok" role="status">
              <CheckCircle2 size={15} strokeWidth={1.6} aria-hidden="true" /> Listo para entregar en formato APA 7.
            </div>
          ) : (
            <div className="stack-xs">
              <div className="status-pill-pending" role="status">
                <AlertTriangle size={15} strokeWidth={1.6} aria-hidden="true" />
                <span>
                  {[
                    uncheckedCount > 0
                      ? `${uncheckedCount} ${uncheckedCount === 1 ? 'casilla pendiente' : 'casillas pendientes'}`
                      : null,
                    totalAuditNotices > 0
                      ? `${totalAuditNotices} ${totalAuditNotices === 1 ? 'aviso del auditor' : 'avisos del auditor'}`
                      : null,
                    structuralIssues.length > 0
                      ? `${structuralIssues.length} ${structuralIssues.length === 1 ? 'ajuste estructural' : 'ajustes estructurales'}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </div>
              {structuralIssues.length > 0 && (
                <div className="chip-row">
                  {structuralIssues.slice(0, 3).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="action-outline sm"
                      onClick={() => onGoToStage(item.stage, item.blockId)}
                    >
                      <Compass size={14} strokeWidth={1.5} aria-hidden="true" /> {item.title}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        <VoiceAuditorPanel
          project={project}
          onChangeProject={onChangeProject}
          onGoToStage={onGoToStage}
          defaultOpen={false}
        />
      </div>

      <div className="review-manuscript">
        <ManuscriptPreview
          project={project}
          onChangeProject={onChangeProject}
          onNotify={onNotify}
        />
      </div>
    </div>
  );
};
