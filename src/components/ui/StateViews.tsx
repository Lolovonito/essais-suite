import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface SkeletonListProps {
  count?: number;
  compact?: boolean;
  label?: string;
}

export const SkeletonList: React.FC<SkeletonListProps> = ({
  count = 3,
  compact = false,
  label = 'Cargando contenido…',
}) => (
  <div className="state-skeleton-stack" role="status" aria-busy="true" aria-label={label}>
    {Array.from({ length: count }).map((_, idx) => (
      <div key={idx} className={`skeleton-item ${compact ? 'compact' : ''}`}>
        <div className="skeleton-bar w-35" />
        <div className="skeleton-bar w-80 tall" />
        {!compact && <div className="skeleton-bar w-100" />}
        <div className="skeleton-bar w-55" />
      </div>
    ))}
  </div>
);

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
}) => (
  <div className="state-panel empty" role="region" aria-label={title}>
    <div className="state-icon" aria-hidden="true">
      {icon}
    </div>
    <strong className="state-title">{title}</strong>
    <p className="state-desc">{description}</p>
    {(actionLabel && onAction) || (secondaryLabel && onSecondary) ? (
      <div className="row-start wrap-row">
        {actionLabel && onAction && (
          <button type="button" className="action-outline sm" onClick={onAction}>
            {actionLabel}
          </button>
        )}
        {secondaryLabel && onSecondary && (
          <button type="button" className="action-quiet sm" onClick={onSecondary}>
            {secondaryLabel}
          </button>
        )}
      </div>
    ) : null}
  </div>
);

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'No se pudo completar la operación',
  message,
  onRetry,
  retryLabel = 'Reintentar',
}) => (
  <div className="state-panel error" role="alert">
    <div className="state-icon" aria-hidden="true">
      <AlertCircle size={20} strokeWidth={1.5} />
    </div>
    <strong className="state-title">{title}</strong>
    <p className="state-desc">{message}</p>
    {onRetry && (
      <button type="button" className="action-outline sm" onClick={onRetry}>
        <RefreshCw size={14} strokeWidth={1.5} aria-hidden="true" /> {retryLabel}
      </button>
    )}
  </div>
);
