import React, { useRef, useState } from 'react';
import {
  FileCheck2,
  FileUp,
  Loader2,
  Lock,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { countWords } from '../core/apa.ts';
import type { RubricSourceFile } from '../core/types.ts';
import {
  parseRubricFile,
  RUBRIC_FILE_ACCEPT,
  RubricFileError,
} from '../services/files/rubricFileParser.ts';

interface RubricDropzoneProps {
  value?: RubricSourceFile | null;
  locked?: boolean;
  disabled?: boolean;
  compact?: boolean;
  emptyTitle?: string;
  helperText?: string;
  lockedText?: string;
  selectLabel?: string;
  replaceLabel?: string;
  ariaLabel?: string;
  onLockedClick?: () => void;
  onParsed: (parsed: RubricSourceFile) => void | Promise<void>;
  onClear?: () => void;
}

export const RubricDropzone: React.FC<RubricDropzoneProps> = ({
  value,
  locked = false,
  disabled = false,
  compact = false,
  emptyTitle = 'Sube tu rúbrica, guía docente o plantilla',
  helperText,
  lockedText,
  selectLabel = 'Elegir archivo',
  replaceLabel = 'Cambiar',
  ariaLabel,
  onLockedClick,
  onParsed,
  onClear,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file || disabled) return;
    if (locked) {
      onLockedClick?.();
      return;
    }

    setErrorMsg(null);
    setParsing(true);
    try {
      const parsed = await parseRubricFile(file);
      await onParsed(parsed);
    } catch (err) {
      if (err instanceof RubricFileError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'No fue posible extraer el texto de este archivo.'
        );
      }
    } finally {
      setParsing(false);
    }
  };

  const triggerPicker = () => {
    if (disabled || parsing) return;
    if (locked) {
      onLockedClick?.();
      return;
    }
    inputRef.current?.click();
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (disabled || parsing) return;
    if (!dragging) setDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (disabled || parsing) return;
    if (locked) {
      onLockedClick?.();
      return;
    }
    const file = e.dataTransfer.files?.[0];
    void handleFile(file);
  };

  const wordCount = value ? countWords(value.extractedText) : 0;

  return (
    <div className="stack-xs">
      <div className={`rubric-drop-shell ${compact ? 'is-compact' : ''} ${dragging ? 'is-dragging' : ''} ${locked ? 'is-locked' : ''}`}>
        <div
          className="rubric-drop-core"
          role="button"
          tabIndex={disabled ? -1 : 0}
          aria-disabled={disabled}
          aria-label={
            ariaLabel ||
            (locked
              ? 'Subida de archivo reservada para planes de paga'
              : 'Arrastra aquí tu archivo o pulsa para seleccionarlo')
          }
          onClick={triggerPicker}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              triggerPicker();
            }
          }}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <input
            ref={inputRef}
            type="file"
            accept={RUBRIC_FILE_ACCEPT}
            className="sr-hidden"
            disabled={disabled || locked}
            aria-hidden="true"
            tabIndex={-1}
            onChange={(e) => {
              const file = e.target.files?.[0];
              void handleFile(file);
              e.target.value = '';
            }}
          />

          <div className="rubric-drop-icon" aria-hidden="true">
            {parsing ? (
              <Loader2 size={18} strokeWidth={1.5} className="spin-icon" />
            ) : locked ? (
              <Lock size={17} strokeWidth={1.5} />
            ) : value ? (
              <FileCheck2 size={18} strokeWidth={1.5} />
            ) : (
              <FileUp size={18} strokeWidth={1.5} />
            )}
          </div>

          <div className="rubric-drop-copy">
            <div className="rubric-drop-title-row">
              <strong className="rubric-drop-title">
                {parsing
                  ? 'Extrayendo texto en tu navegador…'
                  : value
                    ? value.sourceFileName
                    : emptyTitle}
              </strong>
              {locked ? (
                <span className="doc-pro-badge">Pro</span>
              ) : value ? (
                <span className="role-tag tag-example mono-num">
                  {value.fileType.toUpperCase()}
                </span>
              ) : null}
            </div>

            <p className="muted-xs">
              {locked
                ? lockedText ||
                  'Disponible en plan de paga. Extrae automáticamente secciones, extensión y reglas APA 7 desde .pdf, .docx, .txt o .md.'
                : value
                  ? `${wordCount} palabras extraídas en local (sin subir archivos pesados). Arrastra otro archivo para reemplazarlo.`
                  : helperText ||
                    'Arrastra un archivo .pdf, .docx, .txt o .md (máx. 10 MB) o selecciónalo para configurar tu estructura automáticamente.'}
            </p>
          </div>

          <div className="rubric-drop-actions">
            {!locked && value && onClear && (
              <button
                type="button"
                className="icon-action sm danger"
                aria-label="Quitar archivo"
                title="Quitar archivo"
                onClick={(e) => {
                  e.stopPropagation();
                  setErrorMsg(null);
                  onClear();
                }}
              >
                <Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />
              </button>
            )}
            <span className="action-outline sm rubric-drop-cta" aria-hidden="true">
              {locked ? (
                <>
                  <Sparkles size={13} strokeWidth={1.5} /> Desbloquear
                </>
              ) : (
                <>
                  <Upload size={13} strokeWidth={1.5} /> {value ? replaceLabel : selectLabel}
                </>
              )}
            </span>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="editorial-note tone-warning" role="alert">
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
};
