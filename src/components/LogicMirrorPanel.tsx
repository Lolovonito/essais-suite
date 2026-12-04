import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Feather,
  Lightbulb,
  Network,
  Plus,
  Workflow,
} from 'lucide-react';
import {
  getDocumentProfile,
  getDocumentRoleList,
  resolveDocumentRoles,
} from '../config/documentProfiles.ts';
import { getDocumentTypeSpec } from '../config/documentTypes.ts';
import { countWords, formatShortSourceBadge } from '../core/apa.ts';
import type { DiagnosticReport, EssayProject, FacetKind, StageId } from '../core/types.ts';
import { DocumentReviewPanel } from './DocumentReviewPanel.tsx';
import { EmptyState } from './ui/StateViews.tsx';
import { VoiceAuditorPanel } from './VoiceAuditorPanel.tsx';

interface LogicMirrorPanelProps {
  layout: 'stage' | 'sidebar';
  project: EssayProject;
  diagnostics: DiagnosticReport;
  focusedBlockId: string | null;
  onJumpToStage: (stage: StageId, blockId?: string) => void;
  onReorderFacets?: (fromIdx: number, toIdx: number) => void;
  onAddFacetFromMap?: () => void;
  onChangeProject?: (updater: (prev: EssayProject) => EssayProject) => void;
  onFocusBlock?: (blockId: string) => void;
  canUseAi?: boolean;
  isReadOnly?: boolean;
}

const KIND_STYLE: Record<FacetKind, { colorVar: string; softVar: string; tagClass: string }> = {
  juicio_propio: {
    colorVar: 'var(--node-opinion)',
    softVar: 'var(--node-opinion-soft)',
    tagClass: 'tag-opinion',
  },
  ejemplo_ilustrativo: {
    colorVar: 'var(--node-example)',
    softVar: 'var(--node-example-soft)',
    tagClass: 'tag-example',
  },
  confrontacion_autores: {
    colorVar: 'var(--node-source)',
    softVar: 'var(--node-source-soft)',
    tagClass: 'tag-source',
  },
  digresion_reflexiva: {
    colorVar: 'var(--node-curiosity)',
    softVar: 'var(--node-curiosity-soft)',
    tagClass: 'tag-curiosity',
  },
};

