import React, { useEffect, useRef } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';

interface ComposeFindBarProps {
  query: string;
  replacement: string;
  caseSensitive: boolean;
  matchCount: number;
  activeMatchIndex: number;
  onChangeQuery: (value: string) => void;
  onChangeReplacement: (value: string) => void;
  onToggleCaseSensitive: () => void;
  onPrev: () => void;
  onNext: () => void;
  onReplaceOne: () => void;
  onReplaceAll: () => void;
  onClose: () => void;
  isReadOnly?: boolean;
}

export const ComposeFindBar: React.FC<ComposeFindBarProps> = ({
  query,
  replacement,
  caseSensitive,
  matchCount,
  activeMatchIndex,
  onChangeQuery,
  onChangeReplacement,
  onToggleCaseSensitive,
  onPrev,
  onNext,
  onReplaceOne,
  onReplaceAll,
  onClose,
  isReadOnly = false,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  return (
    <div
      className="compose-findbar no-print"
      role="dialog"
      aria-label="Buscar y reemplazar en el manuscrito"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
        }
      }}
    >
      <div className="findbar-row">
        <input
          ref={inputRef}
          type="search"
          className="app-input findbar-input"
          aria-label="Buscar texto"
          placeholder="Buscar en el manuscrito…"
          value={query}
          onChange={(e) => onChangeQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (e.shiftKey) onPrev();
              else onNext();
            }
          }}
        />
        <button
          type="button"
          className={`ribbon-btn sm ${caseSensitive ? 'active' : ''}`}
          aria-pressed={caseSensitive}
          onClick={onToggleCaseSensitive}
          title="Coincidir mayúsculas y minúsculas"
          aria-label="Coincidir mayúsculas y minúsculas"
        >
          <span className="ribbon-text-icon">Aa</span>
        </button>
        <span className="findbar-count mono-num">
          {matchCount === 0 ? '0/0' : `${activeMatchIndex + 1} de ${matchCount}`}
        </span>
        <button
          type="button"
          className="ribbon-btn sm"
          disabled={matchCount === 0}
          onClick={onPrev}
          aria-label="Coincidencia anterior"
          title="Anterior (Shift+Enter)"
        >
          <ChevronUp size={14} strokeWidth={1.7} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="ribbon-btn sm"
          disabled={matchCount === 0}
          onClick={onNext}
          aria-label="Siguiente coincidencia"
          title="Siguiente (Enter)"
        >
          <ChevronDown size={14} strokeWidth={1.7} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="ribbon-btn sm"
          onClick={onClose}
          aria-label="Cerrar búsqueda"
          title="Cerrar (Esc)"
        >
          <X size={14} strokeWidth={1.7} aria-hidden="true" />
        </button>
      </div>

      {!isReadOnly && (
        <div className="findbar-row">
          <input
            type="text"
            className="app-input findbar-input"
            aria-label="Texto de reemplazo"
            placeholder="Reemplazar por…"
            value={replacement}
            onChange={(e) => onChangeReplacement(e.target.value)}
          />
          <button
            type="button"
            className="action-outline sm"
            disabled={matchCount === 0}
            onClick={onReplaceOne}
          >
            Reemplazar
          </button>
          <button
            type="button"
            className="action-outline sm"
            disabled={matchCount === 0}
            onClick={onReplaceAll}
          >
            Todos
          </button>
        </div>
      )}
    </div>
  );
};
