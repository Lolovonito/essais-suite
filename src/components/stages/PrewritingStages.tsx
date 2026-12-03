import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ClipboardCheck,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import {
  getDocumentProfile,
  getDocumentRoleList,
} from '../../config/documentProfiles.ts';
import {
  buildFacetsForDocumentType,
  buildSectionBlueprintsForDocType,
  getDocumentTypeSpec,
  getSuggestedSectionsForDocument,
} from '../../config/documentTypes.ts';
import type {
  DiagnosticReport,
  DocumentKind,
  EssayProject,
  FacetBlock,
  FacetKind,
  RubricSourceFile,
  StageId,
  StudioCard,
} from '../../core/types.ts';
import { analyzeAdvisorGuidelines } from '../../services/ai/academicAi.ts';
import { DiagramTableStudio } from '../DiagramTableStudio.tsx';
import { LogicMirrorPanel } from '../LogicMirrorPanel.tsx';
import { RubricDropzone } from '../RubricDropzone.tsx';
import { EmptyState } from '../ui/StateViews.tsx';

interface PrewritingStagesProps {
  stage: 1 | 3 | 4 | 5;
  project: EssayProject;
  diagnostics: DiagnosticReport;
  focusedBlockId: string | null;
  canUseAi?: boolean;
  canUploadRubric?: boolean;
  isReadOnly?: boolean;
  onRequestUpgrade?: (title: string, description: string) => void;
  onGoToStage: (stage: StageId, blockId?: string) => void;
  onChangeProject: (updater: (prev: EssayProject) => EssayProject) => void;
  onCreateCard: (card: Omit<StudioCard, 'id'>) => void;
  onDeleteCard: (id: string) => void;
  onAddFacet: (kind?: FacetKind) => void;
  onMoveFacet: (index: number, delta: -1 | 1) => void;
  onDeleteFacet: (facetId: string) => void;
  onNotify?: (msg: string, opts?: { tone?: 'info' | 'error' }) => void;
}

