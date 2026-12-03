import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Compass,
  Crown,
  FileText,
  Globe,
  Home,
  Info,
  Layers,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
} from 'lucide-react';
import type {
  AuroraTheme,
  EssayProject,
  HubSection,
  MaturityLevel,
  StageId,
} from '../../core/types.ts';
import { ModalDialog } from './ModalDialog.tsx';

interface CommandAction {
  id: string;
  group: string;
  label: string;
  meta?: string;
  icon: React.ReactNode;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  viewMode: 'hub' | 'studio';
  projects: EssayProject[];
  activeProject: EssayProject | null;
  stageMaturity?: Record<StageId, MaturityLevel>;
  theme: AuroraTheme;
  onGoHub: (section: HubSection) => void;
  onOpenProjectAtStage: (projectId: string, stage: StageId) => void;
  onQuickCreate: () => void;
  onSelectTheme: (theme: AuroraTheme) => void;
}

const STAGES: Array<{ id: StageId; roman: string; label: string }> = [
  { id: 1, roman: 'I', label: 'Selección del tema o problema' },
  { id: 2, roman: 'II', label: 'Consulta de fuentes y fichas' },
  { id: 3, roman: 'III', label: 'Reconsideración y postura' },
  { id: 4, roman: 'IV', label: 'Análisis y mapa de ideas' },
  { id: 5, roman: 'V', label: 'Planeación y esqueleto' },
  { id: 6, roman: 'VI', label: 'Composición del ensayo' },
  { id: 7, roman: 'VII', label: 'Revisión y entrega APA 7' },
];

