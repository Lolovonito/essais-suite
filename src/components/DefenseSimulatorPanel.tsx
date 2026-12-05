import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  Compass,
  Crown,
  GraduationCap,
  Loader2,
  Lock,
  RefreshCw,
} from 'lucide-react';
import { canUseProDefenseSimulator, type LicenseState } from '../config/planConfig.ts';
import type {
  DefenseQuestionCategory,
  DefenseQuestionItem,
  EssayProject,
  StageId,
} from '../core/types.ts';
import {
  addDefenseQuestionToChecklist,
  buildDefenseInputFromProject,
  buildLocalDefenseSimulationFallback,
  simulateDefenseQuestions,
} from '../services/ai/defenseSimulatorService.ts';

interface DefenseSimulatorPanelProps {
  project: EssayProject;
  license?: LicenseState;
  canUseAi?: boolean;
  isReadOnly?: boolean;
  onOpenPlans?: () => void;
  onGoToStage: (stage: StageId, blockId?: string) => void;
  onChangeProject: (updater: (prev: EssayProject) => EssayProject) => void;
  onNotify: (msg: string, opts?: { tone?: 'info' | 'error' }) => void;
}

const CATEGORY_TAG_CLASS: Record<DefenseQuestionCategory, string> = {
  'Hueco argumentativo': 'tag-error',
  'Metodología / Evidencia': 'tag-source',
  'Defensa oral': 'tag-opinion',
  'Rúbrica': 'tag-curiosity',
};

