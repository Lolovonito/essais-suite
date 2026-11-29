import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Compass,
  Lightbulb,
  Network,
  Plus,
  Sparkles,
  Workflow,
} from 'lucide-react';
import { countWords, formatShortSourceBadge } from '../core/apa.ts';
import type { DiagnosticReport, EssayProject, FacetKind, StageId } from '../core/types.ts';
import { EmptyState } from './ui/StateViews.tsx';

interface LogicMirrorPanelProps {
  layout: 'stage' | 'sidebar';
  project: EssayProject;
  diagnostics: DiagnosticReport;
  focusedBlockId: string | null;
  onJumpToStage: (stage: StageId, blockId?: string) => void;
  onReorderFacets?: (fromIdx: number, toIdx: number) => void;
  onAddFacetFromMap?: () => void;
}

const KIND_THEME: Record<FacetKind, { colorVar: string; softVar: string; label: string }> = {
  juicio_propio: {
    colorVar: 'var(--node-opinion)',
    softVar: 'var(--node-opinion-soft)',
    label: 'Opinión',
  },
  ejemplo_ilustrativo: {
    colorVar: 'var(--node-example)',
    softVar: 'var(--node-example-soft)',
    label: 'Ejemplo',
  },
  confrontacion_autores: {
    colorVar: 'var(--node-source)',
    softVar: 'var(--node-source-soft)',
    label: 'Lectura',
  },
  digresion_reflexiva: {
    colorVar: 'var(--node-curiosity)',
    softVar: 'var(--node-curiosity-soft)',
    label: 'Curiosidad',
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
}) => {
  const [mapMode, setMapMode] = useState<'burbujas' | 'orden'>('burbujas');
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

  const cx = 185;
  const cy = 158;
  const radius = 92;
  const count = Math.max(1, bubbleItems.length);

  return (
    <aside
      className={layout === 'stage' ? 'glass-card card-pad stack-md' : 'glass-side-drawer stack-md'}
    >
      <div className="row-between">
        <div>
          <span className="kicker-chip">
            {layout === 'stage' ? 'Organizador gráfico' : 'Espejo lógico'}
          </span>
          <h3 className="card-h3">Mapa de tus ideas</h3>
        </div>
        {layout === 'sidebar' && (
          <div className="segmented-liquid mini">
            <button
              type="button"
              className={mapMode === 'burbujas' ? 'seg-btn active' : 'seg-btn'}
              onClick={() => setMapMode('burbujas')}
            >
              <Network size={13} /> Mapa
            </button>
            <button
              type="button"
              className={mapMode === 'orden' ? 'seg-btn active' : 'seg-btn'}
              onClick={() => setMapMode('orden')}
            >
              <Workflow size={13} /> Flujo
            </button>
          </div>
        )}
      </div>

      {mapMode === 'burbujas' || layout === 'stage' ? (
        bubbleItems.length === 0 ? (
          <EmptyState
            icon={<Compass size={18} />}
            title="Tu mapa está esperando ideas"
            description="Guarda fichas en la Etapa II o agrega una nota rápida a la izquierda para ver cómo orbitan alrededor de tu pregunta."
            actionLabel="Ir a Fuentes"
            onAction={() => onJumpToStage(2)}
          />
        ) : (
          <div className="bubble-stage-glass">
            <svg viewBox="0 0 370 302" className="bubbles-svg" aria-label="Mapa radial de ideas">
              <circle
                cx={cx}
                cy={cy}
                r={radius}
                fill="none"
                stroke="var(--border-subtle)"
                strokeDasharray="4 5"
              />

              {bubbleItems.map((item, i) => {
                const angle = (2 * Math.PI * i) / count - Math.PI / 2;
                const nx = cx + radius * Math.cos(angle);
                const ny = cy + radius * Math.sin(angle);
                const nodeR = Math.min(25, Math.max(17, 15 + Math.sqrt(item.words) * 0.85));
                const theme = KIND_THEME[item.kind];
                const isFocused = focusedBlockId === item.id;

                const isTopHalf = ny < cy - 20;
                const titleY = isTopHalf ? ny - nodeR - (item.badge ? 16 : 8) : ny + nodeR + 14;
                const badgeY = isTopHalf ? ny - nodeR - 5 : ny + nodeR + 25;

                return (
                  <g
                    key={item.id}
                    className="svg-bubble-node"
                    onClick={() => layout === 'sidebar' && onJumpToStage(6, item.id)}
                  >
                    <line
                      x1={cx}
                      y1={cy}
                      x2={nx}
                      y2={ny}
                      stroke={item.loose ? 'var(--status-warning)' : 'var(--border-strong)'}
                      strokeWidth={isFocused ? 2.6 : 1.5}
                      strokeDasharray={item.loose ? '5 4' : undefined}
                    />
                    <circle
                      cx={nx}
                      cy={ny}
                      r={nodeR}
                      fill={theme.colorVar}
                      stroke="var(--bg-surface)"
                      strokeWidth={isFocused ? 3.5 : 2}
                    />
                    <text
                      x={nx}
                      y={ny + 4}
                      textAnchor="middle"
                      fill="var(--accent-on-primary)"
                      fontSize="11"
                      fontWeight="700"
                      fontFamily="var(--font-mono)"
                    >
                      {i + 1}
                    </text>
                    <text
                      x={nx}
                      y={titleY}
                      textAnchor="middle"
                      fill="var(--ink-primary)"
                      fontSize="9.5"
                      fontWeight="600"
                    >
                      {truncate(item.title, 18)}
                    </text>
                    {item.badge && (
                      <text
                        x={nx}
                        y={badgeY}
                        textAnchor="middle"
                        fill="var(--accent-primary)"
                        fontSize="8.5"
                        fontWeight="600"
                        fontFamily="var(--font-mono)"
                      >
                        {item.badge}
                      </text>
                    )}
                  </g>
                );
              })}

              <g className="svg-bubble-node" onClick={() => onJumpToStage(3)}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={39}
                  fill="var(--bg-surface)"
                  stroke="var(--accent-primary)"
                  strokeWidth="2.2"
                />
                <text
                  x={cx}
                  y={cy - 4}
                  textAnchor="middle"
                  fill="var(--accent-primary)"
                  fontSize="8.5"
                  fontWeight="700"
                  letterSpacing="0.06em"
                >
                  PREGUNTA EJE
                </text>
                <text
                  x={cx}
                  y={cy + 9}
                  textAnchor="middle"
                  fill="var(--ink-secondary)"
                  fontSize="8.5"
                >
                  {truncate(centralQuestion, 15)}
                </text>
              </g>
            </svg>
            <p className="muted-xs center-text">
              {layout === 'stage'
                ? 'Cada ficha clasificada ilumina un ángulo de tu pregunta central.'
                : 'Haz clic en un nodo para ir directo a ese párrafo.'}
            </p>
          </div>
        )
      ) : (
        <div className="stack-xs">
          <div className="flow-pill-box">
            <small>Inicio</small>
            <p>{truncate(centralQuestion, 72)}</p>
          </div>
          <div className="flow-stem" />
          {project.facets.map((f, i) => {
            const th = KIND_THEME[f.kind];
            return (
              <div
                key={f.id}
                className={`flow-step-btn ${focusedBlockId === f.id ? 'focused' : ''}`}
                onClick={() => onJumpToStage(6, f.id)}
                role="button"
                tabIndex={0}
              >
                <div className="row-between">
                  <span className="soft-tag" style={{ background: th.softVar, color: th.colorVar }}>
                    {th.label}
                  </span>
                  <div className="row-end">
                    <small className="mono-num">{countWords(f.content)} pal.</small>
                    {onReorderFacets && (
                      <>
                        <button
                          type="button"
                          className="btn-icon-glass tiny"
                          disabled={i === 0}
                          onClick={(e) => {
                            e.stopPropagation();
                            onReorderFacets(i, i - 1);
                          }}
                          title="Subir párrafo"
                        >
                          <ArrowUp size={11} />
                        </button>
                        <button
                          type="button"
                          className="btn-icon-glass tiny"
                          disabled={i === project.facets.length - 1}
                          onClick={(e) => {
                            e.stopPropagation();
                            onReorderFacets(i, i + 1);
                          }}
                          title="Bajar párrafo"
                        >
                          <ArrowDown size={11} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <strong>
                  {i + 1}. {truncate(f.title, 44)}
                </strong>
              </div>
            );
          })}
          {onAddFacetFromMap && (
            <button type="button" className="btn-glass-pill sm full-w" onClick={onAddFacetFromMap}>
              <Plus size={12} /> Añadir párrafo desde el mapa
            </button>
          )}
          <div className="flow-stem" />
          <div className="flow-pill-box">
            <small>Cierre</small>
            <p>{truncate(project.conclusion.planSynthesis || 'Conclusión y apertura', 72)}</p>
          </div>
        </div>
      )}

      <div className="voice-gauge-glass">
        <div className="row-between">
          <span className="voice-title">
            <Sparkles size={14} /> Tu propia voz
          </span>
          <strong className="mono-num">{diagnostics.ownVoicePercent}%</strong>
        </div>
        <div className="liquid-bar-track">
          <div className="liquid-bar-fill" style={{ width: `${diagnostics.ownVoicePercent}%` }} />
        </div>
        <div className="row-between muted-xs mono-num">
          <span>{diagnostics.totalWords} palabras</span>
          <span>{diagnostics.usedSourceIds.length} cita(s) APA</span>
        </div>
      </div>

      <div className="stack-xs">
        <span className="mini-heading">Observaciones del guía</span>
        {diagnostics.items.slice(0, 3).map((item) => (
          <button
            key={item.id}
            type="button"
            className={`guide-tip-btn sev-${item.severity}`}
            onClick={() => onJumpToStage(item.stage, item.blockId)}
          >
            <span className="guide-ico">
              {item.severity === 'logro' ? <CheckCircle2 size={15} /> : <Lightbulb size={15} />}
            </span>
            <div>
              <strong>{item.title}</strong>
              <p>{item.message}</p>
            </div>
          </button>
        ))}
      </div>
    </aside>
  );
};
