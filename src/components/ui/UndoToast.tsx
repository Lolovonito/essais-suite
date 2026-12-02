import React, { useEffect } from 'react';
import { RotateCcw, X } from 'lucide-react';

export interface ToastNotice {
  id: number;
  message: string;
  tone?: 'info' | 'error';
  undoLabel?: string;
  onUndo?: () => void;
}

interface UndoToastProps {
  notice: ToastNotice | null;
  onDismiss: () => void;
}

export const UndoToast: React.FC<UndoToastProps> = ({ notice, onDismiss }) => {
  useEffect(() => {
    if (!notice) return;
    const ms = notice.onUndo ? 8000 : 4200;
    const timer = window.setTimeout(onDismiss, ms);
    return () => window.clearTimeout(timer);
  }, [notice, onDismiss]);

  if (!notice) return null;

  return (
    <div className="undo-toast-wrap no-print">
      <div
        className={`undo-toast ${notice.tone === 'error' ? 'tone-error' : ''}`}
        role={notice.tone === 'error' ? 'alert' : 'status'}
        aria-live={notice.tone === 'error' ? 'assertive' : 'polite'}
      >
        <span>{notice.message}</span>
        {notice.onUndo && (
          <button
            type="button"
            className="undo-toast-action"
            onClick={() => {
              notice.onUndo?.();
              onDismiss();
            }}
          >
            <RotateCcw size={13} strokeWidth={1.6} aria-hidden="true" />{' '}
            {notice.undoLabel || 'Deshacer'}
          </button>
        )}
        <button
          type="button"
          className="undo-toast-close"
          onClick={onDismiss}
          aria-label="Cerrar aviso"
        >
          <X size={15} strokeWidth={1.6} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
