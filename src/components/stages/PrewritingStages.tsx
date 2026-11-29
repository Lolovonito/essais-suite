import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Layers, Plus, Trash2, Wand2 } from 'lucide-react';
import type {
  DiagnosticReport,
  EssayProject,
  FacetBlock,
  FacetKind,
  StageId,
  StudioCard,
} from '../../core/types.ts';
import { LogicMirrorPanel } from '../LogicMirrorPanel.tsx';
import { EmptyState } from '../ui/StateViews.tsx';
import { GROUP_META, STARTER_TOPICS } from './stageMeta.ts';

interface PrewritingStagesProps {
  stage: 1 | 3 | 4 | 5;
  project: EssayProject;
  diagnostics: DiagnosticReport;
  focusedBlockId: string | null;
  onGoToStage: (stage: StageId, blockId?: string) => void;
  onChangeProject: (updater: (prev: EssayProject) => EssayProject) => void;
  onCreateCard: (card: Omit<StudioCard, 'id'>) => void;
  onDeleteCard: (id: string) => void;
  onAddFacet: (kind?: FacetKind) => void;
  onMoveFacet: (index: number, delta: -1 | 1) => void;
}

export const PrewritingStages: React.FC<PrewritingStagesProps> = ({
  stage,
  project,
  diagnostics,
  focusedBlockId,
  onGoToStage,
  onChangeProject,
  onCreateCard,
  onDeleteCard,
  onAddFacet,
  onMoveFacet,
}) => {
  const [quickIdeaText, setQuickIdeaText] = useState('');
  const [quickIdeaGroup, setQuickIdeaGroup] = useState<FacetKind>('juicio_propio');

  const addQuickIdeaCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickIdeaText.trim()) return;
    onCreateCard({
      kind: 'semilla_propia',
      seedType: quickIdeaGroup === 'ejemplo_ilustrativo' ? 'ejemplo' : 'intuicion',
      title: quickIdeaText.trim().slice(0, 52),
      content: quickIdeaText.trim(),
      stance: 'respaldo',
      group: quickIdeaGroup,
    });
    setQuickIdeaText('');
  };

  const syncCardsToOutline = () => {
    onChangeProject((prev) => {
      const existingLinked = new Set(prev.facets.flatMap((f) => f.linkedCardIds));
      const newBlocks: FacetBlock[] = prev.cards
        .filter((c) => !existingLinked.has(c.id))
        .map((c, idx) => ({
          id: `facet-${Date.now()}-${idx}`,
          title: c.title,
          kind: c.group,
          planNote: c.content.slice(0, 120),
          content: '',
          linkedCardIds: [c.id],
          citedSourceIds: c.sourceId ? [c.sourceId] : [],
          reconnectsToTheme: true,
        }));
      return {
        ...prev,
        facets: newBlocks.length > 0 ? [...prev.facets, ...newBlocks] : prev.facets,
      };
    });
    onGoToStage(5);
  };

  if (stage === 1) {
    return (
      <div className="glass-card card-pad stack-md">
        <div className="stack-xs">
          <span className="mini-heading">Sugerencias de partida (haz clic para probar una):</span>
          <div className="starter-chips-wrap">
            {STARTER_TOPICS.map((st) => (
              <button
                key={st.topic}
                type="button"
                className="starter-pill"
                onClick={() =>
                  onChangeProject((p) => ({
                    ...p,
                    etapa1: {
                      ...p.etapa1,
                      generalTopic: st.topic,
                      initialProblem: st.problem,
                    },
                  }))
                }
              >
                {st.topic}
              </button>
            ))}
          </div>
        </div>

        <div className="two-col-spacious">
          <label className="clean-field">
            <span>1. Tema general de interés</span>
            <input
              type="text"
              placeholder="Ej. Los videojuegos, el uso del celular, el agua en tu ciudad..."
              value={project.etapa1.generalTopic}
              onChange={(e) =>
                onChangeProject((p) => ({
                  ...p,
                  etapa1: { ...p.etapa1, generalTopic: e.target.value },
                }))
              }
            />
          </label>

          <label className="clean-field highlight">
            <span>2. Pregunta o problema a discutir *</span>
            <input
              type="text"
              placeholder="Ej. ¿Los videojuegos nos aíslan o nos ayudan a convivir?"
              value={project.etapa1.initialProblem}
              onChange={(e) =>
                onChangeProject((p) => ({
                  ...p,
                  etapa1: { ...p.etapa1, initialProblem: e.target.value },
                }))
              }
            />
          </label>
        </div>

        <label className="clean-field">
          <span>3. ¿Por qué elegiste esta pregunta?</span>
          <textarea
            rows={3}
            placeholder="Anota en dos o tres líneas por qué este tema te genera curiosidad o debate..."
            value={project.etapa1.whyItMatters}
            onChange={(e) =>
              onChangeProject((p) => ({
                ...p,
                etapa1: { ...p.etapa1, whyItMatters: e.target.value },
              }))
            }
          />
        </label>
      </div>
    );
  }

  if (stage === 3) {
    return (
      <>
        <div className="two-col-spacious">
          <div className="glass-card card-pad stack-sm">
            <span className="kicker-chip">Punto de partida (Etapa I)</span>
            <h3 className="card-h3">
              {project.etapa1.initialProblem || 'Aún sin pregunta inicial'}
            </h3>
            <p className="muted-sm">
              {project.etapa1.whyItMatters || 'Puedes volver a la Etapa I si quieres anotar tu motivación.'}
            </p>
          </div>

          <div className="glass-card card-pad stack-sm">
            <span className="kicker-chip">Hallazgos reunidos (Etapa II)</span>
            <h3 className="card-h3 mono-num">
              {project.sources.length} lectura(s) · {project.cards.length} ficha(s)
            </h3>
            <ul className="compact-findings-list">
              {project.cards.slice(0, 3).map((c) => (
                <li key={c.id}>
                  <strong>{c.title}:</strong> {c.content.slice(0, 92)}
                  {c.content.length > 92 ? '…' : ''}
                </li>
              ))}
              {project.cards.length === 0 && (
                <li className="muted-sm">Todavía no guardas fichas en la Etapa II.</li>
              )}
            </ul>
          </div>
        </div>

        <div className="glass-card card-pad stack-md">
          <label className="clean-field">
            <span>1. ¿Qué cambió o se precisó después de consultar tus fuentes?</span>
            <textarea
              rows={2}
              placeholder="Ej. Al revisar estudios reales descubrí que importa tanto el tipo de juego como las horas dedicadas..."
              value={project.etapa3.reflectionAfterResearch}
              onChange={(e) =>
                onChangeProject((p) => ({
                  ...p,
                  etapa3: { ...p.etapa3, reflectionAfterResearch: e.target.value },
                }))
              }
            />
          </label>

          <div className="two-col-spacious">
            <label className="clean-field highlight">
              <span>2. Pregunta definitiva del ensayo *</span>
              <textarea
                rows={2}
                placeholder="Escribe aquí la versión refinada de tu pregunta..."
                value={project.etapa3.refinedProblem}
                onChange={(e) =>
                  onChangeProject((p) => ({
                    ...p,
                    etapa3: { ...p.etapa3, refinedProblem: e.target.value },
                  }))
                }
              />
            </label>

            <label className="clean-field highlight">
              <span>3. Tu postura personal (tesis o idea eje) *</span>
              <textarea
                rows={2}
                placeholder="Resume en una frase clara qué defiendes o propones..."
                value={project.etapa3.personalPosture}
                onChange={(e) =>
                  onChangeProject((p) => ({
                    ...p,
                    etapa3: { ...p.etapa3, personalPosture: e.target.value },
                  }))
                }
              />
            </label>
          </div>
        </div>
      </>
    );
  }

  if (stage === 4) {
    return (
      <div className="stage4-grid">
        <div className="glass-card card-pad stack-md">
          <div>
            <span className="kicker-chip">Clasificación de fichas</span>
            <h3 className="card-h3">¿Qué papel cumple cada idea en tu argumento?</h3>
            <p className="muted-sm">
              Cambia el rol de cada ficha y observa cómo se reorganiza el mapa en tiempo real.
            </p>
          </div>

          <form className="quick-idea-bar" onSubmit={addQuickIdeaCard}>
            <select
              value={quickIdeaGroup}
              onChange={(e) => setQuickIdeaGroup(e.target.value as FacetKind)}
            >
              {GROUP_META.map((g) => (
                <option key={g.kind} value={g.kind}>
                  {g.label}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Anota otra idea, argumento o ejemplo concreto..."
              value={quickIdeaText}
              onChange={(e) => setQuickIdeaText(e.target.value)}
            />
            <button type="submit" className="btn-liquid-primary sm">
              <Plus size={15} /> Sumar
            </button>
          </form>

          {project.cards.length === 0 ? (
            <EmptyState
              icon={<Layers size={18} />}
              title="Sin fichas para organizar todavía"
              description="Agrega una idea arriba o regresa a la Etapa II para crear fichas desde tus lecturas."
              actionLabel="Ir a Etapa II (Fuentes)"
              onAction={() => onGoToStage(2)}
            />
          ) : (
            <div className="stack-sm">
              {project.cards.map((card) => (
                <div key={card.id} className="glass-mini-card stack-xs">
                  <div className="row-between">
                    <strong>{card.title}</strong>
                    <button
                      type="button"
                      className="btn-icon-glass danger"
                      onClick={() => onDeleteCard(card.id)}
                      aria-label="Eliminar ficha"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                  <p className="mini-card-body">{card.content}</p>
                  <div className="group-chip-selector">
                    {GROUP_META.map((g) => (
                      <button
                        key={g.kind}
                        type="button"
                        className={card.group === g.kind ? 'group-pill active' : 'group-pill'}
                        onClick={() =>
                          onChangeProject((p) => ({
                            ...p,
                            cards: p.cards.map((c) =>
                              c.id === card.id ? { ...c, group: g.kind } : c
                            ),
                          }))
                        }
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          <button type="button" className="btn-glass-pill" onClick={syncCardsToOutline}>
            <Wand2 size={15} /> Llevar fichas al esqueleto (Etapa V)
          </button>
        </div>

        <LogicMirrorPanel
          layout="stage"
          project={project}
          diagnostics={diagnostics}
          focusedBlockId={focusedBlockId}
          onJumpToStage={onGoToStage}
        />
      </div>
    );
  }

  // Etapa V: Planeación
  return (
    <>
      <div className="glass-card card-pad stack-md">
        <div className="row-between wrap-row">
          <h3 className="card-h3">1. Orden de exposición</h3>
          <label className="apa-toggle-pill">
            <input
              type="checkbox"
              checked={project.meta.useApaBibliography}
              onChange={(e) =>
                onChangeProject((p) => ({
                  ...p,
                  meta: { ...p.meta, useApaBibliography: e.target.checked },
                }))
              }
            />
            <span>Incluir citas y Referencias APA 7</span>
          </label>
        </div>

        <div className="two-col-spacious">
          <button
            type="button"
            className={`style-choice-card ${project.meta.logic === 'deductivo' ? 'selected' : ''}`}
            onClick={() =>
              onChangeProject((p) => ({ ...p, meta: { ...p.meta, logic: 'deductivo' } }))
            }
          >
            <div>
              <strong>Directo al punto (Orden deductivo)</strong>
              <p>Presentas tu postura desde el Inicio y luego la desarrollas con razones y ejemplos.</p>
            </div>
          </button>

          <button
            type="button"
            className={`style-choice-card ${project.meta.logic === 'inductivo' ? 'selected' : ''}`}
            onClick={() =>
              onChangeProject((p) => ({ ...p, meta: { ...p.meta, logic: 'inductivo' } }))
            }
          >
            <div>
              <strong>Como detective (Orden inductivo)</strong>
              <p>Recorres casos, ejemplos y lecturas paso a paso para revelar tu conclusión al final.</p>
            </div>
          </button>
        </div>
      </div>

      <div className="glass-card card-pad stack-md">
        <h3 className="card-h3">2. Esqueleto del ensayo (Inicio → Desarrollo → Cierre)</h3>

        <label className="clean-field">
          <span>Título tentativo</span>
          <input
            type="text"
            placeholder="Escribe un título conciso que invite a leer..."
            value={project.meta.title}
            onChange={(e) =>
              onChangeProject((p) => ({ ...p, meta: { ...p.meta, title: e.target.value } }))
            }
          />
        </label>

        <label className="clean-field">
          <span>Plan del Inicio (¿cómo abrirás la conversación?)</span>
          <input
            type="text"
            placeholder="Ej. Arrancar con una escena cotidiana y lanzar la pregunta guía..."
            value={project.intro.planHook}
            onChange={(e) =>
              onChangeProject((p) => ({ ...p, intro: { ...p.intro, planHook: e.target.value } }))
            }
          />
        </label>

        <div className="stack-sm">
          <div className="row-between wrap-row">
            <span className="mini-heading">Secuencia de párrafos del Desarrollo</span>
            <div className="row-end wrap-row">
              <button
                type="button"
                className="btn-glass-pill sm"
                onClick={() => onAddFacet('juicio_propio')}
              >
                <Plus size={13} /> Opinión
              </button>
              <button
                type="button"
                className="btn-glass-pill sm"
                onClick={() => onAddFacet('ejemplo_ilustrativo')}
              >
                <Plus size={13} /> Ejemplo
              </button>
              <button
                type="button"
                className="btn-glass-pill sm"
                onClick={() => onAddFacet('confrontacion_autores')}
              >
                <Plus size={13} /> Lectura
              </button>
            </div>
          </div>

          {project.facets.map((f, idx) => (
            <div key={f.id} className="skeleton-row-glass">
              <span className="num-bubble mono-num">{idx + 1}</span>
              <div className="skeleton-row-inputs">
                <input
                  type="text"
                  className="skeleton-title-in"
                  placeholder="Idea principal de este párrafo..."
                  value={f.title}
                  onChange={(e) =>
                    onChangeProject((p) => ({
                      ...p,
                      facets: p.facets.map((x) =>
                        x.id === f.id ? { ...x, title: e.target.value } : x
                      ),
                    }))
                  }
                />
                <input
                  type="text"
                  className="skeleton-note-in"
                  placeholder="Nota breve: ¿qué ejemplo o lectura respalda esta idea?"
                  value={f.planNote}
                  onChange={(e) =>
                    onChangeProject((p) => ({
                      ...p,
                      facets: p.facets.map((x) =>
                        x.id === f.id ? { ...x, planNote: e.target.value } : x
                      ),
                    }))
                  }
                />
              </div>
              <select
                className="skeleton-kind-sel"
                value={f.kind}
                onChange={(e) =>
                  onChangeProject((p) => ({
                    ...p,
                    facets: p.facets.map((x) =>
                      x.id === f.id ? { ...x, kind: e.target.value as FacetKind } : x
                    ),
                  }))
                }
              >
                {GROUP_META.map((g) => (
                  <option key={g.kind} value={g.kind}>
                    {g.label}
                  </option>
                ))}
              </select>
              <div className="row-end">
                <button
                  type="button"
                  className="btn-icon-glass"
                  disabled={idx === 0}
                  onClick={() => onMoveFacet(idx, -1)}
                  title="Subir"
                >
                  <ArrowUp size={13} />
                </button>
                <button
                  type="button"
                  className="btn-icon-glass"
                  disabled={idx === project.facets.length - 1}
                  onClick={() => onMoveFacet(idx, 1)}
                  title="Bajar"
                >
                  <ArrowDown size={13} />
                </button>
                {project.facets.length > 1 && (
                  <button
                    type="button"
                    className="btn-icon-glass danger"
                    onClick={() =>
                      onChangeProject((p) => ({
                        ...p,
                        facets: p.facets.filter((x) => x.id !== f.id),
                      }))
                    }
                    title="Eliminar párrafo"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="two-col-spacious">
          <label className="clean-field">
            <span>Plan del Cierre (conclusión principal)</span>
            <input
              type="text"
              placeholder="¿Con qué síntesis quieres que se quede el lector?"
              value={project.conclusion.planSynthesis}
              onChange={(e) =>
                onChangeProject((p) => ({
                  ...p,
                  conclusion: { ...p.conclusion, planSynthesis: e.target.value },
                }))
              }
            />
          </label>

          <label className="clean-field">
            <span>Pregunta abierta final para el lector</span>
            <input
              type="text"
              placeholder="Ej. ¿Qué pasaría si probáramos...?"
              value={project.conclusion.readerQuestion}
              onChange={(e) =>
                onChangeProject((p) => ({
                  ...p,
                  conclusion: { ...p.conclusion, readerQuestion: e.target.value },
                }))
              }
            />
          </label>
        </div>
      </div>
    </>
  );
};
