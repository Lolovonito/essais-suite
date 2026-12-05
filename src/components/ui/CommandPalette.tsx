import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AtSign,
  BookOpen,
  Compass,
  Crown,
  Eye,
  FileDown,
  FileText,
  FileUp,
  FileWarning,
  Globe,
  Home,
  Info,
  Layers,
  Moon,
  Plus,
  Printer,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Upload,
} from 'lucide-react';
import type {
  AuroraTheme,
  EssayProject,
  HubSection,
  MaturityLevel,
  StageId,
} from '../../core/types.ts';
import {
  buildCommandCatalog,
  filterCommands,
  type CommandDescriptor,
} from '../../services/commands/commandPaletteEngine.ts';
import { ModalDialog } from './ModalDialog.tsx';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  viewMode: 'hub' | 'studio';
  projects: EssayProject[];
  activeProject: EssayProject | null;
  stageMaturity?: Record<StageId, MaturityLevel>;
  theme: AuroraTheme;
  focusWriteMode?: boolean;
  onGoHub: (section: HubSection) => void;
  onOpenProjectAtStage: (projectId: string, stage: StageId) => void;
  onQuickCreate: () => void;
  onSelectTheme: (theme: AuroraTheme) => void;
  onInsertCitation?: () => void;
  onOpenSourceReader?: () => void;
  onImportBibRis?: () => void;
  onRunVoiceAudit?: () => void;
  onCheckOrphanCitations?: () => void;
  onToggleFocusMode?: () => void;
  onExportDocx?: () => void;
  onExportPdf?: () => void;
  onUploadDocument?: () => void;
  onToggleWorkflowMode?: () => void;
}

