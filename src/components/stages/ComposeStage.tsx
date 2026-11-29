import React, { useState } from 'react';
import { BookOpen, Compass, Eye, EyeOff, Link2, Plus } from 'lucide-react';
import {
  countWords,
  formatNarrativeCitation,
  formatParentheticalCitation,
  formatShortSourceBadge,
} from '../../core/apa.ts';
import type {
  AcademicSource,
  DiagnosticReport,
  EssayProject,
  FacetKind,
  StageId,
  StudioCard,
} from '../../core/types.ts';
import { CONNECTOR_GROUPS, insertAtCursor } from '../../core/writingToolkit.ts';
import { LogicMirrorPanel } from '../LogicMirrorPanel.tsx';
import { ResearchPanel } from '../ResearchPanel.tsx';
import { GROUP_META } from './stageMeta.ts';

interface ComposeStageProps {
  project: EssayProject;
  diagnostics: DiagnosticReport;
  focusedBlockId: string | null;
  onFocusBlock: (id: string | null) => void;
  onGoToStage: (stage: StageId, blockId?: string) => void;
  onChangeProject: (updater: (prev: EssayProject) => EssayProject) => void;
  onSaveSource: (src: AcademicSource) => void;
  onRemoveSource: (id: string) => void;
  onOpenReader: (src: AcademicSource) => void;
  onCreateCard: (card: Omit<StudioCard, 'id'>) => void;
  onUpdateCard: (card: StudioCard) => void;
  onDeleteCard: (id: string) => void;
  onDropCardOnFacet: (facetId: string, cardId: string) => void;
  onInsertCardIntoActive: (card: StudioCard) => void;
  onQuickCite: (src: AcademicSource, style: 'narrativa' | 'parentetica') => void;
  onAddFacet: (kind?: FacetKind) => void;
  onMoveFacet: (index: number, delta: -1 | 1) => void;
  footer: React.ReactNode;
}

