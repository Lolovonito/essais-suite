import React, { useEffect, useRef, useState } from 'react';
import {
  AtSign,
  Bold,
  BookOpen,
  Compass,
  Eye,
  EyeOff,
  Heading2,
  Italic,
  Link2,
  List,
  ListOrdered,
  Network,
  Plus,
  Quote,
  X,
} from 'lucide-react';
import {
  getDocumentProfile,
  resolveDocumentRoles,
} from '../../config/documentProfiles.ts';
import {
  countWords,
  formatNarrativeCitation,
  formatParentheticalCitation,
  formatShortSourceBadge,
} from '../../core/apa.ts';
import { DOCUMENT_TYPE_META } from '../../core/sampleProject.ts';
import type {
  AcademicSource,
  DiagnosticReport,
  EssayProject,
  FacetKind,
  StageId,
  StudioCard,
} from '../../core/types.ts';
import {
  CONNECTOR_GROUPS,
  insertAtCursor,
  insertCitationReplacingTrigger,
} from '../../core/writingToolkit.ts';
import { DiagramTableStudio } from '../DiagramTableStudio.tsx';
import { LogicMirrorPanel } from '../LogicMirrorPanel.tsx';
import { ResearchPanel } from '../ResearchPanel.tsx';
import { AnchoredPopover } from '../ui/AnchoredPopover.tsx';
import { ModalDialog } from '../ui/ModalDialog.tsx';

interface ComposeStageProps {
  project: EssayProject;
  diagnostics: DiagnosticReport;
  focusedBlockId: string | null;
  recentlyInsertedBlockId: string | null;
  focusWriteMode?: boolean;
  onToggleFocusWriteMode?: () => void;
  citeTriggerSignal?: number;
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
  canUseAi?: boolean;
  isReadOnly?: boolean;
  footer: React.ReactNode;
}

