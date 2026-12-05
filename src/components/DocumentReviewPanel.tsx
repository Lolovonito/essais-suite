import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Loader2,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { getDocumentProfile } from '../config/documentProfiles.ts';
import type {
  DocumentReviewReport,
  DocumentSectionStatus,
} from '../core/types.ts';

interface DocumentReviewPanelProps {
  review: DocumentReviewReport | null;
  loading?: boolean;
  error?: string | null;
  compact?: boolean;
  isReadOnly?: boolean;
  onToggleCorrection?: (sectionId: string, correctionId: string, resolved: boolean) => void;
  onReanalyze?: () => void;
  onUseLocalFallback?: () => void;
  onOpenInStudio?: () => void;
}

const STATUS_META: Record<
  DocumentSectionStatus,
  { label: string; tagClass: string }
> = {
  bien: { label: 'Bien', tagClass: 'tag-example' },
  por_mejorar: { label: 'Por mejorar', tagClass: 'tag-curiosity' },
  faltante: { label: 'Faltante', tagClass: 'tag-error' },
};

export const DocumentReviewPanel: React.FC<DocumentReviewPanelProps> = ({
  review,
  loading = false,
  error = null,
  compact = false,
  isReadOnly = false,
  onToggleCorrection,
  onReanalyze,
  onUseLocalFallback,
  onOpenInStudio,
}) => {
  const [openMap, setOpenMap] = useState<Record<string, boolean>>({});

  if (loading) {
    return (
      <section className="surface-sheet stack-md" aria-busy="true" aria-live="polite">
        <div className="row-actions-compact">
          <Loader2 size={18} strokeWidth={1.6} className="spin-icon" aria-hidden="true" />
          <div className="stack-xs">
            <h2 className="section-heading">Analizando correcciones por apartado…</h2>
            <span className="muted-xs">
              Contrastando estructura, redacción, coherencia y formato APA 7 sección por sección.
            </span>
          </div>
        </div>
        <div className="state-skeleton-stack">
          <div className="skeleton-item compact">
            <div className="skeleton-bar tall w-35" />
            <div className="skeleton-bar w-80" />
          </div>
          <div className="skeleton-item compact">
            <div className="skeleton-bar tall w-55" />
            <div className="skeleton-bar w-100" />
          </div>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="surface-sheet stack-md" role="alert">
        <div className="editorial-note tone-warning">
          <AlertTriangle size={16} strokeWidth={1.5} className="editorial-note-icon" aria-hidden="true" />
          <span>{error}</span>
        </div>
        <div className="row-end wrap-row">
          {onUseLocalFallback && (
            <button type="button" className="action-outline sm" onClick={onUseLocalFallback}>
              Usar revisión estructural local
            </button>
          )}
          {onReanalyze && (
            <button type="button" className="btn-primary sm" onClick={onReanalyze}>
              <RefreshCw size={14} strokeWidth={1.5} aria-hidden="true" /> Reintentar análisis IA
            </button>
          )}
        </div>
      </section>
    );
  }

  if (!review) {
    return null;
  }

  const profile = getDocumentProfile(review.docType);
  const allCorrections = review.detectedSections.flatMap((s) => s.corrections);
  const resolvedCount = allCorrections.filter((c) => c.resolved).length;
  const totalCount = allCorrections.length;

  const isSectionOpen = (id: string, status: DocumentSectionStatus, idx: number) => {
    if (id in openMap) return openMap[id];
    if (compact) return status !== 'bien' && idx < 2;
    return status !== 'bien' || idx === 0;
  };

  return (
    <section
      className={compact ? 'stack-sm' : 'surface-sheet stack-md'}
      aria-label="Correcciones por apartado"
    >
      <div className="row-between wrap-row">
        <div className="stack-xs">
          <div className="row-actions-compact wrap-row">
            <Sparkles size={15} strokeWidth={1.6} aria-hidden="true" />
            <h2 className="section-heading">
              {compact ? 'Revisión por apartado' : `Correcciones por apartado · ${profile.label}`}
            </h2>
            {totalCount > 0 && (
              <span className="role-tag mono-num">
                {resolvedCount}/{totalCount} resueltas
              </span>
            )}
          </div>
          <p className="muted-sm">{review.overallSummary}</p>
        </div>

        <div className="row-actions-compact wrap-row">
          {onReanalyze && !isReadOnly && (
            <button
              type="button"
              className="action-outline sm"
              onClick={onReanalyze}
              title="Ejecutar nuevamente el análisis de correcciones"
            >
              <RefreshCw size={13} strokeWidth={1.5} aria-hidden="true" /> Re-analizar
            </button>
          )}
          {onOpenInStudio && (
            <button type="button" className="btn-primary sm" onClick={onOpenInStudio}>
              <span>Abrir en estudio</span>
              <ArrowRight size={14} strokeWidth={1.6} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {review.notice && (
        <div className="editorial-note" role="status">
          <span>{review.notice}</span>
        </div>
      )}

      <div className="review-accordions">
        {review.detectedSections.map((sec, idx) => {
          const meta = STATUS_META[sec.status] ?? STATUS_META.por_mejorar;
          const expanded = isSectionOpen(sec.id, sec.status, idx);
          const secResolved = sec.corrections.filter((c) => c.resolved).length;
          const secTotal = sec.corrections.length;

          return (
            <article key={sec.id} className={`review-accordion status-${sec.status}`}>
              <button
                type="button"
                className="review-accordion-head"
                aria-expanded={expanded}
                onClick={() =>
                  setOpenMap((prev) => ({
                    ...prev,
                    [sec.id]: !expanded,
                  }))
                }
              >
                <span className="review-accordion-left">
                  {expanded ? (
                    <ChevronDown size={15} strokeWidth={1.6} aria-hidden="true" />
                  ) : (
                    <ChevronRight size={15} strokeWidth={1.6} aria-hidden="true" />
                  )}
                  <span className="review-accordion-title">{sec.sectionTitle}</span>
                </span>

                <span className="review-accordion-right">
                  {secTotal > 0 && (
                    <span className="muted-xs mono-num">
                      {secResolved}/{secTotal}
                    </span>
                  )}
                  <span className={`role-tag ${meta.tagClass}`}>
                    {sec.status === 'bien' ? (
                      <CheckCircle2 size={11} strokeWidth={2} aria-hidden="true" />
                    ) : sec.status === 'faltante' ? (
                      <AlertCircle size={11} strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <AlertTriangle size={11} strokeWidth={2} aria-hidden="true" />
                    )}
                    {meta.label}
                  </span>
                </span>
              </button>

              {expanded && (
                <div className="review-accordion-body stack-sm">
                  <p className="muted-sm">{sec.diagnosis}</p>

                  {sec.corrections.length === 0 ? (
                    <div className="status-pill-ok" role="status">
                      <CheckCircle2 size={14} strokeWidth={1.6} aria-hidden="true" />
                      <span>Sin correcciones pendientes en este apartado.</span>
                    </div>
                  ) : (
                    <ul className="review-corrections-list">
                      {sec.corrections.map((corr) => (
                        <li
                          key={corr.id}
                          className={`review-correction-item ${corr.resolved ? 'is-resolved' : ''}`}
                        >
                          <label className="review-correction-check">
                            <input
                              type="checkbox"
                              disabled={isReadOnly || !onToggleCorrection}
                              checked={corr.resolved}
                              onChange={(e) =>
                                onToggleCorrection?.(sec.id, corr.id, e.target.checked)
                              }
                            />
                            <div className="stack-xs" style={{ minWidth: 0 }}>
                              <strong className="review-correction-issue">{corr.issue}</strong>
                              <p className="muted-sm">{corr.suggestion}</p>
                              {corr.excerpt && (
                                <blockquote className="review-correction-excerpt">
                                  «{corr.excerpt}»
                                </blockquote>
                              )}
                            </div>
                          </label>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
};
