import React, { useState } from 'react';
import { ArrowDown, ArrowUp, ClipboardCheck, Layers, Plus, Sparkles, Trash2, Wand2 } from 'lucide-react';
import { DOCUMENT_TYPE_META } from '../../core/sampleProject.ts';
import type {
  DiagnosticReport,
  EssayProject,
  FacetBlock,
  FacetKind,
  StageId,
  StudioCard,
} from '../../core/types.ts';
import { analyzeAdvisorGuidelines } from '../../services/ai/academicAi.ts';
import { DiagramTableStudio } from '../DiagramTableStudio.tsx';
import { LogicMirrorPanel } from '../LogicMirrorPanel.tsx';
import { EmptyState } from '../ui/StateViews.tsx';
import { GROUP_META, STARTER_TOPICS } from './stageMeta.ts';

interface PrewritingStagesProps {
  stage: 1 | 3 | 4 | 5;
  project: EssayProject;
  diagnostics: DiagnosticReport;
  focusedBlockId: string | null;
  canUseAi?: boolean;
  isReadOnly?: boolean;
  onGoToStage: (stage: StageId, blockId?: string) => void;
  onChangeProject: (updater: (prev: EssayProject) => EssayProject) => void;
  onCreateCard: (card: Omit<StudioCard, 'id'>) => void;
  onDeleteCard: (id: string) => void;
  onAddFacet: (kind?: FacetKind) => void;
  onMoveFacet: (index: number, delta: -1 | 1) => void;
  onDeleteFacet: (facetId: string) => void;
}

