import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Download, Feather, Home } from 'lucide-react';
import { formatNarrativeCitation, formatParentheticalCitation } from './core/apa.ts';
import { evaluateEssayDiagnostics } from './core/diagnostics.ts';
import { exportProjectJson } from './core/exportApa.ts';
import { createBlankProject, normalizeProject } from './core/sampleProject.ts';
import {
  deleteProjectFromStore,
  duplicateProject,
  importFullBackupJson,
  loadAllProjects,
  loadAppSettings,
  loadUserProfile,
  saveAppSettings,
  saveProjectToStore,
  saveUserProfile,
} from './core/storage.ts';
import type {
  AcademicSource,
  AppSettings,
  EssayModality,
  EssayProject,
  StageId,
  StudioCard,
  UserProfile,
} from './core/types.ts';
import { HomeHub } from './components/HomeHub.tsx';
import { SourceReader } from './components/SourceReader.tsx';
import { WorkshopCanvas } from './components/WorkshopCanvas.tsx';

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
  const [projects, setProjects] = useState<EssayProject[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string>('');
  const [viewMode, setViewMode] = useState<'hub' | 'studio'>('hub');
  const [activeStage, setActiveStage] = useState<StageId>(1);
  const [focusedBlockId, setFocusedBlockId] = useState<string | null>(null);
  const [readerSource, setReaderSource] = useState<AcademicSource | null>(null);
  const [savedIndicator, setSavedIndicator] = useState(true);

  const [profile, setProfile] = useState<UserProfile>(() => loadUserProfile());
  const [settings, setSettings] = useState<AppSettings>(() => loadAppSettings());

  const fetchProjects = useCallback(async () => {
    setLoadingProjects(true);
    setLoadError(null);
    try {
      const list = await loadAllProjects();
      setProjects(list);
      if (list[0]) {
        setActiveId((prev) => prev || list[0].id);
        setFocusedBlockId((prev) => prev ?? (list[0].facets[0]?.id ?? null));
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Error al abrir tu biblioteca local.');
    } finally {
      setLoadingProjects(false);
    }
  }, []);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeId) ?? projects[0] ?? null,
    [projects, activeId]
  );

  const diagnostics = useMemo(
    () => (activeProject ? evaluateEssayDiagnostics(activeProject) : null),
    [activeProject]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (activeProject) {
          saveProjectToStore(activeProject);
          setSavedIndicator(true);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeProject]);

  const updateActiveProject = (updater: (prev: EssayProject) => EssayProject) => {
    if (!activeProject) return;
    const next = {
      ...updater(activeProject),
      updatedAt: new Date().toISOString(),
    };
    setProjects((list) => list.map((p) => (p.id === next.id ? next : p)));
    setSavedIndicator(false);
    saveProjectToStore(next).then(() => setSavedIndicator(true));
  };

  const handleOpenProject = (projectId: string) => {
    const found = projects.find((p) => p.id === projectId);
    if (!found) return;
    setActiveId(found.id);
    setFocusedBlockId(found.facets[0]?.id ?? null);
    setActiveStage(1);
    setViewMode('studio');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCreateProject = async (opts: {
    title?: string;
    modality: EssayModality;
    topic: string;
    question: string;
  }) => {
    const created = createBlankProject(profile, opts.modality, opts.topic, opts.question);
    if (opts.title) created.meta.title = opts.title;
    await saveProjectToStore(created);
    setProjects((list) => [created, ...list]);
    setActiveId(created.id);
    setFocusedBlockId(created.facets[0]?.id ?? null);
    setActiveStage(1);
    setViewMode('studio');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDuplicateProject = async (proj: EssayProject) => {
    const copy = duplicateProject(proj);
    await saveProjectToStore(copy);
    setProjects((list) => [copy, ...list]);
  };

  const handleDeleteProject = async (projectId: string) => {
    await deleteProjectFromStore(projectId);
    setProjects((list) => {
      const remaining = list.filter((p) => p.id !== projectId);
      if (activeId === projectId && remaining[0]) {
        setActiveId(remaining[0].id);
      }
      return remaining;
    });
  };

  const handleImportProjectFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = normalizeProject(JSON.parse(String(reader.result)) as Partial<EssayProject>);
        const imported: EssayProject = {
          ...parsed,
          id: `essais-${Date.now()}`,
          updatedAt: new Date().toISOString(),
        };
        await saveProjectToStore(imported);
        setProjects((list) => [imported, ...list]);
        setActiveId(imported.id);
        setFocusedBlockId(imported.facets[0]?.id ?? null);
        setActiveStage(1);
        setViewMode('studio');
      } catch {
        alert('El archivo seleccionado no es un proyecto .essais válido.');
      }
    };
    reader.readAsText(file);
  };

  const handleImportFullBackup = async (rawText: string) => {
    try {
      const restored = importFullBackupJson(rawText);
      for (const proj of restored.projects) {
        await saveProjectToStore(proj);
      }
      if (restored.profile) {
        setProfile(restored.profile);
        saveUserProfile(restored.profile);
      }
      if (restored.settings) {
        setSettings(restored.settings);
        saveAppSettings(restored.settings);
      }
      await fetchProjects();
    } catch {
      alert('No se pudo leer el archivo de respaldo.');
    }
  };

  const handleSaveSource = (src: AcademicSource) => {
    updateActiveProject((prev) => {
      if (prev.sources.some((s) => s.id === src.id)) return prev;
      return { ...prev, sources: [src, ...prev.sources] };
    });
  };

  const handleRemoveSource = (sourceId: string) => {
    updateActiveProject((prev) => ({
      ...prev,
      sources: prev.sources.filter((s) => s.id !== sourceId),
    }));
  };

  const handleCreateCard = (cardData: Omit<StudioCard, 'id'>) => {
    const newCard: StudioCard = { ...cardData, id: `card-${Date.now()}` };
    updateActiveProject((prev) => ({
      ...prev,
      cards: [newCard, ...prev.cards],
    }));
  };

  const handleUpdateCard = (updated: StudioCard) => {
    updateActiveProject((prev) => ({
      ...prev,
      cards: prev.cards.map((c) => (c.id === updated.id ? updated : c)),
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
    updateActiveProject((prev) => {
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
    if (!activeProject) return;
    const targetId = focusedBlockId || activeProject.facets[0]?.id;
    if (targetId) attachCardToFacet(targetId, card.id);
  };

  const handleQuickCite = (src: AcademicSource, style: 'narrativa' | 'parentetica') => {
    if (!activeProject) return;
    const citeText =
      style === 'narrativa' ? formatNarrativeCitation(src) : formatParentheticalCitation(src);
    const targetId = focusedBlockId || activeProject.facets[0]?.id;
    updateActiveProject((prev) => ({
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

  const rootClass = `liquid-root theme-${settings.theme} scale-${settings.fontScale}`;

  return (
    <div className={rootClass}>
      <div className="ambient-mineral-bg no-print" aria-hidden="true" />

      {viewMode === 'hub' || !activeProject || !diagnostics ? (
        <HomeHub
          projects={projects}
          loading={loadingProjects}
          loadError={loadError}
          onRetryLoad={fetchProjects}
          activeProjectId={activeId}
          profile={profile}
          settings={settings}
          onOpenProject={handleOpenProject}
          onCreateProject={handleCreateProject}
          onDuplicateProject={handleDuplicateProject}
          onDeleteProject={handleDeleteProject}
          onImportProjectFile={handleImportProjectFile}
          onImportFullBackup={handleImportFullBackup}
          onUpdateProfile={(next) => {
            setProfile(next);
            saveUserProfile(next);
          }}
          onUpdateSettings={(next) => {
            setSettings(next);
            saveAppSettings(next);
          }}
        />
      ) : (
        <>
          <header className="liquid-dock-wrap no-print">
            <div className="liquid-topbar">
              <div className="brand-pill">
                <button
                  type="button"
                  className="btn-glass-pill sm"
                  onClick={() => setViewMode('hub')}
                  title="Volver a Proyectos"
                >
                  <Home size={14} /> Inicio
                </button>
                <div className="brand-gem">
                  <Feather size={15} strokeWidth={1.8} />
                </div>
                <div>
                  <strong className="brand-name">Essais</strong>
                  <span>{savedIndicator ? 'Guardado' : 'Guardando…'}</span>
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
                      <span className="stage-roman mono-num">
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
                  className="btn-icon-glass"
                  onClick={() => exportProjectJson(activeProject)}
                  title="Descargar proyecto (.essais.json)"
                >
                  <Download size={15} />
                </button>
              </div>
            </div>
          </header>

          <WorkshopCanvas
            stage={activeStage}
            project={activeProject}
            diagnostics={diagnostics}
            focusedBlockId={focusedBlockId}
            onFocusBlock={setFocusedBlockId}
            onGoToStage={handleGoToStage}
            onChangeProject={updateActiveProject}
            onSaveSource={handleSaveSource}
            onRemoveSource={handleRemoveSource}
            onOpenReader={(src) => setReaderSource(src)}
            onCreateCard={handleCreateCard}
            onUpdateCard={handleUpdateCard}
            onDeleteCard={(id) =>
              updateActiveProject((p) => ({
                ...p,
                cards: p.cards.filter((c) => c.id !== id),
              }))
            }
            onDropCardOnFacet={attachCardToFacet}
            onInsertCardIntoActive={handleInsertCardIntoActive}
            onQuickCite={handleQuickCite}
          />
        </>
      )}

      {readerSource && activeProject && (
        <SourceReader
          source={readerSource}
          existingCards={activeProject.cards.filter((c) => c.sourceId === readerSource.id)}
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
