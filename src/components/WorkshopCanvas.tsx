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
import {
  getDocumentProfile,
  resolveDocumentRoles,
} from '../config/documentProfiles.ts';
import {
  buildFacetsForDocumentType,
  canAccessDocumentType,
  canUploadRubricFile,
  getDocumentTypeSpec,
  PRIMARY_DOCUMENT_TYPES,
} from '../config/documentTypes.ts';
import type { LicensePermissions, LicenseState } from '../config/planConfig.ts';
import {
  getAdjacentStage,
  getWorkflowStageNavLabel,
  normalizeWorkflowMode,
} from '../config/workflowMode.ts';
import type {
  AcademicSource,
  DiagnosticReport,
  DocumentKind,
  DocumentVisibility,
  EssayProject,
  FacetKind,
  StageId,
  StudioCard,
  UserProfile,
  WorkflowMode,
} from '../core/types.ts';
import { defaultCommunityRepository } from '../services/repositories/communityRepository.ts';
import { PaidFeatureDialog } from './PaidFeatureDialog.tsx';
import { ResearchPanel } from './ResearchPanel.tsx';
import { ComposeStage } from './stages/ComposeStage.tsx';
import { PrewritingStages } from './stages/PrewritingStages.tsx';
import { ReviewStage } from './stages/ReviewStage.tsx';

interface WorkshopCanvasProps {
  stage: StageId;
  project: EssayProject;
  profile: UserProfile;
  diagnostics: DiagnosticReport;
  license: LicenseState;
  permissions: LicensePermissions;
  authUserId?: string | null;
  focusedBlockId: string | null;
  recentlyInsertedBlockId: string | null;
  focusWriteMode: boolean;
  citeTriggerSignal: number;
  bibImportSignal: number;
  voiceAuditSignal: number;
  orphanCheckSignal: number;
  onToggleFocusWriteMode: () => void;
  onChangeWorkflowMode: (mode: WorkflowMode) => void;
  onOpenAuth?: () => void;
  onOpenPlans?: () => void;
  onFocusBlock: (id: string | null) => void;
  onGoToStage: (stage: StageId, blockId?: string) => void;
  onChangeProject: (updater: (prev: EssayProject) => EssayProject) => void;
  onSaveSource: (src: AcademicSource) => void;
  onImportSources: (
    sources: AcademicSource[],
    summary: { addedCount: number; skippedCount: number; format: 'bib' | 'ris' }
  ) => void;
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
  profile,
  diagnostics,
  license,
  permissions,
  authUserId = null,
  focusedBlockId,
  recentlyInsertedBlockId,
  focusWriteMode,
  citeTriggerSignal,
  bibImportSignal,
  voiceAuditSignal,
  orphanCheckSignal,
  onToggleFocusWriteMode,
  onChangeWorkflowMode,
  onOpenAuth,
  onOpenPlans,
  onFocusBlock,
  onGoToStage,
  onChangeProject,
  onSaveSource,
  onImportSources,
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
  const [paywallModal, setPaywallModal] = useState<{ title: string; description: string } | null>(
    null
  );
  const docKind: DocumentKind = project.meta.documentType ?? 'ensayo';
  const docSpec = getDocumentTypeSpec(docKind);
  const docProfile = getDocumentProfile(docKind);
  const docRoles = resolveDocumentRoles(docKind, project.advisorGuidelines);
  const header = docProfile.stageHeaders[stage];
  const canUploadRubric = canUploadRubricFile(license);
  const docSelectOptions = PRIMARY_DOCUMENT_TYPES.some((item) => item.id === docKind)
    ? PRIMARY_DOCUMENT_TYPES
    : [docSpec, ...PRIMARY_DOCUMENT_TYPES];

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
    const label = docRoles[kind]?.label ?? 'Nuevo apartado';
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

  const workflowMode = normalizeWorkflowMode(project.workflowMode);
  const prevStageId = getAdjacentStage(stage, -1, workflowMode);
  const nextStageId = getAdjacentStage(stage, 1, workflowMode);

