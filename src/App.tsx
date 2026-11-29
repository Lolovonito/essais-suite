import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Download, Feather, FilePlus2, FolderOpen, RotateCcw } from 'lucide-react';
import { formatNarrativeCitation, formatParentheticalCitation } from './core/apa';
import { evaluateEssayDiagnostics } from './core/diagnostics';
import { exportProjectJson } from './core/exportApa';
import { createBlankProject, createSampleProject } from './core/sampleProject';
import { AcademicSource, EssayProject, StageId, StudioCard } from './core/types';
import { SourceReader } from './components/SourceReader';
import { WorkshopCanvas } from './components/WorkshopCanvas';

const STORAGE_KEY = 'essais.activeProject.lyc3.v1';

const SEVEN_STAGES: Array<{ id: StageId; roman: string; short: string }> = [
  { id: 1, roman: 'I', short: 'Tema' },
  { id: 2, roman: 'II', short: 'Fuentes' },
  { id: 3, roman: 'III', short: 'Reconsiderar' },
  { id: 4, roman: 'IV', short: 'Organizar' },
  { id: 5, roman: 'V', short: 'Planear' },
  { id: 6, roman: 'VI', short: 'Escribir' },
  { id: 7, roman: 'VII', short: 'Revisar y APA' },
];

export const App: React.FC = () => {
  const [project, setProject] = useState<EssayProject>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw) as EssayProject;
    } catch {
      // Fallback limpio
    }
    return createSampleProject();
  });

  const [activeStage, setActiveStage] = useState<StageId>(1);
  const [focusedBlockId, setFocusedBlockId] = useState<string | null>(
    project.facets[0]?.id ?? null
  );
  const [readerSource, setReaderSource] = useState<AcademicSource | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
    } catch {
      // Ignorar cuota restringida
    }
  }, [project]);

  const diagnostics = useMemo(() => evaluateEssayDiagnostics(project), [project]);

  const updateProject = (updater: (prev: EssayProject) => EssayProject) => {
    setProject((prev) => ({
      ...updater(prev),
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleSaveSource = (src: AcademicSource) => {
    updateProject((prev) => {
      if (prev.sources.some((s) => s.id === src.id)) return prev;
      return { ...prev, sources: [src, ...prev.sources] };
    });
  };

  const handleRemoveSource = (sourceId: string) => {
    updateProject((prev) => ({
      ...prev,
      sources: prev.sources.filter((s) => s.id !== sourceId),
    }));
  };

  const handleCreateCard = (cardData: Omit<StudioCard, 'id'>) => {
    const newCard: StudioCard = { ...cardData, id: `card-${Date.now()}` };
    updateProject((prev) => ({
      ...prev,
      cards: [newCard, ...prev.cards],
    }));
  };

  const buildCardSnippet = (card: StudioCard, sources: AcademicSource[]): string => {
    if (card.kind === 'semilla_propia') return card.content;
    const src = sources.find((s) => s.id === card.sourceId);
    if (!src) return card.content;
    if (card.kind === 'cita_textual') {
      return `${card.content} ${formatParentheticalCitation(src, card.locator)}`;
    }
    const fam = src.authors[0]?.family ?? '';
    const mentions = fam && card.content.includes(fam);
    return mentions
      ? card.content
      : `${card.content} ${formatParentheticalCitation(src, card.locator)}`;
  };

  const attachCardToFacet = (facetId: string, cardId: string) => {
    updateProject((prev) => {
      const card = prev.cards.find((c) => c.id === cardId);
      if (!card) return prev;
      const snippet = buildCardSnippet(card, prev.sources);

      return {
        ...prev,
        facets: prev.facets.map((f) => {
          if (f.id !== facetId) return f;
          const alreadyLinked = f.linkedCardIds.includes(card.id);
          const sep = f.content.trim() ? '\n\n' : '';
          return {
            ...f,
            content: alreadyLinked ? f.content : `${f.content}${sep}${snippet}`,
            linkedCardIds: alreadyLinked ? f.linkedCardIds : [...f.linkedCardIds, card.id],
            citedSourceIds:
              card.sourceId && !f.citedSourceIds.includes(card.sourceId)
                ? [...f.citedSourceIds, card.sourceId]
                : f.citedSourceIds,
          };
        }),
      };
    });
  };

  const handleInsertCardIntoActive = (card: StudioCard) => {
    const targetId = focusedBlockId || project.facets[0]?.id;
    if (targetId) attachCardToFacet(targetId, card.id);
  };

  const handleQuickCite = (src: AcademicSource, style: 'narrativa' | 'parentetica') => {
    const citeText =
      style === 'narrativa' ? formatNarrativeCitation(src) : formatParentheticalCitation(src);
    const targetId = focusedBlockId || project.facets[0]?.id;
    updateProject((prev) => ({
      ...prev,
      facets: prev.facets.map((f) => {
        if (f.id !== targetId) return f;
        const sep = f.content && !f.content.endsWith(' ') ? ' ' : '';
        return {
          ...f,
          content: `${f.content}${sep}${citeText} `,
          citedSourceIds: Array.from(new Set([...f.citedSourceIds, src.id])),
        };
      }),
    }));
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as EssayProject;
        if (parsed?.meta && Array.isArray(parsed.facets)) {
          setProject(parsed);
          setFocusedBlockId(parsed.facets[0]?.id ?? null);
        }
      } catch {
        alert('Archivo no válido.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleGoToStage = (stage: StageId, blockId?: string) => {
    setActiveStage(stage);
    if (blockId) {
      setFocusedBlockId(blockId);
      setTimeout(() => {
        document.getElementById(`block-${blockId}`)?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="liquid-root">
      {/* Fondo luminoso de luz líquida pastel */}
      <div className="liquid-aurora no-print" aria-hidden="true">
        <span className="aurora-blob b1" />
        <span className="aurora-blob b2" />
        <span className="aurora-blob b3" />
        <span className="aurora-blob b4" />
      </div>

      {/* Cápsula flotante superior de Cristal Líquido */}
      <header className="liquid-dock-wrap no-print">
        <div className="liquid-topbar">
          <div className="brand-pill">
            <div className="brand-gem">
              <Feather size={16} />
            </div>
            <div>
              <strong>Essais</strong>
              <span>7 pasos para crear tu ensayo</span>
            </div>
          </div>

          <nav className="seven-stages-rail" aria-label="7 etapas de elaboración del ensayo">
            {SEVEN_STAGES.map((st) => {
              const mat = diagnostics.stageMaturity[st.id];
              const isActive = activeStage === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  className={`stage-pill ${isActive ? 'active' : ''} mat-${mat}`}
                  onClick={() => handleGoToStage(st.id)}
                >
                  <span className="stage-roman">
                    {mat === 'solido' && !isActive ? <Check size={11} /> : st.roman}
                  </span>
                  <span className="stage-short">{st.short}</span>
                </button>
              );
            })}
          </nav>

          <div className="dock-actions">
            <button
              type="button"
              className="btn-glass-pill sm"
              onClick={() => {
                if (confirm('¿Empezar un ensayo nuevo desde cero?')) {
                  const blank = createBlankProject();
                  setProject(blank);
                  setFocusedBlockId(blank.facets[0]?.id ?? null);
                  setActiveStage(1);
                }
              }}
              title="Nuevo ensayo en blanco"
            >
              <FilePlus2 size={14} /> Nuevo
            </button>
            <button
              type="button"
              className="btn-glass-pill sm"
              onClick={() => {
                if (confirm('¿Cargar el ejemplo guiado sobre videojuegos y amistad?')) {
                  const demo = createSampleProject();
                  setProject(demo);
                  setFocusedBlockId(demo.facets[0]?.id ?? null);
                  setActiveStage(1);
                }
              }}
              title="Cargar ejemplo guiado"
            >
              <RotateCcw size={13} /> Ejemplo
            </button>
            <button
              type="button"
              className="btn-icon-glass"
              onClick={() => exportProjectJson(project)}
              title="Guardar proyecto (.essais.json)"
            >
              <Download size={15} />
            </button>
            <button
              type="button"
              className="btn-icon-glass"
              onClick={() => fileInputRef.current?.click()}
              title="Abrir proyecto guardado"
            >
              <FolderOpen size={15} />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              style={{ display: 'none' }}
              onChange={handleImportJson}
            />
          </div>
        </div>
      </header>

      <WorkshopCanvas
        stage={activeStage}
        project={project}
        diagnostics={diagnostics}
        focusedBlockId={focusedBlockId}
        onFocusBlock={setFocusedBlockId}
        onGoToStage={handleGoToStage}
        onChangeProject={updateProject}
        onSaveSource={handleSaveSource}
        onRemoveSource={handleRemoveSource}
        onOpenReader={(src) => setReaderSource(src)}
        onCreateCard={handleCreateCard}
        onDeleteCard={(id) =>
          updateProject((p) => ({
            ...p,
            cards: p.cards.filter((c) => c.id !== id),
          }))
        }
        onDropCardOnFacet={attachCardToFacet}
        onInsertCardIntoActive={handleInsertCardIntoActive}
        onQuickCite={handleQuickCite}
      />

      {readerSource && (
        <SourceReader
          source={readerSource}
          existingCards={project.cards.filter((c) => c.sourceId === readerSource.id)}
          onClose={() => setReaderSource(null)}
          onCreateCard={handleCreateCard}
          onQuickCite={
            activeStage === 6
              ? (src, style) => {
                  handleQuickCite(src, style);
                  setReaderSource(null);
                }
              : undefined
          }
        />
      )}
    </div>
  );
};