export const ComposeStage: React.FC<ComposeStageProps> = ({
  project,
  diagnostics,
  focusedBlockId,
  onFocusBlock,
  onGoToStage,
  onChangeProject,
  onSaveSource,
  onRemoveSource,
  onOpenReader,
  onCreateCard,
  onUpdateCard,
  onDeleteCard,
  onDropCardOnFacet,
  onInsertCardIntoActive,
  onQuickCite,
  onAddFacet,
  onMoveFacet,
  footer,
}) => {
  const [openCiteMenu, setOpenCiteMenu] = useState<string | null>(null);
  const [openConnectorMenu, setOpenConnectorMenu] = useState<string | null>(null);
  const [focusWriteMode, setFocusWriteMode] = useState(false);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [cursorMap, setCursorMap] = useState<Record<string, { start: number; end: number }>>({});

  const sourceMap = new Map(project.sources.map((s) => [s.id, s]));
  const cardMap = new Map(project.cards.map((c) => [c.id, c]));

  const insertTextIntoBlock = (
    key: string,
    target: 'intro' | 'conclusion' | { facetId: string },
    snippet: string,
    sourceId?: string
  ) => {
    const pos = cursorMap[key];
    onChangeProject((prev) => {
      if (target === 'intro') {
        const res = insertAtCursor(prev.intro.content, snippet, pos?.start, pos?.end);
        return {
          ...prev,
          intro: {
            ...prev.intro,
            content: res.nextText,
            citedSourceIds: sourceId
              ? Array.from(new Set([...prev.intro.citedSourceIds, sourceId]))
              : prev.intro.citedSourceIds,
          },
        };
      }
      if (target === 'conclusion') {
        const res = insertAtCursor(prev.conclusion.content, snippet, pos?.start, pos?.end);
        return {
          ...prev,
          conclusion: {
            ...prev.conclusion,
            content: res.nextText,
            citedSourceIds: sourceId
              ? Array.from(new Set([...prev.conclusion.citedSourceIds, sourceId]))
              : prev.conclusion.citedSourceIds,
          },
        };
      }
      return {
        ...prev,
        facets: prev.facets.map((f) => {
          if (f.id !== target.facetId) return f;
          const res = insertAtCursor(f.content, snippet, pos?.start, pos?.end);
          return {
            ...f,
            content: res.nextText,
            citedSourceIds: sourceId
              ? Array.from(new Set([...f.citedSourceIds, sourceId]))
              : f.citedSourceIds,
          };
        }),
      };
    });
  };

  const insertInlineCitation = (
    key: string,
    target: 'intro' | 'conclusion' | { facetId: string },
    src: AcademicSource,
    style: 'narrativa' | 'parentetica'
  ) => {
    const snippet =
      style === 'narrativa' ? formatNarrativeCitation(src) : formatParentheticalCitation(src);
    insertTextIntoBlock(key, target, snippet, src.id);
    setOpenCiteMenu(null);
  };

  const renderConnectorMenu = (key: string, target: 'intro' | 'conclusion' | { facetId: string }) => (
    <div className="cite-anchor">
      <button
        type="button"
        className="btn-glass-pill sm"
        onClick={() => {
          setOpenCiteMenu(null);
          setOpenConnectorMenu(openConnectorMenu === key ? null : key);
        }}
      >
        <Link2 size={13} /> Conectores
      </button>
      {openConnectorMenu === key && (
        <div className="glass-popover">
          <span className="popover-hint">Inserta un conector donde está tu cursor:</span>
          {CONNECTOR_GROUPS.map((grp) => (
            <div key={grp.id} className="popover-src-item">
              <strong>{grp.label}</strong>
              <div className="popover-btn-pair">
                {grp.items.map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    onClick={() => {
                      insertTextIntoBlock(key, target, phrase);
                      setOpenConnectorMenu(null);
                    }}
                  >
                    {phrase}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderCiteMenu = (key: string, target: 'intro' | 'conclusion' | { facetId: string }) => (
    <div className="cite-anchor">
      <button
        type="button"
        className="btn-glass-pill sm cite-accent"
        onClick={() => {
          setOpenConnectorMenu(null);
          setOpenCiteMenu(openCiteMenu === key ? null : key);
        }}
      >
        <BookOpen size={13} /> Citar APA
      </button>
      {openCiteMenu === key && (
        <div className="glass-popover">
          <span className="popover-hint">Elige formato de cita (atajo @):</span>
          {project.sources.length === 0 ? (
            <p className="muted-xs">Aún no guardas lecturas. Agrégalas en la Etapa II.</p>
          ) : (
            project.sources.map((src) => (
              <div key={src.id} className="popover-src-item">
                <strong>{src.title}</strong>
                <div className="popover-btn-pair">
                  <button
                    type="button"
                    onClick={() => insertInlineCitation(key, target, src, 'narrativa')}
                  >
                    Narrativa: <b>{formatNarrativeCitation(src)}</b>
                  </button>
                  <button
                    type="button"
                    onClick={() => insertInlineCitation(key, target, src, 'parentetica')}
                  >
                    Parentética: <b>{formatParentheticalCitation(src)}</b>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );

  return (
    <section className={focusWriteMode ? 'compose-focus-grid' : 'compose-3col-grid'}>
      {!focusWriteMode && (
        <ResearchPanel
          layout="drawer"
          sources={project.sources}
          cards={project.cards}
          usedSourceIds={diagnostics.usedSourceIds}
          onSaveSource={onSaveSource}
          onRemoveSource={onRemoveSource}
          onOpenReader={onOpenReader}
          onQuickCite={onQuickCite}
          onCreateCard={onCreateCard}
          onUpdateCard={onUpdateCard}
          onInsertCardIntoActive={onInsertCardIntoActive}
          onDeleteCard={onDeleteCard}
        />
      )}

      <div className="compose-center-col stack-md">
        <div className="glass-card card-pad stack-xs">
          <div className="row-between">
            <input
              type="text"
              className="compose-title-input"
              placeholder="Título de tu ensayo..."
              value={project.meta.title}
              onChange={(e) =>
                onChangeProject((p) => ({ ...p, meta: { ...p.meta, title: e.target.value } }))
              }
            />
            <button
              type="button"
              className="btn-glass-pill sm"
              onClick={() => setFocusWriteMode((v) => !v)}
              title="Ocultar paneles laterales para concentrarte al escribir"
            >
              {focusWriteMode ? <Eye size={14} /> : <EyeOff size={14} />}
              {focusWriteMode ? 'Ver paneles' : 'Modo Enfoque'}
            </button>
          </div>
          {(project.etapa3.refinedProblem || project.etapa1.initialProblem) && (
            <div className="compass-strip">
              <Compass size={14} />
              <span>
                <b>Brújula:</b> {project.etapa3.refinedProblem || project.etapa1.initialProblem}
              </span>
            </div>
          )}
        </div>

        <article className="glass-card compose-block">
          <div className="row-between wrap-row">
            <span className="block-part-badge">Inicio (Introducción)</span>
            <div className="row-end wrap-row">
              <span className="muted-xs mono-num">{countWords(project.intro.content)} pal.</span>
              {renderConnectorMenu('intro', 'intro')}
              {renderCiteMenu('intro', 'intro')}
            </div>
          </div>
          {project.intro.planHook && (
            <p className="plan-whisper">Plan: {project.intro.planHook}</p>
          )}
          <textarea
            className="liquid-prose-area"
            rows={5}
            placeholder="Redacta aquí el inicio presentando tu pregunta guía (escribe @ para citar rápido)..."
            value={project.intro.content}
            onSelect={(e) =>
              setCursorMap((m) => ({
                ...m,
                intro: { start: e.currentTarget.selectionStart, end: e.currentTarget.selectionEnd },
              }))
            }
            onChange={(e) => {
              const val = e.target.value;
              if (val.endsWith('@')) setOpenCiteMenu('intro');
              onChangeProject((p) => ({ ...p, intro: { ...p.intro, content: val } }));
            }}
          />
        </article>

        {project.facets.map((facet, idx) => {
          const linked = facet.linkedCardIds
            .map((id) => cardMap.get(id))
            .filter((c): c is StudioCard => Boolean(c));
          const groupInfo = GROUP_META.find((g) => g.kind === facet.kind) ?? GROUP_META[0];

          return (
            <article
              key={facet.id}
              id={`block-${facet.id}`}
              className={`glass-card compose-block ${
                focusedBlockId === facet.id ? 'focused' : ''
              } ${dragOverId === facet.id ? 'drag-over' : ''}`}
              onClick={() => onFocusBlock(facet.id)}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverId(facet.id);
              }}
              onDragLeave={() => setDragOverId(null)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverId(null);
                const cardId = e.dataTransfer.getData('application/x-essais-card');
                if (cardId) onDropCardOnFacet(facet.id, cardId);
              }}
            >
              <div className="row-between wrap-row">
                <div className="row-start">
                  <span className="block-part-badge dev mono-num">
                    P{idx + 1} · {groupInfo.label}
                  </span>
                  <input
                    type="text"
                    className="inline-block-title"
                    value={facet.title}
                    onChange={(e) =>
                      onChangeProject((p) => ({
                        ...p,
                        facets: p.facets.map((f) =>
                          f.id === facet.id ? { ...f, title: e.target.value } : f
                        ),
                      }))
                    }
                  />
                </div>
                <div className="row-end wrap-row">
                  <span className="muted-xs mono-num">{countWords(facet.content)} pal.</span>
                  {renderConnectorMenu(facet.id, { facetId: facet.id })}
                  {renderCiteMenu(facet.id, { facetId: facet.id })}
                </div>
              </div>

              {facet.planNote && <p className="plan-whisper">Plan: {facet.planNote}</p>}

              {facet.kind === 'digresion_reflexiva' && (
                <label className="curiosity-check-pill">
                  <input
                    type="checkbox"
                    checked={facet.reconnectsToTheme}
                    onChange={(e) =>
                      onChangeProject((p) => ({
                        ...p,
                        facets: p.facets.map((f) =>
                          f.id === facet.id ? { ...f, reconnectsToTheme: e.target.checked } : f
                        ),
                      }))
                    }
                  />
                  <span>Al final del párrafo reconecté esta idea lateral con la pregunta eje</span>
                </label>
              )}

              <textarea
                className="liquid-prose-area"
                rows={5}
                placeholder="Desarrolla tu idea aquí o arrastra una ficha desde la izquierda (escribe @ para citar)..."
                value={facet.content}
                onSelect={(e) =>
                  setCursorMap((m) => ({
                    ...m,
                    [facet.id]: {
                      start: e.currentTarget.selectionStart,
                      end: e.currentTarget.selectionEnd,
                    },
                  }))
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (val.endsWith('@')) setOpenCiteMenu(facet.id);
                  onChangeProject((p) => ({
                    ...p,
                    facets: p.facets.map((f) => (f.id === facet.id ? { ...f, content: val } : f)),
                  }));
                }}
              />

              <div className="drop-tray-line">
                {linked.length === 0 ? (
                  <span className="muted-xs">
                    Arrastra una ficha desde la izquierda hasta aquí para vincular evidencia APA
                  </span>
                ) : (
                  <div className="attached-wrap">
                    {linked.map((c) => {
                      const s = c.sourceId ? sourceMap.get(c.sourceId) : undefined;
                      return (
                        <span key={c.id} className="attached-chip mono-num">
                          {s ? formatShortSourceBadge(s) : c.title}
                          <button
                            type="button"
                            onClick={() =>
                              onChangeProject((p) => ({
                                ...p,
                                facets: p.facets.map((f) =>
                                  f.id === facet.id
                                    ? {
                                        ...f,
                                        linkedCardIds: f.linkedCardIds.filter((id) => id !== c.id),
                                      }
                                    : f
                                ),
                              }))
                            }
                            aria-label="Desvincular ficha"
                          >
                            ×
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            </article>
          );
        })}

        <div className="row-center">
          <button type="button" className="btn-glass-pill" onClick={() => onAddFacet('juicio_propio')}>
            <Plus size={14} /> Añadir párrafo al Desarrollo
          </button>
        </div>

        <article className="glass-card compose-block">
          <div className="row-between wrap-row">
            <span className="block-part-badge end">Cierre (Conclusión)</span>
            <div className="row-end wrap-row">
              <span className="muted-xs mono-num">{countWords(project.conclusion.content)} pal.</span>
              {renderConnectorMenu('conclusion', 'conclusion')}
              {renderCiteMenu('conclusion', 'conclusion')}
            </div>
          </div>
          {project.conclusion.planSynthesis && (
            <p className="plan-whisper">Plan: {project.conclusion.planSynthesis}</p>
          )}
          <textarea
            className="liquid-prose-area"
            rows={5}
            placeholder="Sintetiza tu recorrido, afirma tu postura y deja una pregunta abierta al lector..."
            value={project.conclusion.content}
            onSelect={(e) =>
              setCursorMap((m) => ({
                ...m,
                conclusion: {
                  start: e.currentTarget.selectionStart,
                  end: e.currentTarget.selectionEnd,
                },
              }))
            }
            onChange={(e) => {
              const val = e.target.value;
              if (val.endsWith('@')) setOpenCiteMenu('conclusion');
              onChangeProject((p) => ({
                ...p,
                conclusion: { ...p.conclusion, content: val },
              }));
            }}
          />
        </article>

        {footer}
      </div>

      {!focusWriteMode && (
        <LogicMirrorPanel
          layout="sidebar"
          project={project}
          diagnostics={diagnostics}
          focusedBlockId={focusedBlockId}
          onJumpToStage={onGoToStage}
          onReorderFacets={(fromIdx, toIdx) => onMoveFacet(fromIdx, toIdx > fromIdx ? 1 : -1)}
          onAddFacetFromMap={() => onAddFacet('juicio_propio')}
        />
      )}
    </section>
  );
};
