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
  label = 'Cargando contenido...',
}) => (
  <div className="state-skeleton-stack" role="status" aria-busy="true" aria-label={label}>
    {Array.from({ length: count }).map((_, idx) => (
      <div key={idx} className={`skeleton-card ${compact ? 'compact' : ''}`}>
        <div className="skeleton-line w-35" />
        <div className="skeleton-line w-80 tall" />
        {!compact && <div className="skeleton-line w-100" />}
        <div className="skeleton-line w-55" />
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
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}) => (
  <div className="state-box empty" role="region" aria-label={title}>
    <div className="state-icon-badge">{icon}</div>
    <strong className="state-title">{title}</strong>
    <p className="state-desc">{description}</p>
    {actionLabel && onAction && (
      <button type="button" className="btn-glass-pill sm" onClick={onAction}>
        {actionLabel}
      </button>
    )}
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
  <div className="state-box error" role="alert">
    <div className="state-icon-badge error">
      <AlertCircle size={18} />
    </div>
    <strong className="state-title">{title}</strong>
    <p className="state-desc">{message}</p>
    {onRetry && (
      <button type="button" className="btn-glass-pill sm" onClick={onRetry}>
        <RefreshCw size={13} /> {retryLabel}
      </button>
    )}
  </div>
);