export const DefenseSimulatorPanel: React.FC<DefenseSimulatorPanelProps> = ({
  project,
  license,
  canUseAi = true,
  isReadOnly = false,
  onOpenPlans,
  onGoToStage,
  onChangeProject,
  onNotify,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(Boolean(project.defenseSimulation?.questions.length));

  const allowed = license ? canUseProDefenseSimulator(license) : canUseAi;
  const simulation = project.defenseSimulation ?? null;
  const feedbackList = project.advisorFeedback ?? [];

  const isQuestionSaved = (q: DefenseQuestionItem) =>
    feedbackList.some(
      (f) =>
        f.id === `defense-${q.id}` ||
        (f.source === 'defense_simulator' && f.observation === q.question)
    );

  const handleRunSimulation = async () => {
    const input = buildDefenseInputFromProject(project);
    if (!input.documentText.trim()) {
      onNotify('Redacta o importa texto en tu documento antes de simular preguntas de sinodales.', {
        tone: 'error',
      });
      return;
    }

    setLoading(true);
    setError(null);
    setExpanded(true);
    try {
      const report = await simulateDefenseQuestions(input, { license });
      onChangeProject((prev) => ({
        ...prev,
        defenseSimulation: report,
      }));
      onNotify(
        `Simulación lista: ${report.questions.length} preguntas del docente / sinodales.`
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No pudimos generar las preguntas de defensa en este momento.';
      setError(msg);
      onNotify(msg, { tone: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleUseLocalFallback = () => {
    const input = buildDefenseInputFromProject(project);
    const report = buildLocalDefenseSimulationFallback(
      input,
      'Preguntas generadas en modo local sin conexión al proveedor de IA.'
    );
    setError(null);
    setExpanded(true);
    onChangeProject((prev) => ({
      ...prev,
      defenseSimulation: report,
    }));
    onNotify('Se generaron 6 preguntas de defensa con el motor local.');
  };

  const handleSaveToChecklist = (q: DefenseQuestionItem) => {
    if (isReadOnly) return;
    onChangeProject((prev) => ({
      ...prev,
      advisorFeedback: addDefenseQuestionToChecklist(prev.advisorFeedback ?? [], q),
    }));
    onNotify('Punto débil guardado como tarea en el checklist de Etapa VII.');
  };

  if (!allowed) {
    return (
      <section
        className="surface-well stack-md no-print"
        aria-label="Simulador de preguntas del docente y sinodales (Pro)"
      >
        <div className="row-between wrap-row">
          <div className="row-actions-compact">
            <span className="paywall-icon-frame" aria-hidden="true">
              <Lock size={15} strokeWidth={1.6} />
            </span>
            <div className="stack-xs">
              <div className="row-actions-compact">
                <h2 className="section-heading">Simulador de sinodales</h2>
                <span className="doc-pro-badge">
                  <Crown size={10} strokeWidth={1.8} aria-hidden="true" /> Pro
                </span>
              </div>
              <span className="muted-xs">
                Anticipa entre 5 y 8 preguntas críticas de tu docente o sínodo según tu tipo de trabajo y rúbrica. Disponible en el Plan Pro / Premium.
              </span>
            </div>
          </div>
        </div>
        {onOpenPlans && (
          <div className="row-end">
            <button type="button" className="btn-primary sm" onClick={onOpenPlans}>
              <span>Ver planes y licencias</span>
              <ArrowRight size={14} strokeWidth={1.6} aria-hidden="true" />
            </button>
          </div>
        )}
      </section>
    );
  }

  return (
    <section
      className="surface-well stack-md no-print"
      aria-label="Simulador de preguntas del docente y sinodales"
    >
      <div className="row-between wrap-row">
        <div className="row-actions-compact">
          <GraduationCap size={15} strokeWidth={1.6} aria-hidden="true" />
          <h2 className="section-heading">Simulador de sinodales</h2>
          <span className="doc-pro-badge">
            <Crown size={10} strokeWidth={1.8} aria-hidden="true" /> Pro
          </span>
        </div>
        {simulation && (
          <button
            type="button"
            className="action-outline sm"
            aria-expanded={expanded}
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? 'Ocultar' : `Ver (${simulation.questions.length})`}
          </button>
        )}
      </div>

      <p className="muted-xs">
        Pon a prueba la solidez de tu manuscrito con 5 a 8 preguntas exigentes clasificadas por hueco argumentativo, metodología, defensa oral y rúbrica.
      </p>

      <div className="row-actions-compact">
        <button
          type="button"
          className="btn-primary sm full-w"
          disabled={loading || isReadOnly}
          onClick={handleRunSimulation}
        >
          {loading ? (
            <>
              <Loader2 size={14} strokeWidth={1.6} className="spin-icon" aria-hidden="true" />
              <span>Formulando preguntas críticas…</span>
            </>
          ) : (
            <>
              {simulation ? (
                <RefreshCw size={14} strokeWidth={1.6} aria-hidden="true" />
              ) : (
                <GraduationCap size={14} strokeWidth={1.6} aria-hidden="true" />
              )}
              <span>
                {simulation
                  ? 'Regenerar preguntas del docente / sinodales'
                  : 'Simular preguntas del docente / sinodales'}
              </span>
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="stack-xs" role="alert">
          <div className="editorial-note tone-warning">
            <AlertTriangle size={15} strokeWidth={1.6} aria-hidden="true" />
            <span>{error}</span>
          </div>
          {!isReadOnly && (
            <div className="row-end">
              <button
                type="button"
                className="action-outline sm"
                onClick={handleUseLocalFallback}
              >
                Usar preguntas críticas locales
              </button>
            </div>
          )}
        </div>
      )}

      {simulation && expanded && (
        <div className="stack-sm">
          {simulation.notice && (
            <div className="editorial-note" role="status">
              <span>{simulation.notice}</span>
            </div>
          )}

          <div className="defense-cards-stack">
            {simulation.questions.map((item, idx) => {
              const saved = isQuestionSaved(item);
              const tagClass = CATEGORY_TAG_CLASS[item.category] ?? 'tag-opinion';
              return (
                <article key={item.id} className="defense-card">
                  <div className="row-between wrap-row">
                    <span className={`role-tag ${tagClass}`}>{item.category}</span>
                    <span className="muted-xs mono-num">
                      P{idx + 1} · {item.sectionRef}
                    </span>
                  </div>

                  <p className="defense-question-text">{item.question}</p>

                  <p className="defense-hint-text">
                    <strong>Cómo defenderlo:</strong> {item.defenseHint}
                  </p>

                  <div className="row-actions-compact">
                    {!isReadOnly && (
                      <button
                        type="button"
                        className={
                          saved ? 'action-outline sm' : 'action-outline sm tone-accent'
                        }
                        disabled={saved}
                        onClick={() => handleSaveToChecklist(item)}
                      >
                        {saved ? (
                          <>
                            <BookmarkCheck size={13} strokeWidth={1.6} aria-hidden="true" />{' '}
                            Guardada en checklist
                          </>
                        ) : (
                          <>
                            <BookmarkPlus size={13} strokeWidth={1.6} aria-hidden="true" />{' '}
                            Guardar en checklist
                          </>
                        )}
                      </button>
                    )}
                    {item.blockId && (
                      <button
                        type="button"
                        className="action-outline sm"
                        onClick={() => onGoToStage(6, item.blockId)}
                      >
                        <Compass size={13} strokeWidth={1.6} aria-hidden="true" /> Ir al apartado
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
