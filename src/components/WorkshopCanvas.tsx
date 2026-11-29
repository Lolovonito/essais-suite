import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, HelpCircle } from 'lucide-react';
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
}

export const WorkshopCanvas: React.FC<WorkshopCanvasProps> = ({
  stage,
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
}) => {
  const [showWhy, setShowWhy] = useState(false);
  const header = STAGE_HEADERS[stage];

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

  const stageFooter = (
    <footer className="stage-nav-footer no-print">
      {stage > 1 ? (
        <button
          type="button"
          className="btn-glass-pill"
          onClick={() => onGoToStage((stage - 1) as StageId)}
        >
          <ArrowLeft size={15} /> Etapa anterior
        </button>
      ) : (
        <span />
      )}
      {stage < 7 && (
        <button
          type="button"
          className="btn-liquid-primary"
          onClick={() => onGoToStage((stage + 1) as StageId)}
        >
          Continuar a Etapa {stage + 1} <ArrowRight size={16} />
        </button>
      )}
    </footer>
  );

  return (
    <main className={stage === 6 ? 'stage-canvas wide-compose' : 'stage-canvas centered-stage'}>
      <header className="glass-card stage-hero no-print">
        <div className="stage-hero-main">
          <div className="stage-num-emblem mono-num">{header.roman}</div>
          <div className="stage-hero-copy">
            <span className="kicker-chip">{header.badge}</span>
            <h2 className="display-sub">{header.title}</h2>
            <p>{header.subtitle}</p>
          </div>
          <button
            type="button"
            className="btn-glass-pill sm"
            onClick={() => setShowWhy((v) => !v)}
          >
            <HelpCircle size={14} /> {showWhy ? 'Ocultar guía' : '¿Por qué este paso?'}
          </button>
        </div>
        {showWhy && <div className="why-explainer-bar">{header.why}</div>}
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
          onFocusBlock={onFocusBlock}
          onGoToStage={onGoToStage}
          onChangeProject={onChangeProject}
          onSaveSource={onSaveSource}
          onRemoveSource={onRemoveSource}
          onOpenReader={onOpenReader}
          onCreateCard={onCreateCard}
          onUpdateCard={onUpdateCard}
          onDeleteCard={onDeleteCard}
          onDropCardOnFacet={onDropCardOnFacet}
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
          />
          {stageFooter}
        </section>
      )}
    </main>
  );
};