function truncate(str: string, max: number): string {
  const clean = str.trim();
  if (!clean) return 'Sin escribir';
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

export const LogicMirrorPanel: React.FC<LogicMirrorPanelProps> = ({
  layout,
  project,
  diagnostics,
  focusedBlockId,
  onJumpToStage,
  onReorderFacets,
  onAddFacetFromMap,
  onChangeProject,
  onFocusBlock,
  canUseAi = true,
  isReadOnly = false,
}) => {
  const hasDocumentReview = Boolean(project.documentReview);
  const [mapMode, setMapMode] = useState<'burbujas' | 'orden' | 'auditor' | 'revision'>(() =>
    layout === 'sidebar' && project.documentReview ? 'revision' : 'burbujas'
  );
  const activeMode =
    mapMode === 'revision' && !hasDocumentReview ? 'burbujas' : mapMode;

  const handleToggleReviewCorrection = (
    sectionId: string,
    correctionId: string,
    resolved: boolean
  ) => {
    if (!onChangeProject) return;
    onChangeProject((prev) => {
      if (!prev.documentReview) return prev;
      return {
        ...prev,
        documentReview: {
          ...prev.documentReview,
          detectedSections: prev.documentReview.detectedSections.map((sec) =>
            sec.id === sectionId
              ? {
                  ...sec,
                  corrections: sec.corrections.map((corr) =>
                    corr.id === correctionId ? { ...corr, resolved } : corr
                  ),
                }
              : sec
          ),
        },
      };
    });
  };
  const docSpec = getDocumentTypeSpec(project.meta.documentType);
  const docProfile = getDocumentProfile(project.meta.documentType);
  const docRoles = resolveDocumentRoles(project.meta.documentType, project.advisorGuidelines);
  const roleList = getDocumentRoleList(project.meta.documentType, project.advisorGuidelines);
  const sourceMap = new Map(project.sources.map((s) => [s.id, s]));
  const cardMap = new Map(project.cards.map((c) => [c.id, c]));

  const centralQuestion =
    project.etapa3.refinedProblem.trim() ||
    project.etapa1.initialProblem.trim() ||
    'Tu pregunta';

  const bubbleItems =
    layout === 'stage'
      ? project.cards.map((c) => ({
          id: c.id,
          title: c.title,
          kind: c.group,
          words: countWords(c.content),
          badge:
            c.sourceId && sourceMap.get(c.sourceId)
              ? formatShortSourceBadge(sourceMap.get(c.sourceId)!)
              : undefined,
          loose: false,
        }))
      : project.facets.map((f) => {
          const srcIds = new Set<string>(f.citedSourceIds);
          f.linkedCardIds.forEach((cid) => {
            const c = cardMap.get(cid);
            if (c?.sourceId) srcIds.add(c.sourceId);
          });
          const firstSrc = Array.from(srcIds)[0];
          return {
            id: f.id,
            title: f.title,
            kind: f.kind,
            words: countWords(f.content),
            badge:
              firstSrc && sourceMap.get(firstSrc)
                ? formatShortSourceBadge(sourceMap.get(firstSrc)!)
                : undefined,
            loose: f.kind === 'digresion_reflexiva' && !f.reconnectsToTheme,
          };
        });

  // Crisp cartographic orbital constellation (numbered nodes) paired with full-title index below
  const cx = 180;
  const cy = 112;
  const count = Math.max(1, bubbleItems.length);
  const radius = count > 6 ? 82 : 76;

  const activateOnKey = (e: React.KeyboardEvent, action: () => void) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      action();
    }
  };

  return (
    <aside
      className={layout === 'stage' ? 'surface-well stack-md' : 'side-drawer is-mirror'}
      aria-label={`Espejo lógico de ${docProfile.label}`}
    >
      <div className={layout === 'sidebar' && hasDocumentReview ? 'stack-xs' : 'row-between wrap-row'}>
        <h2 className="section-heading">
          {layout === 'sidebar' && activeMode === 'revision'
            ? 'Correcciones por apartado'
            : layout === 'sidebar' && activeMode === 'auditor'
              ? 'Auditor de voz'
              : layout === 'sidebar' && activeMode === 'orden'
                ? docProfile.stage4.indexTitle
                : docProfile.stage4.mapTitle}
        </h2>
        {layout === 'sidebar' && (
          <div
            className={hasDocumentReview ? 'seg-group stretch compact-tabs' : 'seg-group'}
            role="tablist"
            aria-label="Modo de visualización del mapa"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeMode === 'burbujas'}
              className={activeMode === 'burbujas' ? 'seg-tab active' : 'seg-tab'}
              onClick={() => setMapMode('burbujas')}
            >
              <Network size={14} strokeWidth={1.5} aria-hidden="true" /> Mapa
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeMode === 'orden'}
              className={activeMode === 'orden' ? 'seg-tab active' : 'seg-tab'}
              onClick={() => setMapMode('orden')}
            >
              <Workflow size={14} strokeWidth={1.5} aria-hidden="true" /> Flujo
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeMode === 'auditor'}
              className={activeMode === 'auditor' ? 'seg-tab active' : 'seg-tab'}
              onClick={() => setMapMode('auditor')}
            >
              <Feather size={14} strokeWidth={1.5} aria-hidden="true" /> Voz
            </button>
            {hasDocumentReview && (
              <button
                type="button"
                role="tab"
                aria-selected={activeMode === 'revision'}
                className={activeMode === 'revision' ? 'seg-tab active' : 'seg-tab'}
                onClick={() => setMapMode('revision')}
              >
                <ClipboardCheck size={14} strokeWidth={1.5} aria-hidden="true" /> Revisión
              </button>
            )}
          </div>
        )}
      </div>

      {activeMode === 'revision' && layout === 'sidebar' && project.documentReview ? (
        <DocumentReviewPanel
          compact
          review={project.documentReview}
          isReadOnly={isReadOnly}
          onToggleCorrection={handleToggleReviewCorrection}
        />
      ) : activeMode === 'auditor' && layout === 'sidebar' ? (
        <VoiceAuditorPanel
          project={project}
          onChangeProject={onChangeProject}
          onFocusBlock={onFocusBlock}
          canUseAi={canUseAi}
          isReadOnly={isReadOnly}
          compact
        />
      ) : activeMode === 'burbujas' || layout === 'stage' ? (
        bubbleItems.length === 0 ? (
          <EmptyState
            icon={<Compass size={20} strokeWidth={1.5} />}
            title="Tu mapa está esperando fichas"
            description={docProfile.stage4.mapEmptyDesc}
            actionLabel="Ir a Fuentes"
            onAction={() => onJumpToStage(2)}
          />
        ) : (
          <div className="map-stage">
            <svg
              viewBox="0 0 360 224"
              className="bubbles-svg"
              role="group"
              aria-label={`Mapa radial de ${bubbleItems.length} ideas alrededor de la pregunta central`}
            >
              <circle
                cx={cx}
                cy={cy}
                r={radius}
                fill="none"
                stroke="var(--color-rule)"
                strokeDasharray="4 5"
              />

              {bubbleItems.map((item, i) => {
                const angle = (2 * Math.PI * i) / count - Math.PI / 2;
                const cosA = Math.cos(angle);
                const sinA = Math.sin(angle);
                const nx = cx + radius * cosA;
                const ny = cy + radius * sinA;
                const nodeR = Math.min(20, Math.max(15, 14 + Math.sqrt(item.words) * 0.55));
                const theme = KIND_STYLE[item.kind];
                const roleLabel = docRoles[item.kind]?.shortLabel ?? 'Apartado';
                const isFocused = focusedBlockId === item.id;
                const canJump = layout === 'sidebar';

                return (
                  <g
                    key={item.id}
                    className="svg-node"
                    role={canJump ? 'button' : undefined}
                    tabIndex={canJump ? 0 : undefined}
                    aria-label={`${i + 1}. ${item.title} (${roleLabel})`}
                    onClick={() => canJump && onJumpToStage(6, item.id)}
                    onKeyDown={(e) => canJump && activateOnKey(e, () => onJumpToStage(6, item.id))}
                  >
                    <line
                      x1={cx}
                      y1={cy}
                      x2={nx}
                      y2={ny}
                      stroke={item.loose ? 'var(--color-warning)' : 'var(--color-rule-strong)'}
                      strokeWidth={isFocused ? 2.4 : 1.5}
                      strokeDasharray={item.loose ? '5 4' : undefined}
                    />
                    <circle
                      className="svg-node-ring"
                      cx={nx}
                      cy={ny}
                      r={nodeR}
                      fill={theme.colorVar}
                      stroke={isFocused ? 'var(--color-ink)' : 'var(--color-surface)'}
                      strokeWidth={isFocused ? 3 : 2}
                    />
                    <text
                      x={nx}
                      y={ny + 4.5}
                      textAnchor="middle"
                      fill="var(--node-ink)"
                      fontSize="13"
                      fontWeight="700"
                    >
                      {i + 1}
                    </text>
                  </g>
                );
              })}

              <g
                className="svg-node"
                role="button"
                tabIndex={0}
                aria-label={`Pregunta eje: ${centralQuestion}. Ir a Etapa III`}
                onClick={() => onJumpToStage(3)}
                onKeyDown={(e) => activateOnKey(e, () => onJumpToStage(3))}
              >
                <circle
                  className="svg-node-ring"
                  cx={cx}
                  cy={cy}
                  r={38}
                  fill="var(--color-surface)"
                  stroke="var(--color-accent)"
                  strokeWidth="2.2"
                />
                <text
                  x={cx}
                  y={cy - 3}
                  textAnchor="middle"
                  fill="var(--color-accent)"
                  fontSize="11"
                  fontWeight="700"
                >
                  Eje central
                </text>
                <text
                  x={cx}
                  y={cy + 12}
                  textAnchor="middle"
                  fill="var(--color-muted)"
                  fontSize="10"
                  fontWeight="500"
                >
                  {bubbleItems.length === 1 ? '1 idea' : `${bubbleItems.length} ideas`}
                </text>
              </g>
            </svg>

            <ul className="map-node-index" aria-label="Índice completo de ideas del mapa">
              {bubbleItems.map((item, i) => {
                const theme = KIND_STYLE[item.kind];
                const roleLabel = docRoles[item.kind]?.shortLabel ?? 'Apartado';
                const isFocused = focusedBlockId === item.id;
                const canJump = layout === 'sidebar';
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={`map-node-btn ${isFocused ? 'focused' : ''}`}
                      onClick={() => (canJump ? onJumpToStage(6, item.id) : onJumpToStage(4))}
                    >
                      <span
                        className="map-node-num"
                        style={{ background: theme.colorVar }}
                        aria-hidden="true"
                      >
                        {i + 1}
                      </span>
                      <span className="map-node-text">
                        <span className="map-node-title">{item.title || 'Sin título'}</span>
                        <span className="map-node-meta">
                          {roleLabel}
                          {item.badge ? ` · ${item.badge}` : ''}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="map-legend" aria-label={`Leyenda de roles de ${docProfile.label}`}>
              {roleList.map((role) => {
                const swatchClass =
                  role.kind === 'juicio_propio'
                    ? 'opinion'
                    : role.kind === 'ejemplo_ilustrativo'
                      ? 'example'
                      : role.kind === 'confrontacion_autores'
                        ? 'source'
                        : 'curiosity';
                return (
                  <span key={role.kind} className="legend-item">
                    <span className={`legend-swatch ${swatchClass}`} aria-hidden="true" />{' '}
                    {role.shortLabel}
                  </span>
                );
              })}
            </div>
          </div>
        )
      ) : (
        <div className="stack-xs">
          <div className="flow-anchor-box">
            <span className="flow-anchor-label">{docSpec.introLabel}</span>
            <p className="muted-xs">{truncate(centralQuestion, 72)}</p>
          </div>
          <div className="flow-stem" aria-hidden="true" />
          {project.facets.map((f, i) => {
            const th = KIND_STYLE[f.kind];
            const roleLabel = docRoles[f.kind]?.shortLabel ?? 'Apartado';
            return (
              <div
                key={f.id}
                className={`flow-row ${focusedBlockId === f.id ? 'focused' : ''}`}
              >
                <button
                  type="button"
                  className="flow-jump-btn"
                  onClick={() => onJumpToStage(6, f.id)}
                >
                  <div className="row-between">
                    <span className={`role-tag ${th.tagClass}`}>{roleLabel}</span>
                    <span className="muted-xs mono-num">{countWords(f.content)} pal.</span>
                  </div>
                  <span className="flow-jump-title">
                    {i + 1}. {truncate(f.title, 40)}
                  </span>
                </button>
                {onReorderFacets && (
                  <div className="stack-xs">
                    <button
                      type="button"
                      className="icon-action sm"
                      disabled={i === 0}
                      onClick={() => onReorderFacets(i, i - 1)}
                      aria-label={`Subir párrafo ${i + 1}`}
                      title="Subir párrafo"
                    >
                      <ArrowUp size={13} strokeWidth={1.5} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="icon-action sm"
                      disabled={i === project.facets.length - 1}
                      onClick={() => onReorderFacets(i, i + 1)}
                      aria-label={`Bajar párrafo ${i + 1}`}
                      title="Bajar párrafo"
                    >
                      <ArrowDown size={13} strokeWidth={1.5} aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
          {onAddFacetFromMap && (
            <button type="button" className="action-outline sm full-w" onClick={onAddFacetFromMap}>
              <Plus size={14} strokeWidth={1.5} aria-hidden="true" /> Añadir apartado
            </button>
          )}
          <div className="flow-stem" aria-hidden="true" />
          <div className="flow-anchor-box">
            <span className="flow-anchor-label">{docSpec.conclusionLabel}</span>
            <p className="muted-xs">{truncate(project.conclusion.planSynthesis || 'Conclusión y apertura', 72)}</p>
          </div>
        </div>
      )}

      <div className="voice-gauge">
        <div className="row-between">
          <span className="voice-label">
            <Feather size={14} strokeWidth={1.6} aria-hidden="true" /> Tu propia voz
          </span>
          <strong className="mono-num">{diagnostics.ownVoicePercent}%</strong>
        </div>
        <div
          className="meter-track"
          role="progressbar"
          aria-valuenow={diagnostics.ownVoicePercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Porcentaje de voz propia frente a citas textuales"
        >
          <div
            className="meter-fill"
            style={{ transform: `scaleX(${diagnostics.ownVoicePercent / 100})` }}
          />
        </div>
        <div className="row-between muted-xs mono-num">
          <span>
            {diagnostics.totalWords === 1 ? '1 palabra' : `${diagnostics.totalWords} palabras`}
          </span>
          <span>
            {diagnostics.usedSourceIds.length === 1
              ? '1 cita APA'
              : `${diagnostics.usedSourceIds.length} citas APA`}
          </span>
        </div>
      </div>

      <div className="stack-xs">
        <span className="meta-label">{docProfile.stage4.guideObsTitle}</span>
        {diagnostics.items.slice(0, 3).map((item) => (
          <button
            key={item.id}
            type="button"
            className={`guide-tip-row sev-${item.severity}`}
            onClick={() => onJumpToStage(item.stage, item.blockId)}
          >
            <span className="guide-ico" aria-hidden="true">
              {item.severity === 'logro' ? (
                <CheckCircle2 size={16} strokeWidth={1.5} />
              ) : (
                <Lightbulb size={16} strokeWidth={1.5} />
              )}
            </span>
            <div>
              <span className="guide-tip-title">{item.title}</span>
              <p className="guide-tip-msg">{item.message}</p>
            </div>
          </button>
        ))}
      </div>
    </aside>
  );
};