export const ComposeStage: React.FC<ComposeStageProps> = ({
  project,
  diagnostics,
  focusedBlockId,
  recentlyInsertedBlockId,
  focusWriteMode: controlledFocusMode,
  onToggleFocusWriteMode,
  citeTriggerSignal,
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
  canUseAi = true,
  isReadOnly = false,
  footer,
}) => {
  const [openCiteMenu, setOpenCiteMenu] = useState<string | null>(null);
  const [openConnectorMenu, setOpenConnectorMenu] = useState<string | null>(null);
  const [internalFocusMode, setInternalFocusMode] = useState(false);
  const focusWriteMode = controlledFocusMode ?? internalFocusMode;
  const toggleFocusMode = () => {
    if (onToggleFocusWriteMode) onToggleFocusWriteMode();
    else setInternalFocusMode((v) => !v);
  };
  const [activeBlockKey, setActiveBlockKey] = useState<string>(focusedBlockId || 'intro');
  const [showDiagramModal, setShowDiagramModal] = useState(false);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [cursorMap, setCursorMap] = useState<Record<string, { start: number; end: number }>>({});
  const [atTriggerMap, setAtTriggerMap] = useState<Record<string, number | null>>({});
  const lastCiteSignalRef = useRef<number>(citeTriggerSignal ?? 0);

  const docSpec =
    DOCUMENT_TYPE_META[project.meta.documentType ?? 'ensayo'] ?? DOCUMENT_TYPE_META.ensayo;
  const docProfile = getDocumentProfile(project.meta.documentType);
  const docRoles = resolveDocumentRoles(project.meta.documentType, project.advisorGuidelines);

  useEffect(() => {
    if (focusedBlockId) setActiveBlockKey(focusedBlockId);
  }, [focusedBlockId]);

  const textareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  useEffect(() => {
    if (citeTriggerSignal && citeTriggerSignal !== lastCiteSignalRef.current) {
      lastCiteSignalRef.current = citeTriggerSignal;
      const targetKey =
        activeBlockKey === 'intro' ||
        activeBlockKey === 'conclusion' ||
        project.facets.some((f) => f.id === activeBlockKey)
          ? activeBlockKey
          : project.facets[0]?.id ?? 'intro';
      setActiveBlockKey(targetKey);
      setOpenConnectorMenu(null);
      setOpenCiteMenu(targetKey);
      window.setTimeout(() => {
        const el = textareaRefs.current[targetKey];
        if (el) {
          el.focus();
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 60);
    }
  }, [citeTriggerSignal, activeBlockKey, project.facets]);

  const sourceMap = new Map(project.sources.map((s) => [s.id, s]));
  const cardMap = new Map(project.cards.map((c) => [c.id, c]));

  const restoreCursor = (key: string, nextCursor: number) => {
    window.requestAnimationFrame(() => {
      const el = textareaRefs.current[key];
      if (el) {
        el.focus();
        el.setSelectionRange(nextCursor, nextCursor);
      }
    });
  };

  const insertTextIntoBlock = (
    key: string,
    target: 'intro' | 'conclusion' | { facetId: string },
    snippet: string,
    sourceId?: string,
    replaceAtTrigger = false
  ) => {
    const pos = cursorMap[key];
    const atIndex = replaceAtTrigger ? atTriggerMap[key] : null;
    let nextCursorPos = 0;

    onChangeProject((prev) => {
      const apply = (current: string) =>
        replaceAtTrigger
          ? insertCitationReplacingTrigger(current, snippet, pos?.start, pos?.end, atIndex)
          : insertAtCursor(current, snippet, pos?.start, pos?.end);

      if (target === 'intro') {
        const res = apply(prev.intro.content);
        nextCursorPos = res.nextCursor;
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
        const res = apply(prev.conclusion.content);
        nextCursorPos = res.nextCursor;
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
          const res = apply(f.content);
          nextCursorPos = res.nextCursor;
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

    if (replaceAtTrigger) {
      setAtTriggerMap((m) => ({ ...m, [key]: null }));
    }
    setCursorMap((m) => ({ ...m, [key]: { start: nextCursorPos, end: nextCursorPos } }));
    restoreCursor(key, nextCursorPos);
  };

  const insertInlineCitation = (
    key: string,
    target: 'intro' | 'conclusion' | { facetId: string },
    src: AcademicSource,
    style: 'narrativa' | 'parentetica'
  ) => {
    const snippet =
      style === 'narrativa' ? formatNarrativeCitation(src) : formatParentheticalCitation(src);
    insertTextIntoBlock(key, target, snippet, src.id, true);
    setOpenCiteMenu(null);
  };

  const handleProseChange = (
    key: string,
    val: string,
    selectionStart: number,
    updater: (nextVal: string) => void
  ) => {
    setActiveBlockKey(key);
    setCursorMap((m) => ({ ...m, [key]: { start: selectionStart, end: selectionStart } }));
    if (selectionStart > 0 && val[selectionStart - 1] === '@') {
      setAtTriggerMap((m) => ({ ...m, [key]: selectionStart - 1 }));
      setOpenConnectorMenu(null);
      setOpenCiteMenu(key);
    }
    updater(val);
  };

  const applyEditorFormat = (
    format: 'bold' | 'italic' | 'heading' | 'ul' | 'ol' | 'quote'
  ) => {
    const key =
      activeBlockKey === 'intro' ||
      activeBlockKey === 'conclusion' ||
      project.facets.some((f) => f.id === activeBlockKey)
        ? activeBlockKey
        : 'intro';
    const el = textareaRefs.current[key];
    const currentText =
      key === 'intro'
        ? project.intro.content
        : key === 'conclusion'
          ? project.conclusion.content
          : (project.facets.find((f) => f.id === key)?.content ?? '');

    const selStart = el?.selectionStart ?? cursorMap[key]?.start ?? currentText.length;
    const selEnd = el?.selectionEnd ?? cursorMap[key]?.end ?? selStart;
    const selected = currentText.slice(selStart, selEnd);

    let replacement = '';
    if (format === 'bold') {
      replacement = `**${selected || 'texto destacado'}**`;
    } else if (format === 'italic') {
      replacement = `*${selected || 'énfasis o título'}*`;
    } else if (format === 'heading') {
      const prefix = selStart > 0 && currentText[selStart - 1] !== '\n' ? '\n\n## ' : '## ';
      replacement = `${prefix}${selected || 'Subtítulo de apartado'}`;
    } else if (format === 'ul') {
      const lines = (selected || 'Primer punto').split('\n');
      const body = lines.map((l) => `- ${l.replace(/^[-*]\s*/, '')}`).join('\n');
      const prefix = selStart > 0 && currentText[selStart - 1] !== '\n' ? '\n' : '';
      replacement = `${prefix}${body}`;
    } else if (format === 'ol') {
      const lines = (selected || 'Primer paso').split('\n');
      const body = lines.map((l, i) => `${i + 1}. ${l.replace(/^\d+\.\s*/, '')}`).join('\n');
      const prefix = selStart > 0 && currentText[selStart - 1] !== '\n' ? '\n' : '';
      replacement = `${prefix}${body}`;
    } else {
      replacement = selected ? `«${selected}»` : '\n> Cita en bloque o idea clave';
    }

    const nextText = `${currentText.slice(0, selStart)}${replacement}${currentText.slice(selEnd)}`;
    const nextCursor = selStart + replacement.length;

    onChangeProject((prev) => {
      if (key === 'intro') {
        return { ...prev, intro: { ...prev.intro, content: nextText } };
      }
      if (key === 'conclusion') {
        return { ...prev, conclusion: { ...prev.conclusion, content: nextText } };
      }
      return {
        ...prev,
        facets: prev.facets.map((f) => (f.id === key ? { ...f, content: nextText } : f)),
      };
    });

    setCursorMap((m) => ({ ...m, [key]: { start: nextCursor, end: nextCursor } }));
    restoreCursor(key, nextCursor);
  };

  const renderConnectorMenu = (key: string, target: 'intro' | 'conclusion' | { facetId: string }) => {
    const isOpen = openConnectorMenu === key;
    return (
      <AnchoredPopover
        open={isOpen}
        onClose={() => setOpenConnectorMenu(null)}
        ariaLabel="Insertar conector textual"
        trigger={
          <button
            type="button"
            className="action-outline sm"
            aria-expanded={isOpen}
            aria-haspopup="dialog"
            onClick={() => {
              setOpenCiteMenu(null);
              setOpenConnectorMenu(isOpen ? null : key);
            }}
          >
            <Link2 size={14} strokeWidth={1.5} aria-hidden="true" /> Conectores
          </button>
        }
      >
        <span className="popover-heading">Inserta un conector donde está tu cursor:</span>
        {CONNECTOR_GROUPS.map((grp) => (
          <div key={grp.id} className="popover-group">
            <strong className="popover-group-title">{grp.label}</strong>
            <div className="popover-btn-list">
              {grp.items.map((phrase) => (
                <button
                  key={phrase}
                  type="button"
                  className="popover-option"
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
      </AnchoredPopover>
    );
  };

  const renderCiteMenu = (key: string, target: 'intro' | 'conclusion' | { facetId: string }) => {
    const isOpen = openCiteMenu === key;
    return (
      <AnchoredPopover
        open={isOpen}
        onClose={() => setOpenCiteMenu(null)}
        ariaLabel="Insertar cita APA 7"
        trigger={
          <button
            type="button"
            className="action-outline sm tone-accent"
            aria-expanded={isOpen}
            aria-haspopup="dialog"
            onClick={() => {
              setOpenConnectorMenu(null);
              setOpenCiteMenu(isOpen ? null : key);
            }}
          >
            <BookOpen size={14} strokeWidth={1.5} aria-hidden="true" /> Citar APA
          </button>
        }
      >
        <span className="popover-heading">Elige formato de cita (atajo @):</span>
        {project.sources.length === 0 ? (
          <p className="muted-xs">Aún no guardas lecturas. Agrégalas en la Etapa II.</p>
        ) : (
          project.sources.map((src) => (
            <div key={src.id} className="popover-group">
              <strong className="popover-group-title">{src.title}</strong>
              <div className="popover-btn-list">
                <button
                  type="button"
                  className="popover-option"
                  onClick={() => insertInlineCitation(key, target, src, 'narrativa')}
                >
                  Narrativa: <strong>{formatNarrativeCitation(src)}</strong>
                </button>
                <button
                  type="button"
                  className="popover-option"
                  onClick={() => insertInlineCitation(key, target, src, 'parentetica')}
                >
                  Parentética: <strong>{formatParentheticalCitation(src)}</strong>
                </button>
              </div>
            </div>
          ))
        )}
      </AnchoredPopover>
    );
  };

  return (
    <section className={focusWriteMode ? 'compose-focus' : 'compose-3col'}>
      {!focusWriteMode && (
        <ResearchPanel
          layout="drawer"
          documentType={project.meta.documentType}
          advisorGuidelines={project.advisorGuidelines}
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

      <div className="compose-center">
        <div className="compose-sheet-inner">
        <div className="composer-docs-toolbar no-print" role="toolbar" aria-label="Herramientas de edición manual">
          <div className="docs-toolbar-group">
            <button
              type="button"
              className="docs-tool-btn"
              onClick={() => applyEditorFormat('bold')}
              aria-label="Negrita"
              title="Negrita (**texto**)"
            >
              <Bold size={14} strokeWidth={1.6} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="docs-tool-btn"
              onClick={() => applyEditorFormat('italic')}
              aria-label="Cursiva"
              title="Cursiva (*texto*)"
            >
              <Italic size={14} strokeWidth={1.6} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="docs-tool-btn"
              onClick={() => applyEditorFormat('heading')}
              aria-label="Subtítulo de apartado"
              title="Insertar subtítulo (##)"
            >
              <Heading2 size={14} strokeWidth={1.6} aria-hidden="true" />
            </button>
            <span className="docs-toolbar-sep" aria-hidden="true" />
            <button
              type="button"
              className="docs-tool-btn"
              onClick={() => applyEditorFormat('ul')}
              aria-label="Lista con viñetas"
              title="Lista con viñetas"
            >
              <List size={14} strokeWidth={1.6} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="docs-tool-btn"
              onClick={() => applyEditorFormat('ol')}
              aria-label="Lista numerada"
              title="Lista numerada"
            >
              <ListOrdered size={14} strokeWidth={1.6} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="docs-tool-btn"
              onClick={() => applyEditorFormat('quote')}
              aria-label="Comillas o cita en bloque"
              title="Comillas o cita en bloque"
            >
              <Quote size={14} strokeWidth={1.6} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="docs-tool-btn"
              onClick={() => {
                setOpenConnectorMenu(null);
                setOpenCiteMenu(activeBlockKey);
              }}
              aria-label="Insertar cita APA"
              title="Insertar cita APA en el bloque activo"
            >
              <AtSign size={14} strokeWidth={1.6} aria-hidden="true" />
              <span>Citar</span>
            </button>
          </div>
          <div className="docs-toolbar-group">
            <button
              type="button"
              className="docs-tool-btn"
              onClick={() => setShowDiagramModal(true)}
              title="Crear o insertar figuras Mermaid y tablas APA 7"
            >
              <Network size={14} strokeWidth={1.5} aria-hidden="true" />
              <span>Figuras / Tablas</span>
            </button>
            <button
              type="button"
              className={`docs-tool-btn ${focusWriteMode ? 'active' : ''}`}
              aria-pressed={focusWriteMode}
              onClick={toggleFocusMode}
              title="Ocultar paneles laterales para concentrarte al escribir"
            >
              {focusWriteMode ? (
                <Eye size={14} strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <EyeOff size={14} strokeWidth={1.5} aria-hidden="true" />
              )}
              <span>{focusWriteMode ? 'Ver paneles' : 'Modo enfoque'}</span>
            </button>
          </div>
        </div>

        <div className="compose-heading-panel">
          <div className="row-between wrap-row">
            <span className="muted-xs mono-num">
              {docSpec.label} · {diagnostics.totalWords} palabras · {diagnostics.ownVoicePercent}% voz propia
            </span>
          </div>
          <textarea
            className="compose-title-input"
            rows={1}
            aria-label={`Título de tu ${docSpec.label.toLowerCase()}`}
            placeholder={`Título de tu ${docSpec.label.toLowerCase()}…`}
            value={project.meta.title}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.preventDefault();
            }}
            onChange={(e) =>
              onChangeProject((p) => ({
                ...p,
                meta: { ...p.meta, title: e.target.value.replace(/\r?\n/g, ' ') },
              }))
            }
          />
          {(project.etapa3.refinedProblem || project.etapa1.initialProblem) && (
            <div className="compass-strip">
              <Compass size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>
                <strong>Brújula:</strong> {project.etapa3.refinedProblem || project.etapa1.initialProblem}
              </span>
            </div>
          )}
        </div>

        <article id="block-intro" className="compose-block">
          <div className="row-between wrap-row">
            <span className="part-badge">{docSpec.introLabel}</span>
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
            ref={(el) => {
              textareaRefs.current.intro = el;
            }}
            className="prose-editor"
            aria-label={`Redacción de ${docSpec.introLabel}`}
            rows={5}
            placeholder={docProfile.stage6.introPlaceholder}
            value={project.intro.content}
            onFocus={() => setActiveBlockKey('intro')}
            onSelect={(e) => {
              const start = e.currentTarget.selectionStart;
              const end = e.currentTarget.selectionEnd;
              setActiveBlockKey('intro');
              setCursorMap((m) => ({ ...m, intro: { start, end } }));
            }}
            onChange={(e) =>
              handleProseChange('intro', e.target.value, e.target.selectionStart, (nextVal) =>
                onChangeProject((p) => ({ ...p, intro: { ...p.intro, content: nextVal } }))
              )
            }
          />
        </article>

        {project.facets.map((facet, idx) => {
          const linked = facet.linkedCardIds
            .map((id) => cardMap.get(id))
            .filter((c): c is StudioCard => Boolean(c));
          const roleInfo = docRoles[facet.kind] ?? docRoles.juicio_propio;
          const isInserted = recentlyInsertedBlockId === facet.id;

          return (
            <article
              key={facet.id}
              id={`block-${facet.id}`}
              className={`compose-block ${focusedBlockId === facet.id ? 'focused' : ''} ${
                dragOverId === facet.id ? 'drag-over' : ''
              } ${isInserted ? 'just-inserted' : ''}`}
              onClick={() => onFocusBlock(facet.id)}
              onFocus={() => onFocusBlock(facet.id)}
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
                <span className="part-badge dev mono-num">
                  P{idx + 1}: {roleInfo.label}
                </span>
                <div className="row-end wrap-row">
                  <span className="muted-xs mono-num">{countWords(facet.content)} pal.</span>
                  {renderConnectorMenu(facet.id, { facetId: facet.id })}
                  {renderCiteMenu(facet.id, { facetId: facet.id })}
                </div>
              </div>

              <input
                type="text"
                className="inline-block-title"
                aria-label={`Título del párrafo ${idx + 1}`}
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

              {facet.planNote && <p className="plan-whisper">Plan: {facet.planNote}</p>}

              {facet.kind === 'digresion_reflexiva' && (
                <label className="curiosity-check">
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
                ref={(el) => {
                  textareaRefs.current[facet.id] = el;
                }}
                className="prose-editor"
                aria-label={`Redacción del apartado ${idx + 1}: ${facet.title}`}
                rows={5}
                placeholder={docProfile.stage6.facetPlaceholder}
                value={facet.content}
                onSelect={(e) => {
                  const start = e.currentTarget.selectionStart;
                  const end = e.currentTarget.selectionEnd;
                  setCursorMap((m) => ({ ...m, [facet.id]: { start, end } }));
                }}
                onChange={(e) =>
                  handleProseChange(facet.id, e.target.value, e.target.selectionStart, (nextVal) =>
                    onChangeProject((p) => ({
                      ...p,
                      facets: p.facets.map((f) =>
                        f.id === facet.id ? { ...f, content: nextVal } : f
                      ),
                    }))
                  )
                }
              />

              <div className="drop-tray">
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
                          <span>{s ? formatShortSourceBadge(s) : c.title}</span>
                          <button
                            type="button"
                            className="attached-chip-remove"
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
                            aria-label={`Desvincular ficha ${c.title}`}
                          >
                            <X size={12} strokeWidth={1.8} aria-hidden="true" />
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

        <div className="compose-add-row">
          <button
            type="button"
            className="action-outline sm"
            onClick={() => onAddFacet('juicio_propio')}
          >
            <Plus size={14} strokeWidth={1.6} aria-hidden="true" /> {docProfile.stage6.addBlockBtnLabel}
          </button>
        </div>

        <article id="block-conclusion" className="compose-block">
          <div className="row-between wrap-row">
            <span className="part-badge end">{docSpec.conclusionLabel}</span>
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
            ref={(el) => {
              textareaRefs.current.conclusion = el;
            }}
            className="prose-editor"
            aria-label={`Redacción de ${docSpec.conclusionLabel}`}
            rows={5}
            placeholder={docProfile.stage6.conclusionPlaceholder}
            value={project.conclusion.content}
            onFocus={() => setActiveBlockKey('conclusion')}
            onSelect={(e) => {
              const start = e.currentTarget.selectionStart;
              const end = e.currentTarget.selectionEnd;
              setActiveBlockKey('conclusion');
              setCursorMap((m) => ({ ...m, conclusion: { start, end } }));
            }}
            onChange={(e) =>
              handleProseChange('conclusion', e.target.value, e.target.selectionStart, (nextVal) =>
                onChangeProject((p) => ({
                  ...p,
                  conclusion: { ...p.conclusion, content: nextVal },
                }))
              )
            }
          />
        </article>

        <div className="compose-footer-wrap">{footer}</div>
        </div>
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
          onChangeProject={onChangeProject}
          onFocusBlock={(blockId) => onFocusBlock(blockId)}
          canUseAi={canUseAi}
          isReadOnly={isReadOnly}
        />
      )}

      <ModalDialog
        open={showDiagramModal}
        wide
        label="Figuras Mermaid y Tablas APA 7"
        onClose={() => setShowDiagramModal(false)}
      >
        <div className="reader-shell">
          <header className="reader-header">
            <h2 className="reader-title">Estudio visual (Figuras y Tablas APA 7)</h2>
            <button
              type="button"
              className="icon-action"
              onClick={() => setShowDiagramModal(false)}
              aria-label="Cerrar estudio visual"
            >
              <X size={18} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </header>
          <div className="modal-scroll-body">
            <DiagramTableStudio
              project={project}
              onChangeProject={onChangeProject}
              defaultOpen={true}
              onInsertCallout={(callout) => {
                const targetFacet =
                  focusedBlockId && project.facets.some((f) => f.id === focusedBlockId)
                    ? { facetId: focusedBlockId }
                    : project.facets[0]
                      ? { facetId: project.facets[0].id }
                      : 'intro';
                const targetKey = typeof targetFacet === 'string' ? targetFacet : targetFacet.facetId;
                insertTextIntoBlock(targetKey, targetFacet, callout);
                setShowDiagramModal(false);
              }}
            />
          </div>
        </div>
      </ModalDialog>
    </section>
  );
};
