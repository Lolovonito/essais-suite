import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  ClipboardCheck,
  Globe,
  HelpCircle,
  Lock,
  ShieldAlert,
} from 'lucide-react';
import type { LicensePermissions } from '../config/planConfig.ts';
import { DOCUMENT_TYPE_LIST, DOCUMENT_TYPE_META } from '../core/sampleProject.ts';
import type {
  AcademicSource,
  DiagnosticReport,
  DocumentKind,
  DocumentVisibility,
  EssayProject,
  FacetKind,
  StageId,
  StudioCard,
} from '../core/types.ts';
import { defaultCommunityRepository } from '../services/repositories/communityRepository.ts';
import { ResearchPanel } from './ResearchPanel.tsx';
import { ComposeStage } from './stages/ComposeStage.tsx';
import { PrewritingStages } from './stages/PrewritingStages.tsx';
import { ReviewStage } from './stages/ReviewStage.tsx';
import { GROUP_META, STAGE_HEADERS } from './stages/stageMeta.ts';

interface WorkshopCanvasProps {
  stage: StageId;
  project: EssayProject;
  diagnostics: DiagnosticReport;
  permissions: LicensePermissions;
  focusedBlockId: string | null;
  recentlyInsertedBlockId: string | null;
  onOpenPlans?: () => void;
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
  permissions,
  focusedBlockId,
  recentlyInsertedBlockId,
  onOpenPlans,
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
  const docKind: DocumentKind = project.meta.documentType ?? 'ensayo';
  const docSpec = DOCUMENT_TYPE_META[docKind] ?? DOCUMENT_TYPE_META.ensayo;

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
          className="btn-primary"
          onClick={() => onGoToStage((stage + 1) as StageId)}
        >
          <span>Pasar a Etapa {stage + 1}</span>
          <ChevronRight size={15} strokeWidth={1.6} aria-hidden="true" />
        </button>
      )}
    </footer>
  );

  return (
    <main
      key={stage}
      className={`stage-canvas stage-enter ${stage === 6 ? 'wide-compose' : ''} ${
        stage === 7 ? 'wide-review' : ''
      }`}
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
                {docSpec.label} · {header.stepCaption}: {header.stageName}
              </span>
              <p className="stage-subtitle">{header.subtitle}</p>
            </div>
          </div>

          <div className="row-actions-compact">
            <select
              className="studio-doctype-select"
              aria-label="Tipo de documento"
              disabled={permissions.isReadOnly}
              value={docKind}
              onChange={(e) =>
                onChangeProject((prev) => ({
                  ...prev,
                  meta: { ...prev.meta, documentType: e.target.value as DocumentKind },
                }))
              }
            >
              {DOCUMENT_TYPE_LIST.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="action-outline sm"
              disabled={permissions.isReadOnly}
              title={
                project.visibility === 'public'
                  ? 'Visible en Biblioteca Pública (clic para hacer privado)'
                  : 'Privado (clic para compartir en Biblioteca Pública)'
              }
              onClick={async () => {
                if (project.visibility === 'public') {
                  await defaultCommunityRepository.unpublishDocument(project.id);
                  onChangeProject((prev) => ({
                    ...prev,
                    visibility: 'private' as DocumentVisibility,
                  }));
                  onNotify('Documento cambiado a privado.');
                } else {
                  const updated: EssayProject = {
                    ...project,
                    visibility: 'public',
                    publishedAt: project.publishedAt || new Date().toISOString(),
                  };
                  await defaultCommunityRepository.publishDocument(updated);
                  onChangeProject(() => updated);
                  onNotify('Publicado en Explorar / Biblioteca Pública (solo lectura).');
                }
              }}
            >
              {project.visibility === 'public' ? (
                <Globe size={13} strokeWidth={1.6} aria-hidden="true" />
              ) : (
                <Lock size={13} strokeWidth={1.6} aria-hidden="true" />
              )}
              <span>{project.visibility === 'public' ? 'Público' : 'Privado'}</span>
            </button>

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
        </div>

        {showWhy && (
          <div className="editorial-note" role="note">
            <span>{header.why}</span>
          </div>
        )}

        {project.advisorGuidelines && (
          <div className="guidelines-inline-strip" role="note">
            <span className="row-actions-compact">
              <ClipboardCheck size={14} strokeWidth={1.6} aria-hidden="true" />
              <strong>Rúbrica docente:</strong>
              <span>{project.advisorGuidelines.tone}</span>
              <span>· {project.advisorGuidelines.citationRules}</span>
            </span>
            {project.advisorGuidelines.wordCountTarget && (
              <span className="mono-num muted-xs">
                {diagnostics.totalWords}/{project.advisorGuidelines.wordCountTarget} pal.
              </span>
            )}
          </div>
        )}

        {permissions.isReadOnly && (
          <div className="editorial-note tone-warning row-between wrap-row" role="status">
            <span className="row-actions-compact">
              <ShieldAlert size={15} strokeWidth={1.6} aria-hidden="true" />
              <span>
                Licencia vencida: modo solo lectura activo. Puedes revisar tu documento y exportarlo en Word (.docx), PDF o .essai.
              </span>
            </span>
            {onOpenPlans && (
              <button type="button" className="action-outline sm" onClick={onOpenPlans}>
                Ver planes
              </button>
            )}
          </div>
        )}
      </header>

      {(stage === 1 || stage === 3 || stage === 4 || stage === 5) && (
        <section className="stack-lg">
          <fieldset className="readonly-fieldset" disabled={permissions.isReadOnly}>
            <PrewritingStages
              stage={stage}
              project={project}
              diagnostics={diagnostics}
              focusedBlockId={focusedBlockId}
              canUseAi={permissions.canUseAi}
              isReadOnly={permissions.isReadOnly}
              onGoToStage={onGoToStage}
              onChangeProject={onChangeProject}
              onCreateCard={onCreateCard}
              onDeleteCard={onDeleteCard}
              onAddFacet={addFacet}
              onMoveFacet={moveFacet}
              onDeleteFacet={deleteFacet}
            />
          </fieldset>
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
        <fieldset className="readonly-fieldset" disabled={permissions.isReadOnly}>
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
            canUseAi={permissions.canUseAi}
            isReadOnly={permissions.isReadOnly}
            footer={stageFooter}
          />
        </fieldset>
      )}

      {stage === 7 && (
        <section className="stack-lg">
          <ReviewStage
            project={project}
            diagnostics={diagnostics}
            canUseAi={permissions.canUseAi}
            isReadOnly={permissions.isReadOnly}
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