  const stageFooter = (
    <footer className="stage-nav-footer no-print">
      {prevStageId !== null ? (
        <button
          type="button"
          className="action-outline"
          onClick={() => onGoToStage(prevStageId)}
        >
          <ArrowLeft size={15} strokeWidth={1.5} aria-hidden="true" />{' '}
          {workflowMode === 'fast'
            ? getWorkflowStageNavLabel(prevStageId, docKind, workflowMode)
            : 'Etapa anterior'}
        </button>
      ) : (
        <span />
      )}
      {nextStageId !== null && (
        <button
          type="button"
          className="btn-primary"
          onClick={() => onGoToStage(nextStageId)}
        >
          <span>
            {workflowMode === 'fast'
              ? `Ir a ${getWorkflowStageNavLabel(nextStageId, docKind, workflowMode)}`
              : `Pasar a Etapa ${nextStageId}`}
          </span>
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
            <div
              className="seg-group workflow-mode-toggle"
              role="tablist"
              aria-label="Flujo del proyecto: Guiado o Rápido"
              title="Alterna entre 7 etapas guiadas y 3 vistas directas sin perder contenido"
            >
              <button
                type="button"
                role="tab"
                disabled={permissions.isReadOnly}
                aria-selected={workflowMode === 'guided'}
                className={workflowMode === 'guided' ? 'seg-tab active' : 'seg-tab'}
                onClick={() => onChangeWorkflowMode('guided')}
              >
                Guiado (7)
              </button>
              <button
                type="button"
                role="tab"
                disabled={permissions.isReadOnly}
                aria-selected={workflowMode === 'fast'}
                className={workflowMode === 'fast' ? 'seg-tab active' : 'seg-tab'}
                onClick={() => onChangeWorkflowMode('fast')}
              >
                Rápido (3)
              </button>
            </div>

            <select
              className="studio-doctype-select"
              aria-label="Tipo de documento"
              disabled={permissions.isReadOnly}
              value={docKind}
              onChange={(e) => {
                const nextKind = e.target.value as DocumentKind;
                const nextSpec = getDocumentTypeSpec(nextKind);
                if (!canAccessDocumentType(nextKind, license)) {
                  setPaywallModal({
                    title: `Formato avanzado: ${nextSpec.cardTitle}`,
                    description: `El formato ${nextSpec.cardTitle} forma parte de los planes de paga e incluye análisis automático de rúbrica y estructura APA 7 avanzada (${nextSpec.structureSummary}).`,
                  });
                  return;
                }
                onChangeProject((prev) => {
                  const hasWrittenFacets = prev.facets.some((f) => f.content.trim().length > 0);
                  return {
                    ...prev,
                    meta: { ...prev.meta, documentType: nextKind },
                    facets: hasWrittenFacets
                      ? prev.facets
                      : buildFacetsForDocumentType(nextKind, prev.advisorGuidelines),
                  };
                });
                onNotify(`Tipo de trabajo actualizado a ${nextSpec.cardTitle}.`);
              }}
            >
              {docSelectOptions.map((item) => {
                const locked = item.requiresPaidPlan && !canAccessDocumentType(item.id, license);
                return (
                  <option key={item.id} value={item.id}>
                    {locked ? `${item.label} (Pro)` : item.label}
                  </option>
                );
              })}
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
              canUploadRubric={canUploadRubric}
              isReadOnly={permissions.isReadOnly}
              onRequestUpgrade={(title, description) => setPaywallModal({ title, description })}
              onGoToStage={onGoToStage}
              onChangeProject={onChangeProject}
              onCreateCard={onCreateCard}
              onDeleteCard={onDeleteCard}
              onAddFacet={addFacet}
              onMoveFacet={moveFacet}
              onDeleteFacet={deleteFacet}
              onNotify={onNotify}
            />
          </fieldset>
          {stageFooter}
        </section>
      )}

      {stage === 2 && (
        <section className="stack-lg">
          <ResearchPanel
            layout="stage"
            documentType={docKind}
            projectTitle={project.meta.title}
            advisorGuidelines={project.advisorGuidelines}
            sources={project.sources}
            cards={project.cards}
            usedSourceIds={diagnostics.usedSourceIds}
            bibImportTrigger={bibImportSignal}
            onSaveSource={onSaveSource}
            onImportSources={onImportSources}
            onRemoveSource={onRemoveSource}
            onOpenReader={onOpenReader}
            onCreateCard={onCreateCard}
            onUpdateCard={onUpdateCard}
            onDeleteCard={onDeleteCard}
            onNotify={onNotify}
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
            focusWriteMode={focusWriteMode}
            onToggleFocusWriteMode={onToggleFocusWriteMode}
            citeTriggerSignal={citeTriggerSignal}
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
            profile={profile}
            diagnostics={diagnostics}
            license={license}
            authUserId={authUserId}
            canUseAi={permissions.canUseAi}
            isReadOnly={permissions.isReadOnly}
            voiceAuditSignal={voiceAuditSignal}
            orphanCheckSignal={orphanCheckSignal}
            onOpenAuth={onOpenAuth}
            onOpenPlans={onOpenPlans}
            onGoToStage={onGoToStage}
            onChangeProject={onChangeProject}
            onNotify={onNotify}
          />
          {stageFooter}
        </section>
      )}

      <PaidFeatureDialog
        open={paywallModal !== null}
        featureTitle={paywallModal?.title ?? 'Formato avanzado'}
        featureDescription={paywallModal?.description}
        onClose={() => setPaywallModal(null)}
        onGoToPlans={() => {
          setPaywallModal(null);
          onOpenPlans?.();
        }}
      />
    </main>
  );
};

function attachCardSafe(fn: (facetId: string, cardId: string) => void) {
  return (facetId: string, cardId: string) => fn(facetId, cardId);
}