const MATURITY_LABEL: Record<MaturityLevel, string> = {
  solido: 'Completa',
  en_curso: 'En curso',
  pendiente: 'Pendiente',
};

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  viewMode,
  projects,
  activeProject,
  stageMaturity,
  theme,
  onGoHub,
  onOpenProjectAtStage,
  onQuickCreate,
  onSelectTheme,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const actions = useMemo<CommandAction[]>(() => {
    const targetProject = activeProject ?? projects[0] ?? null;
    const list: CommandAction[] = [];

    if (targetProject) {
      for (const st of STAGES) {
        const mat = stageMaturity?.[st.id];
        list.push({
          id: `stage-${st.id}`,
          group: 'Etapas del ensayo activo',
          label: st.label,
          meta: mat ? MATURITY_LABEL[mat] : `Etapa ${st.roman}`,
          icon: (
            <span className="cmd-roman-badge" aria-hidden="true">
              {st.roman}
            </span>
          ),
          run: () => onOpenProjectAtStage(targetProject.id, st.id),
        });
      }
    }

    list.push(
      {
        id: 'nav-inicio',
        group: 'Salas del vestíbulo',
        label: 'Ir a Mesa de ensayos',
        meta: viewMode === 'hub' ? 'Aquí' : 'Vestíbulo',
        icon: <Home size={15} strokeWidth={1.5} aria-hidden="true" />,
        run: () => onGoHub('inicio'),
      },
      {
        id: 'nav-explorar',
        group: 'Salas del vestíbulo',
        label: 'Explorar biblioteca pública',
        meta: 'Comunidad',
        icon: <Globe size={15} strokeWidth={1.5} aria-hidden="true" />,
        run: () => onGoHub('explorar'),
      },
      {
        id: 'nav-curiosidad',
        group: 'Salas del vestíbulo',
        label: 'Abrir Ideas para tu ensayo',
        meta: 'Temas',
        icon: <Compass size={15} strokeWidth={1.5} aria-hidden="true" />,
        run: () => onGoHub('curiosidad'),
      },
      {
        id: 'nav-ejemplos',
        group: 'Salas del vestíbulo',
        label: 'Ver ejemplos y plantillas de uso',
        meta: 'Referencia',
        icon: <Layers size={15} strokeWidth={1.5} aria-hidden="true" />,
        run: () => onGoHub('ejemplos'),
      },
      {
        id: 'nav-guia',
        group: 'Salas del vestíbulo',
        label: 'Consultar Guía del ensayista',
        meta: 'Referencia',
        icon: <BookOpen size={15} strokeWidth={1.5} aria-hidden="true" />,
        run: () => onGoHub('guia'),
      },
      {
        id: 'nav-planes',
        group: 'Salas del vestíbulo',
        label: 'Ver planes y licencias',
        meta: 'Licencias',
        icon: <Crown size={15} strokeWidth={1.5} aria-hidden="true" />,
        run: () => onGoHub('planes'),
      },
      {
        id: 'nav-ajustes',
        group: 'Salas del vestíbulo',
        label: 'Perfil escolar y ambiente',
        meta: 'Ajustes',
        icon: <Settings size={15} strokeWidth={1.5} aria-hidden="true" />,
        run: () => onGoHub('ajustes'),
      },
      {
        id: 'nav-nosotros',
        group: 'Salas del vestíbulo',
        label: 'Sobre Essais',
        meta: 'Institucional',
        icon: <Info size={15} strokeWidth={1.5} aria-hidden="true" />,
        run: () => onGoHub('nosotros'),
      },
      {
        id: 'act-new',
        group: 'Acciones rápidas',
        label: 'Crear nuevo ensayo en blanco',
        meta: 'Etapa I',
        icon: <Plus size={15} strokeWidth={1.5} aria-hidden="true" />,
        run: () => onQuickCreate(),
      },
      {
        id: 'act-theme-toggle',
        group: 'Acciones rápidas',
        label:
          theme === 'nocturno'
            ? 'Cambiar a Atlas Mineral (claro)'
            : 'Cambiar a Lámpara Nocturna (oscuro)',
        meta: theme === 'nocturno' ? 'Claro' : 'Oscuro',
        icon:
          theme === 'nocturno' ? (
            <Sun size={15} strokeWidth={1.5} aria-hidden="true" />
          ) : (
            <Moon size={15} strokeWidth={1.5} aria-hidden="true" />
          ),
        run: () => onSelectTheme(theme === 'nocturno' ? 'cielo' : 'nocturno'),
      }
    );

    for (const proj of projects.slice(0, 6)) {
      list.push({
        id: `proj-${proj.id}`,
        group: 'Biblioteca de ensayos',
        label: proj.meta.title.trim() || 'Ensayo sin título',
        meta: proj.meta.modality,
        icon: <FileText size={15} strokeWidth={1.5} aria-hidden="true" />,
        run: () => onOpenProjectAtStage(proj.id, 6),
      });
    }

    return list;
  }, [
    activeProject,
    projects,
    stageMaturity,
    viewMode,
    theme,
    onGoHub,
    onOpenProjectAtStage,
    onQuickCreate,
    onSelectTheme,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.group.toLowerCase().includes(q) ||
        (a.meta?.toLowerCase().includes(q) ?? false)
    );
  }, [actions, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const grouped = useMemo(() => {
    const map = new Map<string, Array<{ action: CommandAction; flatIndex: number }>>();
    filtered.forEach((action, flatIndex) => {
      const bucket = map.get(action.group) ?? [];
      bucket.push({ action, flatIndex });
      map.set(action.group, bucket);
    });
    return Array.from(map.entries());
  }, [filtered]);

  return (
    <ModalDialog open={open} size="cmd" label="Paleta de comandos" onClose={onClose}>
      <div className="cmd-surface">
        <div className="cmd-head">
          <Search size={15} strokeWidth={1.5} className="search-ico" aria-hidden="true" />
          <label htmlFor="essais-cmd-input" className="sr-hidden">
            Buscar etapa, ensayo o acción
          </label>
          <input
            ref={inputRef}
            id="essais-cmd-input"
            type="text"
            className="cmd-input"
            autoComplete="off"
            spellCheck={false}
            placeholder="Saltar a una etapa, abrir un ensayo o cambiar de ambiente…"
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
                filtered[activeIndex].run();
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
                {entries.map(({ action, flatIndex }) => {
                  const isActive = flatIndex === activeIndex;
                  return (
                    <li key={action.id} role="option" aria-selected={isActive}>
                      <button
                        type="button"
                        className={`cmd-item ${isActive ? 'is-active' : ''}`}
                        onMouseEnter={() => setActiveIndex(flatIndex)}
                        onClick={() => {
                          action.run();
                          onClose();
                        }}
                      >
                        <span className="cmd-item-left">
                          {action.icon}
                          <span>{action.label}</span>
                        </span>
                        {action.meta && <span className="cmd-item-meta">{action.meta}</span>}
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
            <kbd>↑</kbd> <kbd>↓</kbd> navegar · <kbd>Enter</kbd> abrir
          </span>
          <span>
            <kbd>Esc</kbd> cerrar
          </span>
        </div>
      </div>
    </ModalDialog>
  );
};
