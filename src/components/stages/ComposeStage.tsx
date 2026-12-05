import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Compass,
  FileText,
  Layers,
  Link2,
  ListTree,
  Maximize2,
  Minus,
  Plus,
  Trash2,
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
import {
  analyzeActiveBlockStyle,
  applyEditorFormatAction,
  applyManualDraftToProject,
  computeDocumentStats,
  enterManualDraftMode,
  exitManualDraftMode,
  findTextMatches,
  hasActiveManualDraft,
  joinGuidedBlocksToFreeText,
  replaceAllInText,
  replaceMatchInText,
  type ComposeBlockSlice,
  type EditorFormatAction,
} from '../../core/editorTools.ts';
import {
  groupFiguresByAnchor,
  isFloatedFigure,
  normalizeFigureLayout,
} from '../../core/figureLayout.ts';
import { compressImageToDataUrl } from '../../core/imageCompression.ts';
import {
  normalizeInstitutionalCover,
  resolveDocumentCover,
} from '../../core/institutionalCover.ts';
import { DOCUMENT_TYPE_META } from '../../core/sampleProject.ts';
import type {
  AcademicSource,
  DiagnosticReport,
  EssayFigure,
  EssayProject,
  FacetKind,
  StageId,
  StudioCard,
  UserProfile,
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
import { ComposeFigureItem } from './ComposeFigureItem.tsx';
import { ComposeFindBar } from './ComposeFindBar.tsx';
import {
  ComposeRibbon,
  DEFAULT_COMPOSE_PREFS,
  type ComposeFontKey,
  type ComposeViewPrefs,
  type ComposeWritingMode,
} from './ComposeRibbon.tsx';

const PREFS_STORAGE_KEY = 'essais.composePrefs.v1';
const MAX_UNDO_HISTORY = 50;
const RULER_TICKS_CM = Array.from({ length: 22 }, (_, i) => i);

const FONT_STACK_MAP: Record<ComposeFontKey, string> = {
  garamond: "'EB Garamond', Georgia, 'Times New Roman', serif",
  times: "'Times New Roman', Times, serif",
  georgia: "Georgia, 'Times New Roman', serif",
  sans: "'IBM Plex Sans', system-ui, -apple-system, sans-serif",
};

interface ProseSnapshot {
  intro: string;
  facets: Array<{ id: string; content: string }>;
  conclusion: string;
  composeMode: ComposeWritingMode;
  manualDraft?: string;
}

function formatSavedTimeHHMM(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('es-MX', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function loadComposePrefs(): ComposeViewPrefs {
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_COMPOSE_PREFS;
    const parsed = JSON.parse(raw) as Partial<ComposeViewPrefs>;
    return {
      ...DEFAULT_COMPOSE_PREFS,
      ...parsed,
      fontSizePt:
        typeof parsed.fontSizePt === 'number'
          ? Math.max(10, Math.min(20, parsed.fontSizePt))
          : DEFAULT_COMPOSE_PREFS.fontSizePt,
      zoom:
        typeof parsed.zoom === 'number'
          ? Math.max(0.9, Math.min(1.25, parsed.zoom))
          : DEFAULT_COMPOSE_PREFS.zoom,
    };
  } catch {
    return DEFAULT_COMPOSE_PREFS;
  }
}

function captureSnapshot(project: EssayProject): ProseSnapshot {
  const isManual = hasActiveManualDraft(project);
  return {
    intro: project.intro.content,
    facets: project.facets.map((f) => ({ id: f.id, content: f.content })),
    conclusion: project.conclusion.content,
    composeMode: isManual ? 'free' : 'guided',
    manualDraft: isManual ? project.manualDraft : undefined,
  };
}

function applySnapshot(prev: EssayProject, snap: ProseSnapshot): EssayProject {
  const facetContentMap = new Map(snap.facets.map((f) => [f.id, f.content]));
  const hasManual = typeof snap.manualDraft === 'string';
  return {
    ...prev,
    composeMode: hasManual ? 'free' : snap.composeMode,
    manualDraft: hasManual ? snap.manualDraft : undefined,
    intro: { ...prev.intro, content: snap.intro },
    facets: prev.facets.map((f) =>
      facetContentMap.has(f.id) ? { ...f, content: facetContentMap.get(f.id)! } : f
    ),
    conclusion: { ...prev.conclusion, content: snap.conclusion },
  };
}

interface ComposeStageProps {
  project: EssayProject;
  profile?: UserProfile;
  diagnostics: DiagnosticReport;
  focusedBlockId: string | null;
  recentlyInsertedBlockId: string | null;
  focusWriteMode?: boolean;
  onToggleFocusWriteMode?: () => void;
  citeTriggerSignal?: number;
  onFocusBlock: (id: string | null) => void;
  onGoToStage: (stage: StageId, blockId?: string) => void;
  onChangeProject: (updater: (prev: EssayProject) => EssayProject) => void;
  onManualSave?: (label?: string) => Promise<string | null>;
  onRestoreVersion?: (versionId: string) => void;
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
  onDeleteFacet?: (facetId: string) => void;
  canUseAi?: boolean;
  isReadOnly?: boolean;
  onNotify?: (msg: string) => void;
  footer: React.ReactNode;
}

export const ComposeStage: React.FC<ComposeStageProps> = ({
  project,
  profile,
  diagnostics,
  focusedBlockId,
  recentlyInsertedBlockId,
  focusWriteMode: controlledFocusMode,
  onToggleFocusWriteMode,
  citeTriggerSignal,
  onFocusBlock,
  onGoToStage,
  onChangeProject,
  onManualSave,
  onRestoreVersion,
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
  onDeleteFacet,
  canUseAi = true,
  isReadOnly = false,
  onNotify,
  footer,
}) => {
  const [prefs, setPrefs] = useState<ComposeViewPrefs>(loadComposePrefs);
  const [savingManual, setSavingManual] = useState(false);
  const [lastSavedTimeLabel, setLastSavedTimeLabel] = useState<string | null>(() => {
    const latest = project.versionHistory?.[0]?.savedAt;
    return latest ? formatSavedTimeHHMM(latest) : null;
  });
  const [showCoverPreview, setShowCoverPreview] = useState(false);
  const [showLeftPane, setShowLeftPane] = useState(true);
  const [showRightPane, setShowRightPane] = useState(true);
  const [leftPaneTab, setLeftPaneTab] = useState<'outline' | 'research'>('research');
  const [internalFocusMode, setInternalFocusMode] = useState(false);
  const focusWriteMode = controlledFocusMode ?? internalFocusMode;

  const [openCiteMenu, setOpenCiteMenu] = useState<string | null>(null);
  const [openConnectorMenu, setOpenConnectorMenu] = useState<string | null>(null);
  const [activeBlockKey, setActiveBlockKey] = useState<string>(focusedBlockId || 'intro');
  const [showDiagramModal, setShowDiagramModal] = useState(false);
  const [showCompass, setShowCompass] = useState(true);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [sheetDragOver, setSheetDragOver] = useState(false);
  const [cursorMap, setCursorMap] = useState<Record<string, { start: number; end: number }>>({});
  const [atTriggerMap, setAtTriggerMap] = useState<Record<string, number | null>>({});

  // Find & replace state
  const [showFindBar, setShowFindBar] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [activeMatchIndex, setActiveMatchIndex] = useState(0);

  // Undo / Redo stacks
  const [undoStack, setUndoStack] = useState<ProseSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<ProseSnapshot[]>([]);
  const typingTimerRef = useRef<number | null>(null);
  const pendingSnapRef = useRef<ProseSnapshot | null>(null);

  // TTS state
  const [isSpeaking, setIsSpeaking] = useState(false);

  const lastCiteSignalRef = useRef<number>(citeTriggerSignal ?? 0);
  const textareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const figureFileInputRef = useRef<HTMLInputElement | null>(null);
  const workstationRef = useRef<HTMLElement | null>(null);
  const [selectedFigureId, setSelectedFigureId] = useState<string | null>(null);
  const [uploadingFigure, setUploadingFigure] = useState(false);

  useEffect(() => {
    const root = workstationRef.current;
    const ribbon = root?.querySelector('.compose-ribbon') as HTMLElement | null;
    if (!root || !ribbon) return;
    const updateRibbonHeight = () => {
      root.style.setProperty('--ribbon-h', `${Math.ceil(ribbon.getBoundingClientRect().height)}px`);
    };
    updateRibbonHeight();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateRibbonHeight) : null;
    ro?.observe(ribbon);
    window.addEventListener('resize', updateRibbonHeight);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateRibbonHeight);
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // ignore storage errors
    }
  }, [prefs]);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const toggleFocusMode = useCallback(() => {
    if (onToggleFocusWriteMode) onToggleFocusWriteMode();
    else setInternalFocusMode((v) => !v);
  }, [onToggleFocusWriteMode]);

  const effectiveShowLeft = !focusWriteMode && showLeftPane;
  const effectiveShowRight = !focusWriteMode && showRightPane;

  const docSpec =
    DOCUMENT_TYPE_META[project.meta.documentType ?? 'ensayo'] ?? DOCUMENT_TYPE_META.ensayo;
  const docProfile = getDocumentProfile(project.meta.documentType);
  const docRoles = resolveDocumentRoles(project.meta.documentType, project.advisorGuidelines);

  const composeMode: ComposeWritingMode = hasActiveManualDraft(project)
    ? 'free'
    : project.composeMode === 'free'
      ? 'free'
      : 'guided';

  useEffect(() => {
    if (focusedBlockId === 'manual' && composeMode === 'free') {
      setActiveBlockKey('free');
      window.requestAnimationFrame(() => textareaRefs.current.free?.focus());
    } else if (focusedBlockId) {
      setActiveBlockKey(focusedBlockId);
    }
  }, [focusedBlockId, composeMode]);

  useEffect(() => {
    const latest = project.versionHistory?.[0]?.savedAt;
    setLastSavedTimeLabel(latest ? formatSavedTimeHHMM(latest) : null);
  }, [project.id, project.versionHistory]);

  const resolvedActiveKey = useMemo(() => {
    if (composeMode === 'free') return 'free';
    if (
      activeBlockKey === 'intro' ||
      activeBlockKey === 'conclusion' ||
      project.facets.some((f) => f.id === activeBlockKey)
    ) {
      return activeBlockKey;
    }
    return 'intro';
  }, [composeMode, activeBlockKey, project.facets]);

  const guidedJoinedText = useMemo(
    () =>
      joinGuidedBlocksToFreeText(project.intro.content, project.facets, project.conclusion.content),
    [project.intro.content, project.facets, project.conclusion.content]
  );

  // Única fuente de verdad: cuando el editor manual está activo, lee directo de `project.manualDraft`
  const freeDraft = hasActiveManualDraft(project)
    ? (project.manualDraft ?? '')
    : guidedJoinedText;

  const blockSlices: ComposeBlockSlice[] = useMemo(() => {
    if (composeMode === 'free') {
      return [{ key: 'free', label: 'Escritura libre', text: freeDraft }];
    }
    return [
      { key: 'intro', label: docSpec.introLabel, text: project.intro.content },
      ...project.facets.map((f, idx) => ({
        key: f.id,
        label: `P${idx + 1}: ${f.title || docRoles[f.kind]?.label || 'Apartado'}`,
        text: f.content,
      })),
      { key: 'conclusion', label: docSpec.conclusionLabel, text: project.conclusion.content },
    ];
  }, [
    composeMode,
    freeDraft,
    project.intro.content,
    project.facets,
    project.conclusion.content,
    docSpec,
    docRoles,
  ]);

  const activeSlice =
    blockSlices.find((b) => b.key === resolvedActiveKey) ?? blockSlices[0];

  const docStats = useMemo(
    () => computeDocumentStats(blockSlices.map((b) => b.text).join('\n\n')),
    [blockSlices]
  );

  const activeStyleReport = useMemo(
    () => analyzeActiveBlockStyle(activeSlice.key, activeSlice.label, activeSlice.text),
    [activeSlice]
  );

  const findMatches = useMemo(
    () => (showFindBar ? findTextMatches(blockSlices, findQuery, caseSensitive) : []),
    [showFindBar, blockSlices, findQuery, caseSensitive]
  );

  useEffect(() => {
    setActiveMatchIndex((prev) =>
      findMatches.length === 0 ? 0 : Math.min(prev, findMatches.length - 1)
    );
  }, [findMatches.length]);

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

  const sourceMap = useMemo(
    () => new Map(project.sources.map((s) => [s.id, s])),
    [project.sources]
  );
  const cardMap = useMemo(
    () => new Map(project.cards.map((c) => [c.id, c])),
    [project.cards]
  );

  const pushHistorySnapshot = useCallback((snap: ProseSnapshot) => {
    setUndoStack((prev) => [...prev.slice(-(MAX_UNDO_HISTORY - 1)), snap]);
    setRedoStack([]);
  }, []);

  const commitInstantHistory = useCallback(() => {
    if (typingTimerRef.current !== null) {
      window.clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }
    const snap = pendingSnapRef.current ?? captureSnapshot(project);
    pendingSnapRef.current = null;
    pushHistorySnapshot(snap);
  }, [project, pushHistorySnapshot]);

  const handleUndo = useCallback(() => {
    if (isReadOnly || undoStack.length === 0) return;
    if (typingTimerRef.current !== null) {
      window.clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
      pendingSnapRef.current = null;
    }
    const previous = undoStack[undoStack.length - 1];
    const current = captureSnapshot(project);
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r.slice(-(MAX_UNDO_HISTORY - 1)), current]);
    onChangeProject((prev) => applySnapshot(prev, previous));
  }, [isReadOnly, undoStack, project, onChangeProject]);

  const handleRedo = useCallback(() => {
    if (isReadOnly || redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    const current = captureSnapshot(project);
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((s) => [...s.slice(-(MAX_UNDO_HISTORY - 1)), current]);
    onChangeProject((prev) => applySnapshot(prev, next));
  }, [isReadOnly, redoStack, project, onChangeProject]);

  const restoreCursor = (key: string, start: number, end = start) => {
    window.requestAnimationFrame(() => {
      const el = textareaRefs.current[key];
      if (el) {
        el.focus();
        el.setSelectionRange(start, end);
      }
    });
  };

  const jumpToBlock = (key: string, selectRange?: { start: number; end: number }) => {
    setActiveBlockKey(key);
    if (key !== 'intro' && key !== 'conclusion') {
      onFocusBlock(key);
    }
    window.requestAnimationFrame(() => {
      const el = textareaRefs.current[key];
      if (el) {
        el.focus();
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (selectRange) {
          el.setSelectionRange(selectRange.start, selectRange.end);
        }
      } else {
        document.getElementById(`block-${key}`)?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      }
    });
  };

  const syncFreeDraftToProject = useCallback(
    (nextFreeText: string, citedSourceId?: string) => {
      onChangeProject((prev) =>
        applyManualDraftToProject(prev, nextFreeText, { citedSourceId })
      );
    },
    [onChangeProject]
  );

  const handleChangeComposeMode = (mode: ComposeWritingMode) => {
    if (mode === composeMode) return;
    if (mode === 'free') {
      onChangeProject((prev) => enterManualDraftMode(prev));
      window.requestAnimationFrame(() => textareaRefs.current.free?.focus());
    } else {
      onChangeProject((prev) => exitManualDraftMode(prev));
      setActiveBlockKey(
        focusedBlockId && focusedBlockId !== 'manual' ? focusedBlockId : 'intro'
      );
    }
  };

  const handleManualSaveClick = useCallback(async () => {
    if (isReadOnly || !onManualSave || savingManual) return;
    setSavingManual(true);
    try {
      const savedAtIso = await onManualSave('Guardado manual');
      if (savedAtIso) {
        const hhmm = formatSavedTimeHHMM(savedAtIso);
        if (hhmm) setLastSavedTimeLabel(hhmm);
      }
    } finally {
      setSavingManual(false);
    }
  }, [isReadOnly, onManualSave, savingManual]);

  const handleFillCoverFromProfile = () => {
    if (isReadOnly) return;
    const cover = normalizeInstitutionalCover(profile?.institutionalCover, profile);
    const today = new Date().toLocaleDateString('es-MX', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    const hasAnyCoverInfo = Boolean(
      cover.studentName ||
        cover.institution ||
        cover.facultyOrCareer ||
        cover.subject ||
        cover.advisorName ||
        cover.studentId ||
        cover.group ||
        cover.logoDataUrl
    );
    onChangeProject((prev) => ({
      ...prev,
      meta: {
        ...prev.meta,
        author: cover.studentName || prev.meta.author,
        institution: cover.institution || prev.meta.institution,
        course: cover.subject || prev.meta.course,
        instructor: cover.advisorName || prev.meta.instructor,
        date: prev.meta.date.trim() || today,
        useInstitutionalCover: true,
      },
    }));
    setShowCoverPreview(true);
    onNotify?.(
      hasAnyCoverInfo
        ? 'Portada rellenada con los datos de tu perfil y el título del ensayo.'
        : 'Portada activada. Completa tus datos en Perfil y ambiente para rellenarla automáticamente.'
    );
  };

  const resolvedCover = useMemo(
    () => resolveDocumentCover(project, profile),
    [project, profile]
  );

  const figureAnchorOptions = useMemo(
    () => [
      { id: 'intro', label: docSpec.introLabel },
      ...project.facets.map((f, i) => ({
        id: f.id,
        label: `P${i + 1}: ${f.title.trim() || `Párrafo ${i + 1}`}`,
      })),
      { id: 'conclusion', label: docSpec.conclusionLabel },
      { id: 'end', label: 'Al final del documento' },
    ],
    [docSpec.introLabel, docSpec.conclusionLabel, project.facets]
  );

  const validFigureBlockIds = useMemo(
    () => new Set(['intro', ...project.facets.map((f) => f.id), 'conclusion']),
    [project.facets]
  );

  const figuresByAnchor = useMemo(
    () => groupFiguresByAnchor(project.figures ?? [], validFigureBlockIds),
    [project.figures, validFigureBlockIds]
  );

  const handleQuickUploadFigure = async (file: File) => {
    if (isReadOnly) return;
    setUploadingFigure(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
      const targetAnchor = composeMode === 'free' ? 'end' : resolvedActiveKey;
      let createdNumber = 1;
      const newId = `fig-${Date.now()}`;
      onChangeProject((prev) => {
        const list = prev.figures ?? [];
        createdNumber = list.length + 1;
        const fig: EssayFigure = {
          id: newId,
          number: createdNumber,
          title: cleanName || `Imagen de apoyo ${createdNumber}`,
          note: 'Elaboración propia.',
          mermaidCode: '',
          pngDataUrl: compressed.dataUrl,
          width: compressed.width,
          height: compressed.height,
          layout: 'center',
          widthPercent: 75,
          anchorBlockId: targetAnchor,
          createdAt: new Date().toISOString(),
        };
        return { ...prev, figures: [...list, fig] };
      });
      setSelectedFigureId(newId);
      onNotify?.(
        `Figura ${createdNumber} agregada a la hoja. Haz clic en «Distribución» para ajustar tamaño o flotado.`
      );
    } catch (err) {
      onNotify?.(
        err instanceof Error ? err.message : 'No pudimos cargar esa imagen como figura.'
      );
    } finally {
      setUploadingFigure(false);
    }
  };

  const handleUpdateFigure = (id: string, patch: Partial<EssayFigure>) => {
    if (isReadOnly) return;
    onChangeProject((prev) => ({
      ...prev,
      figures: (prev.figures ?? []).map((f) => (f.id === id ? { ...f, ...patch } : f)),
    }));
  };

  const handleDeleteFigure = (id: string) => {
    if (isReadOnly) return;
    onChangeProject((prev) => ({
      ...prev,
      figures: (prev.figures ?? [])
        .filter((f) => f.id !== id)
        .map((f, idx) => ({ ...f, number: idx + 1 })),
    }));
    setSelectedFigureId((prev) => (prev === id ? null : prev));
    onNotify?.('Figura eliminada y numeración actualizada.');
  };

  const renderSingleFigure = (fig: EssayFigure) => (
    <ComposeFigureItem
      key={fig.id}
      figure={fig}
      anchorOptions={figureAnchorOptions}
      isSelected={selectedFigureId === fig.id}
      isReadOnly={isReadOnly}
      onToggleSelect={(id) => setSelectedFigureId((prev) => (prev === id ? null : id))}
      onUpdate={handleUpdateFigure}
      onDelete={handleDeleteFigure}
      onInsertMention={(num) =>
        insertTextIntoBlock(
          resolvedActiveKey,
          targetFromKey(resolvedActiveKey),
          `(véase Figura ${num})`
        )
      }
    />
  );

  const renderBlockProseAndFigures = (blockId: string, textareaEl: React.ReactNode) => {
    const anchored = figuresByAnchor.get(blockId) ?? [];
    if (anchored.length === 0) return textareaEl;

    const firstFloat = anchored.find((f) => isFloatedFigure(f));
    const remaining = firstFloat ? anchored.filter((f) => f.id !== firstFloat.id) : anchored;
    const floatLayout = firstFloat ? normalizeFigureLayout(firstFloat) : null;

    return (
      <>
        {firstFloat && floatLayout ? (
          <div
            className={`compose-float-row ${
              floatLayout.layout === 'float-left' ? 'is-float-left' : 'is-float-right'
            }`}
            style={{ '--float-w': `${floatLayout.widthPercent}%` } as React.CSSProperties}
          >
            <div className="compose-float-figure">{renderSingleFigure(firstFloat)}</div>
            <div className="compose-float-prose">{textareaEl}</div>
          </div>
        ) : (
          textareaEl
        )}
        {remaining.length > 0 && (
          <div className="compose-block-figures">{remaining.map(renderSingleFigure)}</div>
        )}
      </>
    );
  };

  const endFiguresList =
    composeMode === 'free' ? (project.figures ?? []) : (figuresByAnchor.get('end') ?? []);

  const targetFromKey = (key: string): 'intro' | 'conclusion' | { facetId: string } => {
    if (key === 'intro') return 'intro';
    if (key === 'conclusion') return 'conclusion';
    return { facetId: key };
  };

  const insertTextIntoBlock = (
    key: string,
    target: 'intro' | 'conclusion' | { facetId: string },
    snippet: string,
    sourceId?: string,
    replaceAtTrigger = false
  ) => {
    commitInstantHistory();
    const pos = cursorMap[key];
    const atIndex = replaceAtTrigger ? atTriggerMap[key] : null;
    let nextCursorPos = 0;

    if (composeMode === 'free' || key === 'free') {
      const res = replaceAtTrigger
        ? insertCitationReplacingTrigger(freeDraft, snippet, pos?.start, pos?.end, atIndex)
        : insertAtCursor(freeDraft, snippet, pos?.start, pos?.end);
      nextCursorPos = res.nextCursor;
      syncFreeDraftToProject(res.nextText, sourceId);
      if (replaceAtTrigger) setAtTriggerMap((m) => ({ ...m, free: null }));
      setCursorMap((m) => ({ ...m, free: { start: nextCursorPos, end: nextCursorPos } }));
      restoreCursor('free', nextCursorPos);
      return;
    }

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
    if (!pendingSnapRef.current) {
      pendingSnapRef.current = captureSnapshot(project);
    }
    if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => {
      if (pendingSnapRef.current) {
        pushHistorySnapshot(pendingSnapRef.current);
        pendingSnapRef.current = null;
      }
      typingTimerRef.current = null;
    }, 600);

    setActiveBlockKey(key);
    setCursorMap((m) => ({ ...m, [key]: { start: selectionStart, end: selectionStart } }));
    if (selectionStart > 0 && val[selectionStart - 1] === '@') {
      setAtTriggerMap((m) => ({ ...m, [key]: selectionStart - 1 }));
      setOpenConnectorMenu(null);
      setOpenCiteMenu(key);
    }
    updater(val);
  };

  const applyEditorFormat = useCallback(
    (action: EditorFormatAction) => {
      if (isReadOnly) return;
      commitInstantHistory();
      const key = resolvedActiveKey;
      const el = textareaRefs.current[key];
      const currentText =
        key === 'free'
          ? freeDraft
          : key === 'intro'
            ? project.intro.content
            : key === 'conclusion'
              ? project.conclusion.content
              : (project.facets.find((f) => f.id === key)?.content ?? '');

      const selStart = el?.selectionStart ?? cursorMap[key]?.start ?? currentText.length;
      const selEnd = el?.selectionEnd ?? cursorMap[key]?.end ?? selStart;
      const res = applyEditorFormatAction(currentText, selStart, selEnd, action);

      if (key === 'free') {
        syncFreeDraftToProject(res.nextText);
      } else {
        onChangeProject((prev) => {
          if (key === 'intro') {
            return { ...prev, intro: { ...prev.intro, content: res.nextText } };
          }
          if (key === 'conclusion') {
            return { ...prev, conclusion: { ...prev.conclusion, content: res.nextText } };
          }
          return {
            ...prev,
            facets: prev.facets.map((f) => (f.id === key ? { ...f, content: res.nextText } : f)),
          };
        });
      }

      setCursorMap((m) => ({
        ...m,
        [key]: { start: res.nextCursorStart, end: res.nextCursorEnd },
      }));
      restoreCursor(key, res.nextCursorStart, res.nextCursorEnd);
    },
    [
      isReadOnly,
      commitInstantHistory,
      resolvedActiveKey,
      freeDraft,
      syncFreeDraftToProject,
      project,
      cursorMap,
      onChangeProject,
    ]
  );

  const handleApplyClicheFix = (matchedText: string, replacement: string) => {
    if (isReadOnly) return;
    commitInstantHistory();
    const key = resolvedActiveKey;
    const replaceOnce = (txt: string) => {
      const idx = txt.toLowerCase().indexOf(matchedText.toLowerCase());
      if (idx === -1) return txt;
      const after = txt.slice(idx + matchedText.length);
      const before = txt.slice(0, idx);
      const joined = replacement
        ? `${before}${replacement}${after}`
        : `${before}${after.replace(/^\s+/, '')}`;
      return joined.replace(/ {2,}/g, ' ');
    };
    if (key === 'free') {
      syncFreeDraftToProject(replaceOnce(freeDraft));
      return;
    }
    onChangeProject((prev) => {
      if (key === 'intro') return { ...prev, intro: { ...prev.intro, content: replaceOnce(prev.intro.content) } };
      if (key === 'conclusion') {
        return { ...prev, conclusion: { ...prev.conclusion, content: replaceOnce(prev.conclusion.content) } };
      }
      return {
        ...prev,
        facets: prev.facets.map((f) => (f.id === key ? { ...f, content: replaceOnce(f.content) } : f)),
      };
    });
  };

  const handleToggleSpeak = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    const textToRead =
      activeSlice.text.trim() || blockSlices.map((b) => b.text).join('\n\n').trim();
    if (!textToRead) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(textToRead);
    utterance.lang = 'es-MX';
    utterance.rate = 0.98;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const focusMatchAt = (index: number) => {
    if (findMatches.length === 0) return;
    const bounded = ((index % findMatches.length) + findMatches.length) % findMatches.length;
    setActiveMatchIndex(bounded);
    const match = findMatches[bounded];
    jumpToBlock(match.blockKey, { start: match.start, end: match.end });
  };

  const handleReplaceOne = () => {
    if (isReadOnly || findMatches.length === 0) return;
    const match = findMatches[Math.min(activeMatchIndex, findMatches.length - 1)];
    commitInstantHistory();
    if (match.blockKey === 'free') {
      syncFreeDraftToProject(
        replaceMatchInText(freeDraft, match.start, match.end, replaceText)
      );
      return;
    }
    onChangeProject((prev) => {
      if (match.blockKey === 'intro') {
        return {
          ...prev,
          intro: {
            ...prev.intro,
            content: replaceMatchInText(prev.intro.content, match.start, match.end, replaceText),
          },
        };
      }
      if (match.blockKey === 'conclusion') {
        return {
          ...prev,
          conclusion: {
            ...prev.conclusion,
            content: replaceMatchInText(
              prev.conclusion.content,
              match.start,
              match.end,
              replaceText
            ),
          },
        };
      }
      return {
        ...prev,
        facets: prev.facets.map((f) =>
          f.id === match.blockKey
            ? { ...f, content: replaceMatchInText(f.content, match.start, match.end, replaceText) }
            : f
        ),
      };
    });
  };

  const handleReplaceAll = () => {
    if (isReadOnly || !findQuery) return;
    commitInstantHistory();
    if (composeMode === 'free') {
      syncFreeDraftToProject(
        replaceAllInText(freeDraft, findQuery, replaceText, caseSensitive).nextText
      );
      return;
    }
    onChangeProject((prev) => ({
      ...prev,
      intro: {
        ...prev.intro,
        content: replaceAllInText(prev.intro.content, findQuery, replaceText, caseSensitive)
          .nextText,
      },
      facets: prev.facets.map((f) => ({
        ...f,
        content: replaceAllInText(f.content, findQuery, replaceText, caseSensitive).nextText,
      })),
      conclusion: {
        ...prev.conclusion,
        content: replaceAllInText(prev.conclusion.content, findQuery, replaceText, caseSensitive)
          .nextText,
      },
    }));
  };

  const handleWorkspaceKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    const key = e.key.toLowerCase();
    if (key === 'b') {
      e.preventDefault();
      applyEditorFormat('bold');
    } else if (key === 'i') {
      e.preventDefault();
      applyEditorFormat('italic');
    } else if (key === 'h' || key === 'f') {
      e.preventDefault();
      setShowFindBar((v) => !v);
    } else if (key === 'z' && !e.shiftKey && undoStack.length > 0) {
      e.preventDefault();
      handleUndo();
    } else if (((key === 'z' && e.shiftKey) || key === 'y') && redoStack.length > 0) {
      e.preventDefault();
      handleRedo();
    }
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
            <Link2 size={13} strokeWidth={1.5} aria-hidden="true" /> Conectores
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
            <BookOpen size={13} strokeWidth={1.5} aria-hidden="true" /> Citar APA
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

  const isCardDragEvent = (e: React.DragEvent): boolean => {
    const types = Array.from(e.dataTransfer?.types ?? []);
    return (
      types.includes('application/x-essais-card') || types.includes('text/x-essais-card')
    );
  };

  const getDraggedCardId = (e: React.DragEvent): string =>
    e.dataTransfer.getData('application/x-essais-card') ||
    e.dataTransfer.getData('text/x-essais-card');

  const handleDeleteFacetItem = (facetId: string) => {
    if (isReadOnly || !onDeleteFacet) return;
    if (resolvedActiveKey === facetId) {
      const idx = project.facets.findIndex((f) => f.id === facetId);
      const remaining = project.facets.filter((f) => f.id !== facetId);
      const nextKey = remaining[Math.min(idx, remaining.length - 1)]?.id ?? 'intro';
      setActiveBlockKey(nextKey);
    }
    onDeleteFacet(facetId);
  };

  const bodyModeClass = [
    'compose-body',
    effectiveShowLeft ? 'has-left' : 'no-left',
    effectiveShowRight ? 'has-right' : 'no-right',
  ].join(' ');

  const sheetCssVars = {
    '--editor-font': FONT_STACK_MAP[prefs.font],
    '--editor-size': `${prefs.fontSizePt}pt`,
    '--editor-leading': String(prefs.lineHeight),
    '--editor-align': prefs.align,
    '--editor-indent': prefs.apaIndent ? '2.4em' : '0em',
    '--doc-zoom': String(prefs.zoom),
  } as React.CSSProperties;

  const wordTarget = project.advisorGuidelines?.wordCountTarget;

  return (
    <section
      ref={workstationRef}
      className="compose-workstation"
      onKeyDown={handleWorkspaceKeyDown}
    >
      <ComposeRibbon
        prefs={prefs}
        onChangePrefs={setPrefs}
        canUndo={undoStack.length > 0}
        canRedo={redoStack.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onFormat={applyEditorFormat}
        sources={project.sources}
        onInsertConnector={(phrase) =>
          insertTextIntoBlock(resolvedActiveKey, targetFromKey(resolvedActiveKey), phrase)
        }
        onInsertCitation={(src, style) =>
          insertInlineCitation(resolvedActiveKey, targetFromKey(resolvedActiveKey), src, style)
        }
        onOpenDiagrams={() => setShowDiagramModal(true)}
        onTriggerImageUpload={() => figureFileInputRef.current?.click()}
        uploadingImage={uploadingFigure}
        showFindBar={showFindBar}
        onToggleFindBar={() => setShowFindBar((v) => !v)}
        isSpeaking={isSpeaking}
        onToggleSpeak={handleToggleSpeak}
        activeBlockLabel={activeSlice.label}
        activeBlockHasText={activeSlice.text.trim().length > 0}
        styleReport={activeStyleReport}
        onApplyClicheFix={handleApplyClicheFix}
        showLeftPane={showLeftPane}
        showRightPane={showRightPane}
        onToggleLeftPane={() => {
          if (focusWriteMode) {
            toggleFocusMode();
            setShowLeftPane(true);
          } else {
            setShowLeftPane((v) => !v);
          }
        }}
        onToggleRightPane={() => {
          if (focusWriteMode) {
            toggleFocusMode();
            setShowRightPane(true);
          } else {
            setShowRightPane((v) => !v);
          }
        }}
        focusWriteMode={focusWriteMode}
        onToggleFocusMode={toggleFocusMode}
        composeMode={composeMode}
        onChangeComposeMode={handleChangeComposeMode}
        showCoverPreview={showCoverPreview}
        onFillCoverFromProfile={handleFillCoverFromProfile}
        onManualSave={onManualSave ? handleManualSaveClick : undefined}
        savingManual={savingManual}
        lastSavedTimeLabel={lastSavedTimeLabel}
        versionHistory={project.versionHistory ?? []}
        onRestoreVersion={onRestoreVersion}
        isReadOnly={isReadOnly}
      />

      {showFindBar && (
        <ComposeFindBar
          query={findQuery}
          replacement={replaceText}
          caseSensitive={caseSensitive}
          matchCount={findMatches.length}
          activeMatchIndex={activeMatchIndex}
          onChangeQuery={setFindQuery}
          onChangeReplacement={setReplaceText}
          onToggleCaseSensitive={() => setCaseSensitive((v) => !v)}
          onPrev={() => focusMatchAt(activeMatchIndex - 1)}
          onNext={() => focusMatchAt(activeMatchIndex + 1)}
          onReplaceOne={handleReplaceOne}
          onReplaceAll={handleReplaceAll}
          onClose={() => setShowFindBar(false)}
          isReadOnly={isReadOnly}
        />
      )}

      <div className={bodyModeClass}>
        {effectiveShowLeft && (
          <aside className="compose-left-pane no-print" aria-label="Esquema y fichero">
            <div className="compose-left-tabs">
              <div className="seg-group stretch" role="tablist" aria-label="Navegación lateral">
                <button
                  type="button"
                  role="tab"
                  aria-selected={leftPaneTab === 'outline'}
                  className={leftPaneTab === 'outline' ? 'seg-tab active' : 'seg-tab'}
                  onClick={() => setLeftPaneTab('outline')}
                >
                  <ListTree size={13} strokeWidth={1.6} aria-hidden="true" /> Esquema
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={leftPaneTab === 'research'}
                  className={leftPaneTab === 'research' ? 'seg-tab active' : 'seg-tab'}
                  onClick={() => setLeftPaneTab('research')}
                >
                  <Layers size={13} strokeWidth={1.6} aria-hidden="true" /> Fichero ({project.cards.length})
                </button>
              </div>
            </div>

            {leftPaneTab === 'outline' ? (
              <nav className="compose-outline-list" aria-label="Esquema del documento">
                <div className="outline-doc-title">
                  <span className="muted-xs">{docSpec.label}</span>
                  <strong>{project.meta.title.trim() || `Título de tu ${docSpec.label.toLowerCase()}`}</strong>
                </div>

                {blockSlices.map((slice) => {
                  const wc = countWords(slice.text);
                  const isActive = resolvedActiveKey === slice.key;
                  const canDeleteSlice =
                    !isReadOnly &&
                    Boolean(onDeleteFacet) &&
                    slice.key !== 'intro' &&
                    slice.key !== 'conclusion';
                  return (
                    <div key={slice.key} className="compose-outline-row">
                      <button
                        type="button"
                        className={`compose-outline-item ${isActive ? 'active' : ''}`}
                        onClick={() => jumpToBlock(slice.key)}
                      >
                        <span className="outline-item-label">{slice.label}</span>
                        <span className="outline-item-words mono-num">{wc} pal.</span>
                      </button>
                      {canDeleteSlice && (
                        <button
                          type="button"
                          className="icon-action sm outline-delete-btn"
                          onClick={() => handleDeleteFacetItem(slice.key)}
                          aria-label={`Eliminar ${slice.label}`}
                          title={`Eliminar ${slice.label}`}
                        >
                          <Trash2 size={13} strokeWidth={1.6} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  );
                })}

                {!isReadOnly && (
                  <button
                    type="button"
                    className="action-outline sm outline-add-btn"
                    onClick={() => onAddFacet('juicio_propio')}
                  >
                    <Plus size={13} strokeWidth={1.6} aria-hidden="true" /> {docProfile.stage6.addBlockBtnLabel}
                  </button>
                )}
              </nav>
            ) : (
              <div className="compose-left-research">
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
              </div>
            )}
          </aside>
        )}

        <div className="compose-desk">
          <div
            className={`compose-ruler no-print ${prefs.pageMode === 'pageless' ? 'is-pageless' : ''}`}
            aria-hidden="true"
          >
            <div className="compose-ruler-track">
              {prefs.pageMode === 'page' && <span className="ruler-margin-left" />}
              <div className="ruler-ticks">
                {RULER_TICKS_CM.map((cm) => (
                  <span key={cm} className="ruler-cm">
                    <span className="ruler-cm-num mono-num">{cm}</span>
                  </span>
                ))}
              </div>
              {prefs.pageMode === 'page' && <span className="ruler-margin-right" />}
            </div>
          </div>

          <div
            className={`compose-paper-sheet ${prefs.pageMode === 'pageless' ? 'is-pageless' : ''} ${
              sheetDragOver ? 'sheet-drag-over' : ''
            }`}
            style={sheetCssVars}
            onClick={() => setSelectedFigureId(null)}
            onDragOver={(e) => {
              if (!isCardDragEvent(e)) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = 'copy';
              setSheetDragOver(true);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                setSheetDragOver(false);
                setDragOverId(null);
              }
            }}
            onDrop={(e) => {
              const cardId = getDraggedCardId(e);
              setSheetDragOver(false);
              setDragOverId(null);
              if (!cardId) return;
              e.preventDefault();
              const dropTarget =
                composeMode === 'free' ? (project.facets[0]?.id ?? 'intro') : resolvedActiveKey;
              onDropCardOnFacet(dropTarget, cardId);
            }}
          >
            {showCoverPreview && (
              <section className="compose-cover-card" aria-label="Vista de portada institucional">
                <div className="compose-cover-bar no-print">
                  <span className="part-badge">Portada institucional APA 7</span>
                  <div className="row-actions-compact">
                    <button
                      type="button"
                      className="action-outline sm"
                      onClick={handleFillCoverFromProfile}
                    >
                      Actualizar con mi perfil
                    </button>
                    <button
                      type="button"
                      className="action-quiet sm"
                      onClick={() => setShowCoverPreview(false)}
                    >
                      Ocultar
                    </button>
                  </div>
                </div>
                <div className="compose-cover-preview-body">
                  <div className="compose-cover-zone-top">
                    {resolvedCover.logoDataUrl && (
                      <img
                        src={resolvedCover.logoDataUrl}
                        alt="Escudo institucional"
                        className="compose-cover-logo"
                      />
                    )}
                    {resolvedCover.headerLines[0] && (
                      <p className="compose-cover-inst">{resolvedCover.headerLines[0]}</p>
                    )}
                    {resolvedCover.headerLines.slice(1).map((line, i) => (
                      <p key={i} className="compose-cover-faculty">
                        {line}
                      </p>
                    ))}
                  </div>
                  <div className="compose-cover-zone-center">
                    {resolvedCover.documentTypeLabel && (
                      <p className="compose-cover-doctype">{resolvedCover.documentTypeLabel}</p>
                    )}
                    <h2 className="compose-cover-title">
                      {project.meta.title.trim() || `Título de tu ${docSpec.label.toLowerCase()}`}
                    </h2>
                  </div>
                  <div className="compose-cover-meta-list">
                    {resolvedCover.metaEntries.map((entry, i) => (
                      <p key={i}>
                        <strong>{entry.label}:</strong> {entry.value}
                      </p>
                    ))}
                  </div>
                  {resolvedCover.dateLine && (
                    <p className="compose-cover-date">{resolvedCover.dateLine}</p>
                  )}
                </div>
              </section>
            )}

            <header className="compose-sheet-header">
              <div className="compose-running-head">
                <span className="muted-xs mono-num">
                  {docSpec.label.toUpperCase()} · {docStats.wordCount} PALABRAS · ~{docStats.estimatedPages}{' '}
                  {docStats.estimatedPages === 1 ? 'PÁG.' : 'PÁGS.'} APA
                </span>
                {(project.etapa3.refinedProblem || project.etapa1.initialProblem) && (
                  <button
                    type="button"
                    className="action-quiet sm"
                    onClick={() => setShowCompass((v) => !v)}
                  >
                    <Compass size={13} strokeWidth={1.6} aria-hidden="true" />{' '}
                    {showCompass ? 'Ocultar brújula' : 'Ver brújula'}
                  </button>
                )}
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

              {showCompass && (project.etapa3.refinedProblem || project.etapa1.initialProblem) && (
                <div className="compass-strip">
                  <Compass size={14} strokeWidth={1.5} aria-hidden="true" />
                  <span>
                    <strong>Brújula:</strong>{' '}
                    {project.etapa3.refinedProblem || project.etapa1.initialProblem}
                  </span>
                </div>
              )}
            </header>

            {composeMode === 'free' ? (
              <article id="block-free" className="compose-doc-section is-active">
                <div className="doc-section-bar no-print">
                  <span className="part-badge">Escritura libre continua</span>
                  <div className="row-end wrap-row">
                    <span className="muted-xs mono-num">{countWords(freeDraft)} pal.</span>
                    {renderConnectorMenu('free', 'intro')}
                    {renderCiteMenu('free', 'intro')}
                  </div>
                </div>
                <textarea
                  ref={(el) => {
                    textareaRefs.current.free = el;
                  }}
                  spellCheck
                  lang="es"
                  className="compose-prose compose-free-prose"
                  aria-label="Redacción en escritura libre continua"
                  rows={16}
                  placeholder="Escribe de corrido como en un documento en blanco. Separa tus párrafos con una línea en blanco si luego quieres verlos organizados en modo Guiada…"
                  value={freeDraft}
                  onFocus={() => setActiveBlockKey('free')}
                  onSelect={(e) => {
                    const start = e.currentTarget.selectionStart;
                    const end = e.currentTarget.selectionEnd;
                    setActiveBlockKey('free');
                    setCursorMap((m) => ({ ...m, free: { start, end } }));
                  }}
                  onChange={(e) =>
                    handleProseChange('free', e.target.value, e.target.selectionStart, (nextVal) =>
                      syncFreeDraftToProject(nextVal)
                    )
                  }
                />
              </article>
            ) : (
              <>
            <article
              id="block-intro"
              className={`compose-doc-section ${resolvedActiveKey === 'intro' ? 'is-active' : ''} ${
                dragOverId === 'intro' ? 'drag-over' : ''
              } ${recentlyInsertedBlockId === 'intro' ? 'just-inserted' : ''}`}
              onClick={() => {
                setActiveBlockKey('intro');
                onFocusBlock('intro');
              }}
              onFocus={() => {
                setActiveBlockKey('intro');
                onFocusBlock('intro');
              }}
              onDragOver={(e) => {
                if (!isCardDragEvent(e)) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = 'copy';
                setDragOverId('intro');
                setSheetDragOver(true);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  setDragOverId((prev) => (prev === 'intro' ? null : prev));
                }
              }}
              onDrop={(e) => {
                const cardId = getDraggedCardId(e);
                setDragOverId(null);
                setSheetDragOver(false);
                if (!cardId) return;
                e.preventDefault();
                e.stopPropagation();
                onDropCardOnFacet('intro', cardId);
              }}
            >
              <div className="doc-section-bar no-print">
                <span className="part-badge">{docSpec.introLabel}</span>
                <div className="row-end wrap-row">
                  <span className="muted-xs mono-num">
                    {countWords(project.intro.content)} pal.
                  </span>
                  {renderConnectorMenu('intro', 'intro')}
                  {renderCiteMenu('intro', 'intro')}
                </div>
              </div>
              {project.intro.planHook && (
                <p className="plan-whisper">Plan: {project.intro.planHook}</p>
              )}
              {renderBlockProseAndFigures(
                'intro',
                <textarea
                  ref={(el) => {
                    textareaRefs.current.intro = el;
                  }}
                  spellCheck
                  lang="es"
                  className="compose-prose"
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
                      onChangeProject((p) => ({
                        ...p,
                        composeMode: 'guided',
                        manualDraft: undefined,
                        intro: { ...p.intro, content: nextVal },
                      }))
                    )
                  }
                />
              )}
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
                  className={`compose-doc-section ${
                    resolvedActiveKey === facet.id || focusedBlockId === facet.id ? 'is-active' : ''
                  } ${dragOverId === facet.id ? 'drag-over' : ''} ${
                    isInserted ? 'just-inserted' : ''
                  }`}
                  onClick={() => {
                    setActiveBlockKey(facet.id);
                    onFocusBlock(facet.id);
                  }}
                  onFocus={() => {
                    setActiveBlockKey(facet.id);
                    onFocusBlock(facet.id);
                  }}
                  onDragOver={(e) => {
                    if (!isCardDragEvent(e)) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'copy';
                    setDragOverId(facet.id);
                    setSheetDragOver(true);
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                      setDragOverId((prev) => (prev === facet.id ? null : prev));
                    }
                  }}
                  onDrop={(e) => {
                    const cardId = getDraggedCardId(e);
                    setDragOverId(null);
                    setSheetDragOver(false);
                    if (!cardId) return;
                    e.preventDefault();
                    e.stopPropagation();
                    onDropCardOnFacet(facet.id, cardId);
                  }}
                >
                  <div className="doc-section-bar no-print">
                    <span className="part-badge dev mono-num">
                      P{idx + 1}: {roleInfo.label}
                    </span>
                    <div className="row-end wrap-row">
                      <span className="muted-xs mono-num">{countWords(facet.content)} pal.</span>
                      {renderConnectorMenu(facet.id, { facetId: facet.id })}
                      {renderCiteMenu(facet.id, { facetId: facet.id })}
                      {!isReadOnly && onDeleteFacet && (
                        <button
                          type="button"
                          className="icon-action sm"
                          aria-label={`Eliminar párrafo P${idx + 1}`}
                          title={`Eliminar P${idx + 1}: ${facet.title}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteFacetItem(facet.id);
                          }}
                        >
                          <Trash2 size={14} strokeWidth={1.6} aria-hidden="true" />
                        </button>
                      )}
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

                  {renderBlockProseAndFigures(
                    facet.id,
                    <textarea
                      ref={(el) => {
                        textareaRefs.current[facet.id] = el;
                      }}
                      spellCheck
                      lang="es"
                      className="compose-prose"
                      aria-label={`Redacción del apartado ${idx + 1}: ${facet.title}`}
                      rows={5}
                      placeholder={docProfile.stage6.facetPlaceholder}
                      value={facet.content}
                      onSelect={(e) => {
                        const start = e.currentTarget.selectionStart;
                        const end = e.currentTarget.selectionEnd;
                        setActiveBlockKey(facet.id);
                        setCursorMap((m) => ({ ...m, [facet.id]: { start, end } }));
                      }}
                      onChange={(e) =>
                        handleProseChange(
                          facet.id,
                          e.target.value,
                          e.target.selectionStart,
                          (nextVal) =>
                            onChangeProject((p) => ({
                              ...p,
                              composeMode: 'guided',
                              manualDraft: undefined,
                              facets: p.facets.map((f) =>
                                f.id === facet.id ? { ...f, content: nextVal } : f
                              ),
                            }))
                        )
                      }
                    />
                  )}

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
                                            linkedCardIds: f.linkedCardIds.filter(
                                              (id) => id !== c.id
                                            ),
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

            <div className="compose-add-row no-print">
              <button
                type="button"
                className="action-outline sm"
                onClick={() => onAddFacet('juicio_propio')}
              >
                <Plus size={14} strokeWidth={1.6} aria-hidden="true" />{' '}
                {docProfile.stage6.addBlockBtnLabel}
              </button>
            </div>

            <article
              id="block-conclusion"
              className={`compose-doc-section ${
                resolvedActiveKey === 'conclusion' ? 'is-active' : ''
              } ${dragOverId === 'conclusion' ? 'drag-over' : ''} ${
                recentlyInsertedBlockId === 'conclusion' ? 'just-inserted' : ''
              }`}
              onClick={() => {
                setActiveBlockKey('conclusion');
                onFocusBlock('conclusion');
              }}
              onFocus={() => {
                setActiveBlockKey('conclusion');
                onFocusBlock('conclusion');
              }}
              onDragOver={(e) => {
                if (!isCardDragEvent(e)) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = 'copy';
                setDragOverId('conclusion');
                setSheetDragOver(true);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  setDragOverId((prev) => (prev === 'conclusion' ? null : prev));
                }
              }}
              onDrop={(e) => {
                const cardId = getDraggedCardId(e);
                setDragOverId(null);
                setSheetDragOver(false);
                if (!cardId) return;
                e.preventDefault();
                e.stopPropagation();
                onDropCardOnFacet('conclusion', cardId);
              }}
            >
              <div className="doc-section-bar no-print">
                <span className="part-badge end">{docSpec.conclusionLabel}</span>
                <div className="row-end wrap-row">
                  <span className="muted-xs mono-num">
                    {countWords(project.conclusion.content)} pal.
                  </span>
                  {renderConnectorMenu('conclusion', 'conclusion')}
                  {renderCiteMenu('conclusion', 'conclusion')}
                </div>
              </div>
              {project.conclusion.planSynthesis && (
                <p className="plan-whisper">Plan: {project.conclusion.planSynthesis}</p>
              )}
              {renderBlockProseAndFigures(
                'conclusion',
                <textarea
                  ref={(el) => {
                    textareaRefs.current.conclusion = el;
                  }}
                  spellCheck
                  lang="es"
                  className="compose-prose"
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
                    handleProseChange(
                      'conclusion',
                      e.target.value,
                      e.target.selectionStart,
                      (nextVal) =>
                        onChangeProject((p) => ({
                          ...p,
                          composeMode: 'guided',
                          manualDraft: undefined,
                          conclusion: { ...p.conclusion, content: nextVal },
                        }))
                    )
                  }
                />
              )}
            </article>
              </>
            )}

            {endFiguresList.length > 0 && (
              <section className="compose-figures-end" aria-label="Figuras en el documento">
                <div className="compose-block-figures">
                  {endFiguresList.map(renderSingleFigure)}
                </div>
              </section>
            )}

            <div className="compose-footer-wrap">{footer}</div>
          </div>
        </div>

        {effectiveShowRight && (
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
      </div>

      <footer className="compose-statusbar no-print" aria-label="Estado del manuscrito">
        <div className="statusbar-group">
          <span className="statusbar-active mono-num">{activeSlice.label}</span>
          <span className="statusbar-sep" aria-hidden="true">·</span>
          <span className="mono-num">
            {docStats.estimatedPages} {docStats.estimatedPages === 1 ? 'pág.' : 'págs.'} APA
          </span>
          <span className="statusbar-sep" aria-hidden="true">·</span>
          <span className="mono-num">
            {wordTarget
              ? `${diagnostics.totalWords}/${wordTarget} pal.`
              : `${diagnostics.totalWords} pal.`}
          </span>
          <span className="statusbar-sep hide-compact" aria-hidden="true">·</span>
          <span className="mono-num hide-compact">{docStats.charCount} car.</span>
          <span className="statusbar-sep hide-compact" aria-hidden="true">·</span>
          <span className="mono-num hide-compact">~{docStats.readingMinutes} min lectura</span>
        </div>

        <div className="statusbar-group">
          <span className="mono-num">Voz propia {diagnostics.ownVoicePercent}%</span>
          <span className="statusbar-sep" aria-hidden="true">·</span>
          <span className="mono-num">{diagnostics.usedSourceIds.length} citas APA</span>
        </div>

        <div className="statusbar-group">
          <button
            type="button"
            className="ribbon-btn sm"
            onClick={() =>
              setPrefs((p) => ({
                ...p,
                pageMode: p.pageMode === 'page' ? 'pageless' : 'page',
              }))
            }
            title="Alternar vista de hoja Carta o ancho completo"
          >
            {prefs.pageMode === 'page' ? (
              <Maximize2 size={12} strokeWidth={1.6} aria-hidden="true" />
            ) : (
              <FileText size={12} strokeWidth={1.6} aria-hidden="true" />
            )}
            <span>{prefs.pageMode === 'page' ? 'Carta' : 'Ancho total'}</span>
          </button>

          <div className="ribbon-stepper" aria-label="Zoom de lectura">
            <button
              type="button"
              className="ribbon-btn sm"
              disabled={prefs.zoom <= 0.9}
              onClick={() =>
                setPrefs((p) => ({ ...p, zoom: Math.max(0.9, Number((p.zoom - 0.05).toFixed(2))) }))
              }
              aria-label="Alejar"
            >
              <Minus size={11} strokeWidth={1.7} aria-hidden="true" />
            </button>
            <span className="ribbon-size-readout mono-num">{Math.round(prefs.zoom * 100)}%</span>
            <button
              type="button"
              className="ribbon-btn sm"
              disabled={prefs.zoom >= 1.25}
              onClick={() =>
                setPrefs((p) => ({ ...p, zoom: Math.min(1.25, Number((p.zoom + 0.05).toFixed(2))) }))
              }
              aria-label="Acercar"
            >
              <Plus size={11} strokeWidth={1.7} aria-hidden="true" />
            </button>
          </div>
        </div>
      </footer>

      <input
        ref={figureFileInputRef}
        type="file"
        accept="image/*"
        className="sr-hidden"
        aria-label="Subir imagen o figura a la hoja de escritura"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleQuickUploadFigure(f);
          e.target.value = '';
        }}
      />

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
              defaultAnchorBlockId={composeMode === 'free' ? 'end' : resolvedActiveKey}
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