export const PrewritingStages: React.FC<PrewritingStagesProps> = ({
  stage,
  project,
  diagnostics,
  focusedBlockId,
  canUseAi = true,
  isReadOnly = false,
  onGoToStage,
  onChangeProject,
  onCreateCard,
  onDeleteCard,
  onAddFacet,
  onMoveFacet,
  onDeleteFacet,
}) => {
  const [quickIdeaText, setQuickIdeaText] = useState('');
  const [quickIdeaGroup, setQuickIdeaGroup] = useState<FacetKind>('juicio_propio');
  const [showRubricCard, setShowRubricCard] = useState(Boolean(project.advisorGuidelines));
  const [rubricInput, setRubricInput] = useState(project.advisorGuidelines?.rawInstructions ?? '');
  const [analyzingRubric, setAnalyzingRubric] = useState(false);
  const [rubricNotice, setRubricNotice] = useState<string | null>(null);
  const [rubricError, setRubricError] = useState<string | null>(null);

  const docSpec =
    DOCUMENT_TYPE_META[project.meta.documentType ?? 'ensayo'] ?? DOCUMENT_TYPE_META.ensayo;

  const handleAnalyzeRubric = async () => {
    if (!canUseAi || isReadOnly || !rubricInput.trim()) return;
    setAnalyzingRubric(true);
    setRubricError(null);
    setRubricNotice(null);
    try {
      const res = await analyzeAdvisorGuidelines(rubricInput);
      onChangeProject((prev) => ({
        ...prev,
        advisorGuidelines: res.guidelines,
      }));
      if (res.notice) setRubricNotice(res.notice);
    } catch (err) {
      setRubricError(
        err instanceof Error ? err.message : 'No fue posible analizar las indicaciones del docente.'
      );
    } finally {
      setAnalyzingRubric(false);
    }
  };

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
      <>
      <div className="surface-sheet stack-md">
        <div className="stack-xs">
          <span className="meta-label">Sugerencias de partida (haz clic para probar una):</span>
          <div className="chip-row">
            {STARTER_TOPICS.map((st) => (
              <button
                key={st.topic}
                type="button"
                className="chip-option"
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
            <span className="field-label">1. Tema general de interés</span>
            <input
              className="app-input"
              type="text"
              placeholder="Ej. Los videojuegos, el uso del celular, el agua en tu ciudad…"
              value={project.etapa1.generalTopic}
              onChange={(e) =>
                onChangeProject((p) => ({
                  ...p,
                  etapa1: { ...p.etapa1, generalTopic: e.target.value },
                }))
              }
            />
            <span className="field-helper" />
          </label>

          <label className="clean-field highlight">
            <span className="field-label">2. {docSpec.problemLabel} (obligatorio)</span>
            <input
              className="app-input"
              type="text"
              aria-required="true"
              placeholder="Ej. ¿Los videojuegos nos aíslan o nos ayudan a convivir?"
              value={project.etapa1.initialProblem}
              onChange={(e) =>
                onChangeProject((p) => ({
                  ...p,
                  etapa1: { ...p.etapa1, initialProblem: e.target.value },
                }))
              }
            />
            <span className="field-helper">Formúlala de modo que admita distintos argumentos.</span>
          </label>
        </div>

        <label className="clean-field">
          <span className="field-label">3. ¿Por qué elegiste esta pregunta?</span>
          <textarea
            className="app-textarea"
            rows={3}
            placeholder="Anota en dos o tres líneas por qué este tema te genera curiosidad o debate…"
            value={project.etapa1.whyItMatters}
            onChange={(e) =>
              onChangeProject((p) => ({
                ...p,
                etapa1: { ...p.etapa1, whyItMatters: e.target.value },
              }))
            }
          />
          <span className="field-helper" />
        </label>
      </div>

      <section className="surface-well stack-md" aria-label="Indicaciones del docente y rúbrica">
        <div className="row-between wrap-row">
          <div className="row-actions-compact">
            <ClipboardCheck size={16} strokeWidth={1.6} aria-hidden="true" />
            <h2 className="section-heading">Indicaciones del docente / Rúbrica</h2>
            <span className="role-tag tag-opinion">Premium</span>
          </div>
          <button
            type="button"
            className="action-outline sm"
            aria-expanded={showRubricCard}
            onClick={() => setShowRubricCard((v) => !v)}
          >
            {showRubricCard ? 'Ocultar rúbrica' : 'Configurar rúbrica'}
          </button>
        </div>

        {showRubricCard && (
          <div className="stack-md">
            <p className="muted-sm">
              Pega la consigna o rúbrica de tu profesor. Essais extraerá extensión, secciones obligatorias, tono y reglas de citación para mantenerlas visibles durante las 7 etapas.
            </p>

            {!canUseAi || isReadOnly ? (
              <div className="editorial-note tone-warning">
                <span>
                  {isReadOnly
                    ? 'Modo solo lectura por licencia vencida. Puedes exportar tus archivos sin restricciones.'
                    : 'El análisis asistido de rúbricas forma parte del Plan Premium.'}
                </span>
              </div>
            ) : (
              <>
                <label className="clean-field">
                  <span className="field-label">Instrucciones o criterios del docente</span>
                  <textarea
                    className="app-textarea"
                    rows={4}
                    placeholder="Ej. Entregar un ensayo crítico de 1200 palabras con introducción, desarrollo, contraargumento, conclusión y al menos 4 fuentes en APA 7…"
                    value={rubricInput}
                    onChange={(e) => setRubricInput(e.target.value)}
                  />
                </label>
                <div className="row-end wrap-row">
                  <button
                    type="button"
                    className="btn-primary sm"
                    disabled={analyzingRubric || !rubricInput.trim()}
                    onClick={handleAnalyzeRubric}
                  >
                    <Sparkles size={14} strokeWidth={1.5} aria-hidden="true" />{' '}
                    {analyzingRubric ? 'Analizando criterios…' : 'Analizar indicaciones'}
                  </button>
                </div>
              </>
            )}

            {rubricError && (
              <div className="editorial-note tone-warning" role="alert">
                <span>{rubricError}</span>
              </div>
            )}

            {rubricNotice && (
              <div className="editorial-note" role="status">
                <span>{rubricNotice}</span>
              </div>
            )}

            {project.advisorGuidelines && (
              <div className="guidelines-summary-box">
                <div className="row-between wrap-row">
                  <strong className="auditor-block-name">Criterios extraídos para tu proyecto</strong>
                  {project.advisorGuidelines.wordCountTarget && (
                    <span className="role-tag tag-example mono-num">
                      Meta: {project.advisorGuidelines.wordCountTarget} palabras
                    </span>
                  )}
                </div>
                <p className="muted-sm">
                  <strong>Tono:</strong> {project.advisorGuidelines.tone}
                </p>
                <p className="muted-sm">
                  <strong>Citación:</strong> {project.advisorGuidelines.citationRules}
                </p>
                {project.advisorGuidelines.requiredSections.length > 0 && (
                  <div className="chip-row">
                    {project.advisorGuidelines.requiredSections.map((sec) => (
                      <span key={sec} className="role-tag tag-source">
                        {sec}
                      </span>
                    ))}
                  </div>
                )}
                {project.advisorGuidelines.keyConstraints.length > 0 && (
                  <ul className="guide-list">
                    {project.advisorGuidelines.keyConstraints.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}
      </section>
      </>
    );
  }

  if (stage === 3) {
    return (
      <>
        <div className="two-col-spacious">
          <section className="surface-well stack-xs" aria-label="Punto de partida">
            <h2 className="section-heading">Punto de partida (Etapa I)</h2>
            <p className="item-entry-title">
              {project.etapa1.initialProblem || 'Aún sin pregunta inicial'}
            </p>
            <p className="muted-sm">
              {project.etapa1.whyItMatters || 'Puedes volver a la Etapa I si quieres anotar tu motivación.'}
            </p>
          </section>

          <section className="surface-well stack-xs" aria-label="Hallazgos reunidos">
            <h2 className="section-heading">
              Hallazgos reunidos:{' '}
              <span className="mono-num">
                {project.sources.length} lectura(s) y {project.cards.length} ficha(s)
              </span>
            </h2>
            <ul className="guide-list">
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
          </section>
        </div>

        <div className="surface-sheet stack-md">
          <label className="clean-field">
            <span className="field-label">1. ¿Qué cambió o se precisó después de consultar tus fuentes?</span>
            <textarea
              className="app-textarea"
              rows={2}
              placeholder="Ej. Al revisar estudios reales descubrí que importa tanto el tipo de juego como las horas dedicadas…"
              value={project.etapa3.reflectionAfterResearch}
              onChange={(e) =>
                onChangeProject((p) => ({
                  ...p,
                  etapa3: { ...p.etapa3, reflectionAfterResearch: e.target.value },
                }))
              }
            />
            <span className="field-helper" />
          </label>

          <div className="two-col-spacious">
            <label className="clean-field highlight">
              <span className="field-label">2. {docSpec.problemLabel} definitiva (obligatorio)</span>
              <textarea
                className="app-textarea"
                rows={2}
                aria-required="true"
                placeholder="Escribe aquí la versión refinada de tu pregunta…"
                value={project.etapa3.refinedProblem}
                onChange={(e) =>
                  onChangeProject((p) => ({
                    ...p,
                    etapa3: { ...p.etapa3, refinedProblem: e.target.value },
                  }))
                }
              />
              <span className="field-helper" />
            </label>

            <label className="clean-field highlight">
              <span className="field-label">3. {docSpec.postureLabel} (obligatorio)</span>
              <textarea
                className="app-textarea"
                rows={2}
                aria-required="true"
                placeholder="Resume en una frase clara qué defiendes o propones…"
                value={project.etapa3.personalPosture}
                onChange={(e) =>
                  onChangeProject((p) => ({
                    ...p,
                    etapa3: { ...p.etapa3, personalPosture: e.target.value },
                  }))
                }
              />
              <span className="field-helper" />
            </label>
          </div>
        </div>
      </>
    );
  }

  if (stage === 4) {
    return (
      <>
        <div className="stage4-grid">
        <div className="surface-well stack-md">
          <div className="stack-xs">
            <h2 className="section-heading">¿Qué papel cumple cada idea en tu argumento?</h2>
            <p className="muted-sm">
              Cambia el rol de cada ficha y observa cómo se reorganiza el mapa en tiempo real.
            </p>
          </div>

          <form className="quick-idea-bar" onSubmit={addQuickIdeaCard}>
            <select
              className="app-select"
              aria-label="Rol de la nueva idea"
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
              className="app-input"
              type="text"
              aria-label="Anota una idea, argumento o ejemplo concreto"
              placeholder="Anota otra idea, argumento o ejemplo concreto…"
              value={quickIdeaText}
              onChange={(e) => setQuickIdeaText(e.target.value)}
            />
            <button type="submit" className="action-outline sm tone-accent">
              <Plus size={15} strokeWidth={1.5} aria-hidden="true" /> Sumar
            </button>
          </form>

          {project.cards.length === 0 ? (
            <EmptyState
              icon={<Layers size={20} strokeWidth={1.5} />}
              title="Sin fichas para organizar todavía"
              description="Agrega una idea arriba o regresa a la Etapa II para crear fichas desde tus lecturas."
              actionLabel="Ir a Etapa II"
              onAction={() => onGoToStage(2)}
            />
          ) : (
            <div className="stack-sm">
              {project.cards.map((card) => (
                <div key={card.id} className="item-entry">
                  <div className="row-between">
                    <h3 className="item-entry-title">{card.title}</h3>
                    <button
                      type="button"
                      className="icon-action sm danger"
                      onClick={() => onDeleteCard(card.id)}
                      aria-label={`Eliminar ficha ${card.title}`}
                    >
                      <Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />
                    </button>
                  </div>
                  <p className="item-entry-body">{card.content}</p>
                  <div className="chip-row" role="group" aria-label="Rol de esta ficha">
                    {GROUP_META.map((g) => (
                      <button
                        key={g.kind}
                        type="button"
                        aria-pressed={card.group === g.kind}
                        className={card.group === g.kind ? 'chip-option active' : 'chip-option'}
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

          <div>
            <button type="button" className="action-outline" onClick={syncCardsToOutline}>
              <Wand2 size={15} strokeWidth={1.5} aria-hidden="true" /> Pasar al esqueleto
            </button>
          </div>
        </div>

        <LogicMirrorPanel
          layout="stage"
          project={project}
          diagnostics={diagnostics}
          focusedBlockId={focusedBlockId}
          onJumpToStage={onGoToStage}
        />
        </div>
        <DiagramTableStudio
          project={project}
          onChangeProject={onChangeProject}
          defaultOpen={false}
        />
      </>
    );
  }

  // Stage V: Outline planning
  return (
    <>
      <section className="surface-well stack-md" aria-label="Orden de exposición">
        <div className="row-between wrap-row">
          <h2 className="section-heading">1. Orden de exposición</h2>
          <label className="toggle-pill">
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

        <div className="two-col-spacious" role="radiogroup" aria-label="Orden lógico del ensayo">
          <button
            type="button"
            role="radio"
            aria-checked={project.meta.logic === 'deductivo'}
            className={`choice-option ${project.meta.logic === 'deductivo' ? 'selected' : ''}`}
            onClick={() =>
              onChangeProject((p) => ({ ...p, meta: { ...p.meta, logic: 'deductivo' } }))
            }
          >
            <div>
              <span className="choice-option-title">Directo al punto (deductivo)</span>
              <span className="choice-option-desc">
                Presentas tu postura desde el Inicio y luego la desarrollas con razones y ejemplos.
              </span>
            </div>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={project.meta.logic === 'inductivo'}
            className={`choice-option ${project.meta.logic === 'inductivo' ? 'selected' : ''}`}
            onClick={() =>
              onChangeProject((p) => ({ ...p, meta: { ...p.meta, logic: 'inductivo' } }))
            }
          >
            <div>
              <span className="choice-option-title">Como detective (inductivo)</span>
              <span className="choice-option-desc">
                Recorres casos, ejemplos y lecturas paso a paso para revelar tu conclusión al final.
              </span>
            </div>
          </button>
        </div>
      </section>

      <section className="surface-well stack-md" aria-label="Esqueleto del documento">
        <h2 className="section-heading">
          2. Esqueleto del {docSpec.label.toLowerCase()} ({docSpec.introLabel}, {docSpec.bodyLabel} y {docSpec.conclusionLabel})
        </h2>

        <label className="clean-field">
          <span className="field-label">Título tentativo</span>
          <input
            className="app-input"
            type="text"
            placeholder="Escribe un título conciso que invite a leer…"
            value={project.meta.title}
            onChange={(e) =>
              onChangeProject((p) => ({ ...p, meta: { ...p.meta, title: e.target.value } }))
            }
          />
          <span className="field-helper" />
        </label>

        <label className="clean-field">
          <span className="field-label">Plan del Inicio (¿cómo abrirás la conversación?)</span>
          <input
            className="app-input"
            type="text"
            placeholder="Ej. Arrancar con una escena cotidiana y lanzar la pregunta guía…"
            value={project.intro.planHook}
            onChange={(e) =>
              onChangeProject((p) => ({ ...p, intro: { ...p.intro, planHook: e.target.value } }))
            }
          />
          <span className="field-helper" />
        </label>

        <div className="stack-sm">
          <div className="row-between wrap-row">
            <span className="meta-label">Secuencia de párrafos del Desarrollo</span>
            <div className="row-end wrap-row">
              <button
                type="button"
                className="action-outline sm"
                onClick={() => onAddFacet('juicio_propio')}
              >
                <Plus size={14} strokeWidth={1.5} aria-hidden="true" /> Opinión
              </button>
              <button
                type="button"
                className="action-outline sm"
                onClick={() => onAddFacet('ejemplo_ilustrativo')}
              >
                <Plus size={14} strokeWidth={1.5} aria-hidden="true" /> Ejemplo
              </button>
              <button
                type="button"
                className="action-outline sm"
                onClick={() => onAddFacet('confrontacion_autores')}
              >
                <Plus size={14} strokeWidth={1.5} aria-hidden="true" /> Lectura
              </button>
            </div>
          </div>

          {project.facets.map((f, idx) => (
            <div key={f.id} className="outline-row">
              <span className="num-badge mono-num" aria-hidden="true">
                {idx + 1}
              </span>
              <div className="outline-inputs">
                <input
                  type="text"
                  className="app-input outline-title-input"
                  aria-label={`Idea principal del párrafo ${idx + 1}`}
                  placeholder="Idea principal de este párrafo…"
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
                  className="app-input"
                  aria-label={`Nota de respaldo del párrafo ${idx + 1}`}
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
                className="app-select"
                aria-label={`Rol del párrafo ${idx + 1}`}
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
                  className="icon-action sm"
                  disabled={idx === 0}
                  onClick={() => onMoveFacet(idx, -1)}
                  aria-label={`Subir párrafo ${idx + 1}`}
                  title="Subir"
                >
                  <ArrowUp size={14} strokeWidth={1.5} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="icon-action sm"
                  disabled={idx === project.facets.length - 1}
                  onClick={() => onMoveFacet(idx, 1)}
                  aria-label={`Bajar párrafo ${idx + 1}`}
                  title="Bajar"
                >
                  <ArrowDown size={14} strokeWidth={1.5} aria-hidden="true" />
                </button>
                {project.facets.length > 1 && (
                  <button
                    type="button"
                    className="icon-action sm danger"
                    onClick={() => onDeleteFacet(f.id)}
                    aria-label={`Eliminar párrafo ${idx + 1}`}
                    title="Eliminar párrafo"
                  >
                    <Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="two-col-spacious">
          <label className="clean-field">
            <span className="field-label">Plan del Cierre (conclusión principal)</span>
            <input
              className="app-input"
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
            <span className="field-helper" />
          </label>

          <label className="clean-field">
            <span className="field-label">Pregunta abierta final para el lector</span>
            <input
              className="app-input"
              type="text"
              placeholder="Ej. ¿Qué pasaría si probáramos…?"
              value={project.conclusion.readerQuestion}
              onChange={(e) =>
                onChangeProject((p) => ({
                  ...p,
                  conclusion: { ...p.conclusion, readerQuestion: e.target.value },
                }))
              }
            />
            <span className="field-helper" />
          </label>
        </div>
      </section>

      <DiagramTableStudio
        project={project}
        onChangeProject={onChangeProject}
        defaultOpen={false}
      />
    </>
  );
};
