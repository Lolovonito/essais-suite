import React, { useEffect, useState } from 'react';
import { ArrowLeft, ChevronRight, HelpCircle } from 'lucide-react';
import type {
  AcademicSource,
  DiagnosticReport,
  EssayProject,
  FacetKind,
  StageId,
  StudioCard,
} from '../core/types.ts';
import { ResearchPanel } from './ResearchPanel.tsx';
import { ComposeStage } from './stages/ComposeStage.tsx';
import { PrewritingStages } from './stages/PrewritingStages.tsx';
import { ReviewStage } from './stages/ReviewStage.tsx';
import { GROUP_META, STAGE_HEADERS } from './stages/stageMeta.ts';

interface WorkshopCanvasProps {
  stage: StageId;
  project: EssayProject;
  diagnostics: DiagnosticReport;
  focusedBlockId: string | null;
  recentlyInsertedBlockId: string | null;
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
  onNotify: (msg: string, opts?: { tone?: 'info' | 'error'; undoLabel?: string; onUndo?: () => void }) => void;
}

export const WorkshopCanvas: React.FC<WorkshopCanvasProps> = ({
  stage,
  project,
  diagnostics,
  focusedBlockId,
  recentlyInsertedBlockId,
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
  onNotify,
}) => {
  const [showWhy, setShowWhy] = useState(false);
  const header = STAGE_HEADERS[stage];

  useEffect(() => {
    setShowWhy(false);
  }, [stage]);

  const moveFacet = (index: number, delta: -1 | 1) => {
    const next = index + delta;
    if (next < 0 || next >= project.facets.length) return;
    onChangeProject((prev) => {
      const copy = [...prev.facets];
      const [item] = copy.splice(index, 1);
      copy.splice(next, 0, item);
      return { ...prev, facets: copy };
    });
  };

  const addFacet = (kind: FacetKind = 'juicio_propio') => {
    const id = `facet-${Date.now()}`;
    const label = GROUP_META.find((g) => g.kind === kind)?.label ?? 'Nueva idea';
    onChangeProject((prev) => ({
      ...prev,
      facets: [
        ...prev.facets,
        {
          id,
          title: `${label} ${prev.facets.length + 1}`,
          kind,
          planNote: '',
          content: '',
          linkedCardIds: [],
          citedSourceIds: [],
          reconnectsToTheme: true,
        },
      ],
    }));
    onFocusBlock(id);
  };

  const deleteFacet = (facetId: string) => {
    const index = project.facets.findIndex((f) => f.id === facetId);
    const removed = project.facets[index];
    if (!removed) return;
    onChangeProject((prev) => ({
      ...prev,
      facets: prev.facets.filter((f) => f.id !== facetId),
    }));
    onNotify(`Párrafo eliminado: «${removed.title}».`, {
      onUndo: () => {
        onChangeProject((prev) => {
          const next = [...prev.facets];
          next.splice(Math.min(index, next.length), 0, removed);
          return { ...prev, facets: next };
        });
      },
    });
  };

  const stageFooter = (
    <footer className="stage-nav-footer no-print">
      {stage > 1 ? (
        <button
          type="button"
          className="action-outline"
          onClick={() => onGoToStage((stage - 1) as StageId)}
        >
          <ArrowLeft size={15} strokeWidth={1.5} aria-hidden="true" /> Etapa anterior
        </button>
      ) : (
        <span />
      )}
      {stage < 7 && (
        <button
          type="button"
          className="btn-primary has-island"
          onClick={() => onGoToStage((stage + 1) as StageId)}
        >
          <span>Pasar a Etapa {stage + 1}</span>
          <span className="cta-trail" aria-hidden="true">
            <ChevronRight size={15} strokeWidth={1.6} />
          </span>
        </button>
      )}
    </footer>
  );

  return (
    <main
      key={stage}
      className={`stage-canvas stage-enter ${stage === 6 ? 'wide-compose' : ''}`}
    >
      <header className="stage-header no-print">
        <div className="stage-header-row">
          <div className="stage-header-main">
            <div className="stage-folio mono-num" aria-hidden="true">
              {header.roman}
            </div>
            <div className="stage-header-copy">
              <h1 className="display-sub">{header.title}</h1>
              <span className="stage-step-caption">
                {header.stepCaption}: {header.stageName}
              </span>
              <p className="stage-subtitle">{header.subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            className="action-quiet"
            aria-expanded={showWhy}
            onClick={() => setShowWhy((v) => !v)}
          >
            <HelpCircle size={15} strokeWidth={1.5} aria-hidden="true" />{' '}
            {showWhy ? 'Ocultar guía' : '¿Por qué este paso?'}
          </button>
        </div>

        {showWhy && (
          <div className="editorial-note" role="note">
            <span>{header.why}</span>
          </div>
        )}
      </header>

      {(stage === 1 || stage === 3 || stage === 4 || stage === 5) && (
        <section className="stack-lg">
          <PrewritingStages
            stage={stage}
            project={project}
            diagnostics={diagnostics}
            focusedBlockId={focusedBlockId}
            onGoToStage={onGoToStage}
            onChangeProject={onChangeProject}
            onCreateCard={onCreateCard}
            onDeleteCard={onDeleteCard}
            onAddFacet={addFacet}
            onMoveFacet={moveFacet}
            onDeleteFacet={deleteFacet}
          />
          {stageFooter}
        </section>
      )}

      {stage === 2 && (
        <section className="stack-lg">
          <ResearchPanel
            layout="stage"
            sources={project.sources}
            cards={project.cards}
            usedSourceIds={diagnostics.usedSourceIds}
            onSaveSource={onSaveSource}
            onRemoveSource={onRemoveSource}
            onOpenReader={onOpenReader}
            onCreateCard={onCreateCard}
            onUpdateCard={onUpdateCard}
            onDeleteCard={onDeleteCard}
          />
          {stageFooter}
        </section>
      )}

      {stage === 6 && (
        <ComposeStage
          project={project}
          diagnostics={diagnostics}
          focusedBlockId={focusedBlockId}
          recentlyInsertedBlockId={recentlyInsertedBlockId}
          onFocusBlock={onFocusBlock}
          onGoToStage={onGoToStage}
          onChangeProject={onChangeProject}
          onSaveSource={onSaveSource}
          onRemoveSource={onRemoveSource}
          onOpenReader={onOpenReader}
          onCreateCard={onCreateCard}
          onUpdateCard={onUpdateCard}
          onDeleteCard={onDeleteCard}
          onDropCardOnFacet={attachCardSafe(onDropCardOnFacet)}
          onInsertCardIntoActive={onInsertCardIntoActive}
          onQuickCite={onQuickCite}
          onAddFacet={addFacet}
          onMoveFacet={moveFacet}
          footer={stageFooter}
        />
      )}

      {stage === 7 && (
        <section className="stack-lg">
          <ReviewStage
            project={project}
            diagnostics={diagnostics}
            onGoToStage={onGoToStage}
            onChangeProject={onChangeProject}
            onNotify={onNotify}
          />
          {stageFooter}
        </section>
      )}
    </main>
  );
};

function attachCardSafe(fn: (facetId: string, cardId: string) => void) {
  return (facetId: string, cardId: string) => fn(facetId, cardId);
}