export const PrewritingStages: React.FC<PrewritingStagesProps> = ({
  stage,
  project,
  diagnostics,
  focusedBlockId,
  canUseAi = true,
  canUploadRubric = true,
  isReadOnly = false,
  onRequestUpgrade,
  onGoToStage,
  onChangeProject,
  onCreateCard,
  onDeleteCard,
  onAddFacet,
  onMoveFacet,
  onDeleteFacet,
  onNotify,
}) => {
  const [quickIdeaText, setQuickIdeaText] = useState('');
  const [quickIdeaGroup, setQuickIdeaGroup] = useState<FacetKind>('juicio_propio');
  const [showRubricCard, setShowRubricCard] = useState(
    Boolean(
      project.advisorGuidelines ||
        project.rubricFile ||
        project.meta.documentType === 'documento_formato'
    )
  );
  const [rubricInput, setRubricInput] = useState(
    project.advisorGuidelines?.rawInstructions ?? project.rubricFile?.extractedText ?? ''
  );
  const [analyzingRubric, setAnalyzingRubric] = useState(false);
  const [rubricNotice, setRubricNotice] = useState<string | null>(null);
  const [rubricError, setRubricError] = useState<string | null>(null);

  const docKind: DocumentKind = project.meta.documentType ?? 'ensayo';
  const docSpec = getDocumentTypeSpec(docKind);
  const docProfile = getDocumentProfile(docKind);
  const roleList = getDocumentRoleList(docKind, project.advisorGuidelines);

  useEffect(() => {
    setRubricInput(
      project.advisorGuidelines?.rawInstructions ?? project.rubricFile?.extractedText ?? ''
    );
    if (
      project.advisorGuidelines ||
      project.rubricFile ||
      project.meta.documentType === 'documento_formato'
    ) {
      setShowRubricCard(true);
    }
  }, [project.id, project.meta.documentType]);

  const runRubricAnalysis = async (rawText: string, uploadedFile?: RubricSourceFile) => {
    if (isReadOnly || !rawText.trim()) return;
    setAnalyzingRubric(true);
    setRubricError(null);
    setRubricNotice(null);
    try {
      const res = await analyzeAdvisorGuidelines(rawText, {
        forceLocal: !canUseAi,
        documentTypeLabel: docSpec.label,
      });
      onChangeProject((prev) => {
        const hasWrittenFacets = prev.facets.some((f) => f.content.trim().length > 0);
        const shouldAutoSyncFacets =
          prev.meta.documentType === 'documento_formato' && !hasWrittenFacets;
        return {
          ...prev,
          rubricFile: uploadedFile ?? prev.rubricFile,
          advisorGuidelines: res.guidelines,
          facets: shouldAutoSyncFacets
            ? buildFacetsForDocumentType('documento_formato', res.guidelines)
            : prev.facets,
        };
      });
      if (res.notice) setRubricNotice(res.notice);
      if (uploadedFile) {
        onNotify?.(`Rúbrica cargada y analizada: «${uploadedFile.sourceFileName}».`);
      }
    } catch (err) {
      setRubricError(
        err instanceof Error ? err.message : 'No fue posible analizar las indicaciones del docente.'
      );
    } finally {
      setAnalyzingRubric(false);
    }
  };

  const handleAnalyzeRubric = async () => {
    if (!canUploadRubric && !canUseAi) {
      onRequestUpgrade?.(
        'Análisis automático de rúbrica',
        'El análisis de rúbricas e indicaciones forma parte de los planes de paga e incluye extracción automática de secciones, extensión, tono y reglas APA 7.'
      );
      return;
    }
    await runRubricAnalysis(rubricInput);
  };

  const handleRubricFileParsed = async (parsed: RubricSourceFile) => {
    setRubricInput(parsed.extractedText);
    onChangeProject((prev) => ({
      ...prev,
      rubricFile: parsed,
    }));
    await runRubricAnalysis(parsed.extractedText, parsed);
  };

  const applySuggestedOutlineSections = () => {
    const blueprints = buildSectionBlueprintsForDocType(docKind, project.advisorGuidelines);
    let addedCount = 0;
    onChangeProject((prev) => {
      const existingTitles = new Set(prev.facets.map((f) => f.title.trim().toLowerCase()));
      const additions: FacetBlock[] = blueprints
        .filter((bp) => !existingTitles.has(bp.title.trim().toLowerCase()))
        .map((bp, idx) => ({
          id: `facet-${Date.now()}-${idx}`,
          title: bp.title,
          kind: bp.kind,
          planNote: bp.planNote,
          content: '',
          linkedCardIds: [],
          citedSourceIds: [],
          reconnectsToTheme: true,
        }));
      addedCount = additions.length;
      if (additions.length === 0) return prev;
      return {
        ...prev,
        facets: [...prev.facets, ...additions],
      };
    });
    if (addedCount > 0) {
      onNotify?.(`Se añadieron ${addedCount} sección(es) sugeridas al esqueleto.`);
    } else {
      onNotify?.('Todas las secciones sugeridas ya forman parte de tu esqueleto.');
    }
  };

  const addSingleSuggestedSection = (sectionTitle: string) => {
    const clean = sectionTitle.trim();
    if (!clean) return;
    const exists = project.facets.some((f) => f.title.trim().toLowerCase() === clean.toLowerCase());
    if (exists) {
      onNotify?.(`La sección «${clean}» ya está en tu esqueleto.`);
      return;
    }
    onChangeProject((prev) => ({
      ...prev,
      facets: [
        ...prev.facets,
        {
          id: `facet-${Date.now()}`,
          title: clean,
          kind: /marco|antecedente|discusi[oó]n|contraargumento/i.test(clean)
            ? 'confrontacion_autores'
            : /metodolog|resultado|evidencia|actividad|ejemplo/i.test(clean)
              ? 'ejemplo_ilustrativo'
              : 'juicio_propio',
          planNote: `Sección sugerida para ${docSpec.label}.`,
          content: '',
          linkedCardIds: [],
          citedSourceIds: [],
          reconnectsToTheme: true,
        },
      ],
    }));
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
            {docProfile.stage1.starterTopics.map((st) => (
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
            <span className="field-label">{docProfile.stage1.topicLabel}</span>
            <input
              className="app-input"
              type="text"
              placeholder={docProfile.stage1.topicPlaceholder}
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
            <span className="field-label">2. {docProfile.stage1.problemLabel} (obligatorio)</span>
            <input
              className="app-input"
              type="text"
              aria-required="true"
              placeholder={docProfile.stage1.problemPlaceholder}
              value={project.etapa1.initialProblem}
              onChange={(e) =>
                onChangeProject((p) => ({
                  ...p,
                  etapa1: { ...p.etapa1, initialProblem: e.target.value },
                }))
              }
            />
            <span className="field-helper">{docProfile.stage1.problemHelper}</span>
          </label>
        </div>

        <label className="clean-field">
          <span className="field-label">{docProfile.stage1.motivationLabel}</span>
          <textarea
            className="app-textarea"
            rows={3}
            placeholder={docProfile.stage1.motivationPlaceholder}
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
            <span className="doc-pro-badge">Pro</span>
          </div>
          <button
            type="button"
            className="action-outline sm"
            aria-expanded={showRubricCard}
            onClick={() => setShowRubricCard((v) => !v)}
          >
            {showRubricCard ? 'Ocultar rúbrica' : 'Subir o pegar rúbrica'}
          </button>
        </div>

        {showRubricCard && (
          <div className="stack-md">
            <p className="muted-sm">
              Sube la rúbrica, guía o plantilla del docente (<code>.pdf</code>, <code>.docx</code>, <code>.txt</code> o <code>.md</code>) o pega las indicaciones. Essais extraerá extensión, secciones obligatorias, tono y reglas APA 7 sin subir archivos pesados a la nube.
            </p>

            <RubricDropzone
              value={project.rubricFile ?? null}
              locked={!canUploadRubric}
              disabled={isReadOnly || analyzingRubric}
              onLockedClick={() =>
                onRequestUpgrade?.(
                  'Subida y análisis automático de rúbrica',
                  'La carga de archivos de rúbrica (.pdf, .docx, .txt, .md) forma parte de los planes de paga e incluye análisis automático de criterios y estructura APA 7 avanzada.'
                )
              }
              onParsed={handleRubricFileParsed}
              onClear={() =>
                onChangeProject((prev) => ({
                  ...prev,
                  rubricFile: undefined,
                }))
              }
            />

            {isReadOnly ? (
              <div className="editorial-note tone-warning">
                <span>
                  Modo solo lectura por licencia vencida. Puedes exportar tus archivos sin restricciones.
                </span>
              </div>
            ) : !canUploadRubric ? (
              <div className="editorial-note">
                <span>
                  En el plan gratuito puedes redactar tu ensayo en 7 etapas. Actualiza a un plan de paga para cargar archivos de rúbrica y configurar secciones automáticamente.
                </span>
              </div>
            ) : (
              <>
                <label className="clean-field">
                  <span className="field-label">Instrucciones o texto extraído de la rúbrica</span>
                  <textarea
                    className="app-textarea"
                    rows={4}
                    placeholder={docProfile.stage1.rubricPlaceholder}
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
              <div className="guidelines-summary-box stack-sm">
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
                {!isReadOnly && (
                  <div className="row-end">
                    <button
                      type="button"
                      className="action-outline sm tone-accent"
                      onClick={() => {
                        applySuggestedOutlineSections();
                        onGoToStage(5);
                      }}
                    >
                      <Wand2 size={14} strokeWidth={1.5} aria-hidden="true" /> Aplicar secciones al esqueleto (Etapa V)
                    </button>
                  </div>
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
              {project.etapa1.initialProblem || docProfile.stage3.missingInitialLabel}
            </p>
            <p className="muted-sm">
              {project.etapa1.whyItMatters || 'Puedes volver a la Etapa I si quieres precisar el alcance inicial.'}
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
            <span className="field-label">{docProfile.stage3.reflectionLabel}</span>
            <textarea
              className="app-textarea"
              rows={2}
              placeholder={docProfile.stage3.reflectionPlaceholder}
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
              <span className="field-label">2. {docProfile.stage3.refinedProblemLabel} (obligatorio)</span>
              <textarea
                className="app-textarea"
                rows={2}
                aria-required="true"
                placeholder={docProfile.stage3.refinedProblemPlaceholder}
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
              <span className="field-label">3. {docProfile.stage3.postureLabel} (obligatorio)</span>
              <textarea
                className="app-textarea"
                rows={2}
                aria-required="true"
                placeholder={docProfile.stage3.posturePlaceholder}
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
            <h2 className="section-heading">{docProfile.stage4.heading}</h2>
            <p className="muted-sm">{docProfile.stage4.subtitle}</p>
          </div>

          <form className="quick-idea-bar" onSubmit={addQuickIdeaCard}>
            <select
              className="app-select"
              aria-label="Rol de la nueva ficha"
              value={quickIdeaGroup}
              onChange={(e) => setQuickIdeaGroup(e.target.value as FacetKind)}
            >
              {roleList.map((g) => (
                <option key={g.kind} value={g.kind}>
                  {g.label}
                </option>
              ))}
            </select>
            <input
              className="app-input"
              type="text"
              aria-label={docProfile.stage4.quickIdeaPlaceholder}
              placeholder={docProfile.stage4.quickIdeaPlaceholder}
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
                    {roleList.map((g) => (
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
          <h2 className="section-heading">{docProfile.stage5.orderHeading}</h2>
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

        <div className="two-col-spacious" role="radiogroup" aria-label={`Orden lógico de ${docProfile.label}`}>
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
              <span className="choice-option-title">{docProfile.stage5.logicOptions.deductivo.title}</span>
              <span className="choice-option-desc">
                {docProfile.stage5.logicOptions.deductivo.desc}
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
              <span className="choice-option-title">{docProfile.stage5.logicOptions.inductivo.title}</span>
              <span className="choice-option-desc">
                {docProfile.stage5.logicOptions.inductivo.desc}
              </span>
            </div>
          </button>
        </div>
      </section>

      <section className="surface-well stack-md" aria-label="Esqueleto del documento">
        <div className="row-between wrap-row">
          <h2 className="section-heading">
            2. Esqueleto de {docSpec.cardTitle} ({docSpec.introLabel}, {docSpec.bodyLabel} y {docSpec.conclusionLabel})
          </h2>
          <button
            type="button"
            className="action-outline sm tone-accent"
            onClick={applySuggestedOutlineSections}
          >
            <Wand2 size={14} strokeWidth={1.5} aria-hidden="true" /> Cargar estructura sugerida
          </button>
        </div>

        <div className="suggested-sections-tray" aria-label={`Secciones sugeridas para ${docSpec.cardTitle}`}>
          <div className="row-between wrap-row">
            <span className="meta-label">
              Secciones sugeridas para {docSpec.cardTitle}
              {project.rubricFile ? ` (rúbrica: ${project.rubricFile.sourceFileName})` : ''}
            </span>
            <span className="muted-xs">Pulsa una sección para añadirla a tu secuencia</span>
          </div>
          <div className="chip-row">
            {getSuggestedSectionsForDocument(docKind, project.advisorGuidelines).map((sec) => {
              const lower = sec.toLowerCase();
              const isInOutline =
                project.facets.some((f) => f.title.trim().toLowerCase() === lower) ||
                /^(portada|resumen|abstract|introducci[oó]n|inicio|conclusi[oó]n|conclusiones|cierre|referencias)/i.test(
                  sec
                );
              return (
                <button
                  key={sec}
                  type="button"
                  className={`chip-option ${isInOutline ? 'active' : ''}`}
                  onClick={() => addSingleSuggestedSection(sec)}
                  title={
                    isInOutline
                      ? `${sec} ya contemplada en la estructura`
                      : `Añadir «${sec}» como bloque del esqueleto`
                  }
                >
                  {isInOutline ? (
                    <Check size={12} strokeWidth={2.2} aria-hidden="true" />
                  ) : (
                    <Plus size={12} strokeWidth={1.8} aria-hidden="true" />
                  )}
                  <span>{sec}</span>
                </button>
              );
            })}
          </div>
        </div>

        <label className="clean-field">
          <span className="field-label">Título tentativo</span>
          <input
            className="app-input"
            type="text"
            placeholder={docProfile.stage5.titlePlaceholder}
            value={project.meta.title}
            onChange={(e) =>
              onChangeProject((p) => ({ ...p, meta: { ...p.meta, title: e.target.value } }))
            }
          />
          <span className="field-helper" />
        </label>

        <label className="clean-field">
          <span className="field-label">{docProfile.stage5.introPlanLabel}</span>
          <input
            className="app-input"
            type="text"
            placeholder={docProfile.stage5.introPlanPlaceholder}
            value={project.intro.planHook}
            onChange={(e) =>
              onChangeProject((p) => ({ ...p, intro: { ...p.intro, planHook: e.target.value } }))
            }
          />
          <span className="field-helper" />
        </label>

        <div className="stack-sm">
          <div className="row-between wrap-row">
            <span className="meta-label">{docProfile.stage5.sequenceLabel}</span>
            <div className="row-end wrap-row">
              {roleList.slice(0, 3).map((role) => (
                <button
                  key={role.kind}
                  type="button"
                  className="action-outline sm"
                  onClick={() => onAddFacet(role.kind)}
                >
                  <Plus size={14} strokeWidth={1.5} aria-hidden="true" /> {role.shortLabel}
                </button>
              ))}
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
                  aria-label={`Título del apartado ${idx + 1}`}
                  placeholder={docProfile.stage5.facetTitlePlaceholder}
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
                  aria-label={`Nota de respaldo del apartado ${idx + 1}`}
                  placeholder={docProfile.stage5.facetNotePlaceholder}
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
                aria-label={`Rol del apartado ${idx + 1}`}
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
                {roleList.map((g) => (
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
            <span className="field-label">{docProfile.stage5.conclusionPlanLabel}</span>
            <input
              className="app-input"
              type="text"
              placeholder={docProfile.stage5.conclusionPlanPlaceholder}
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
            <span className="field-label">{docProfile.stage5.readerQuestionLabel}</span>
            <input
              className="app-input"
              type="text"
              placeholder={docProfile.stage5.readerQuestionPlaceholder}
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