function renderCommandIcon(item: CommandDescriptor): React.ReactNode {
  switch (item.iconKey) {
    case 'roman':
      return (
        <span className="cmd-roman-badge" aria-hidden="true">
          {item.roman}
        </span>
      );
    case 'home':
      return <Home size={15} strokeWidth={1.5} aria-hidden="true" />;
    case 'globe':
      return <Globe size={15} strokeWidth={1.5} aria-hidden="true" />;
    case 'compass':
      return <Compass size={15} strokeWidth={1.5} aria-hidden="true" />;
    case 'layers':
      return <Layers size={15} strokeWidth={1.5} aria-hidden="true" />;
    case 'book':
      return <BookOpen size={15} strokeWidth={1.5} aria-hidden="true" />;
    case 'crown':
      return <Crown size={15} strokeWidth={1.5} aria-hidden="true" />;
    case 'settings':
      return <Settings size={15} strokeWidth={1.5} aria-hidden="true" />;
    case 'info':
      return <Info size={15} strokeWidth={1.5} aria-hidden="true" />;
    case 'at':
      return <AtSign size={15} strokeWidth={1.5} aria-hidden="true" />;
    case 'reader':
      return <BookOpen size={15} strokeWidth={1.5} aria-hidden="true" />;
    case 'bib':
      return <Upload size={15} strokeWidth={1.5} aria-hidden="true" />;
    case 'voice':
      return <ShieldCheck size={15} strokeWidth={1.5} aria-hidden="true" />;
    case 'orphan':
      return <FileWarning size={15} strokeWidth={1.5} aria-hidden="true" />;
    case 'focus':
      return <Eye size={15} strokeWidth={1.5} aria-hidden="true" />;
    case 'docx':
      return <FileDown size={15} strokeWidth={1.5} aria-hidden="true" />;
    case 'pdf':
      return <Printer size={15} strokeWidth={1.5} aria-hidden="true" />;
    case 'plus':
      return <Plus size={15} strokeWidth={1.5} aria-hidden="true" />;
    case 'upload':
      return <FileUp size={15} strokeWidth={1.5} aria-hidden="true" />;
    case 'workflow':
      return <SlidersHorizontal size={15} strokeWidth={1.5} aria-hidden="true" />;
    case 'theme':
      return item.meta === 'Claro' ? (
        <Sun size={15} strokeWidth={1.5} aria-hidden="true" />
      ) : (
        <Moon size={15} strokeWidth={1.5} aria-hidden="true" />
      );
    default:
      return <FileText size={15} strokeWidth={1.5} aria-hidden="true" />;
  }
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  viewMode,
  projects,
  activeProject,
  stageMaturity,
  theme,
  focusWriteMode = false,
  onGoHub,
  onOpenProjectAtStage,
  onQuickCreate,
  onSelectTheme,
  onInsertCitation,
  onOpenSourceReader,
  onImportBibRis,
  onRunVoiceAudit,
  onCheckOrphanCitations,
  onToggleFocusMode,
  onExportDocx,
  onExportPdf,
  onUploadDocument,
  onToggleWorkflowMode,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const catalog = useMemo(
    () =>
      buildCommandCatalog({
        viewMode,
        activeProject,
        projects,
        stageMaturity,
        theme,
        focusWriteMode,
      }),
    [viewMode, activeProject, projects, stageMaturity, theme, focusWriteMode]
  );

  const filtered = useMemo(() => filterCommands(catalog, query), [catalog, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    itemRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const grouped = useMemo(() => {
    const map = new Map<string, Array<{ item: CommandDescriptor; flatIndex: number }>>();
    filtered.forEach((item, flatIndex) => {
      const bucket = map.get(item.group) ?? [];
      bucket.push({ item, flatIndex });
      map.set(item.group, bucket);
    });
    return Array.from(map.entries());
  }, [filtered]);

  const executeCommand = (item: CommandDescriptor) => {
    if (item.id.startsWith('stage-') && item.stageId && item.projectId) {
      onOpenProjectAtStage(item.projectId, item.stageId);
      return;
    }
    if (item.id.startsWith('proj-') && item.projectId) {
      onOpenProjectAtStage(item.projectId, 6);
      return;
    }
    switch (item.id) {
      case 'nav-inicio':
        onGoHub('inicio');
        break;
      case 'nav-explorar':
        onGoHub('explorar');
        break;
      case 'nav-ejemplos':
        onGoHub('ejemplos');
        break;
      case 'nav-ajustes':
        onGoHub('ajustes');
        break;
      case 'nav-planes':
        onGoHub('planes');
        break;
      case 'nav-curiosidad':
        onGoHub('curiosidad');
        break;
      case 'nav-guia':
        onGoHub('guia');
        break;
      case 'studio-insert-cite':
        onInsertCitation?.();
        break;
      case 'studio-open-reader':
        onOpenSourceReader?.();
        break;
      case 'studio-import-bib':
        onImportBibRis?.();
        break;
      case 'studio-voice-audit':
        onRunVoiceAudit?.();
        break;
      case 'studio-orphan-citations':
        onCheckOrphanCitations?.();
        break;
      case 'studio-toggle-focus':
        onToggleFocusMode?.();
        break;
      case 'studio-export-docx':
        onExportDocx?.();
        break;
      case 'studio-export-pdf':
        onExportPdf?.();
        break;
      case 'global-new-work':
        onQuickCreate();
        break;
      case 'global-upload-doc':
        if (onUploadDocument) onUploadDocument();
        else onGoHub('subir');
        break;
      case 'global-toggle-theme':
        onSelectTheme(theme === 'nocturno' ? 'cielo' : 'nocturno');
        break;
      case 'global-toggle-workflow':
        onToggleWorkflowMode?.();
        break;
      default:
        break;
    }
  };

  return (
    <ModalDialog open={open} size="cmd" label="Paleta de comandos" onClose={onClose}>
      <div className="cmd-surface">
        <div className="cmd-head">
          <Search size={15} strokeWidth={1.5} className="search-ico" aria-hidden="true" />
          <label htmlFor="essais-cmd-input" className="sr-hidden">
            Buscar acción, etapa o documento
          </label>
          <input
            ref={inputRef}
            id="essais-cmd-input"
            type="text"
            className="cmd-input"
            autoComplete="off"
            spellCheck={false}
            placeholder="Buscar etapa, insertar cita @, importar .bib, exportar Word/PDF…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' && filtered.length > 0) {
                e.preventDefault();
                setActiveIndex((idx) => (idx + 1) % filtered.length);
              } else if (e.key === 'ArrowUp' && filtered.length > 0) {
                e.preventDefault();
                setActiveIndex((idx) => (idx - 1 + filtered.length) % filtered.length);
              } else if (e.key === 'Enter' && filtered[activeIndex]) {
                e.preventDefault();
                const chosen = filtered[activeIndex];
                onClose();
                executeCommand(chosen);
              } else if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              }
            }}
          />
          <kbd>Esc</kbd>
        </div>

        <ul className="cmd-list" role="listbox" aria-label="Comandos disponibles">
          {grouped.length === 0 ? (
            <li className="cmd-group-label">Sin coincidencias para «{query}».</li>
          ) : (
            grouped.map(([groupName, entries]) => (
              <React.Fragment key={groupName}>
                <li className="cmd-group-label" role="presentation">
                  {groupName}
                </li>
                {entries.map(({ item, flatIndex }) => {
                  const isActive = flatIndex === activeIndex;
                  return (
                    <li key={item.id} role="option" aria-selected={isActive}>
                      <button
                        ref={(el) => {
                          itemRefs.current[flatIndex] = el;
                        }}
                        type="button"
                        className={`cmd-item ${isActive ? 'is-active' : ''}`}
                        onMouseEnter={() => setActiveIndex(flatIndex)}
                        onClick={() => {
                          onClose();
                          executeCommand(item);
                        }}
                      >
                        <span className="cmd-item-left">
                          {renderCommandIcon(item)}
                          <span>{item.label}</span>
                        </span>
                        {item.meta && <span className="cmd-item-meta">{item.meta}</span>}
                      </button>
                    </li>
                  );
                })}
              </React.Fragment>
            ))
          )}
        </ul>

        <div className="cmd-foot" aria-hidden="true">
          <span>
            <kbd>↑</kbd> <kbd>↓</kbd> navegar · <kbd>Enter</kbd> ejecutar
          </span>
          <span>
            <kbd>Esc</kbd> cerrar
          </span>
        </div>
      </div>
    </ModalDialog>
  );
};
