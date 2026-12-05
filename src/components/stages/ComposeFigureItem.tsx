import React from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  AtSign,
  PanelLeft,
  PanelRight,
  SlidersHorizontal,
  Square,
  Trash2,
} from 'lucide-react';
import {
  FIGURE_LAYOUT_OPTIONS,
  FIGURE_WIDTH_OPTIONS,
  normalizeFigureLayout,
} from '../../core/figureLayout.ts';
import type { EssayFigure, FigureLayoutMode } from '../../core/types.ts';

interface AnchorOption {
  id: string;
  label: string;
}

interface ComposeFigureItemProps {
  figure: EssayFigure;
  anchorOptions: AnchorOption[];
  isSelected: boolean;
  isReadOnly?: boolean;
  onToggleSelect: (id: string) => void;
  onUpdate: (id: string, patch: Partial<EssayFigure>) => void;
  onDelete: (id: string) => void;
  onInsertMention: (figureNumber: number) => void;
}

function LayoutIcon({ mode }: { mode: FigureLayoutMode }) {
  switch (mode) {
    case 'left':
      return <AlignLeft size={13} strokeWidth={1.6} aria-hidden="true" />;
    case 'center':
      return <AlignCenter size={13} strokeWidth={1.6} aria-hidden="true" />;
    case 'right':
      return <AlignRight size={13} strokeWidth={1.6} aria-hidden="true" />;
    case 'float-left':
      return <PanelLeft size={13} strokeWidth={1.6} aria-hidden="true" />;
    case 'float-right':
      return <PanelRight size={13} strokeWidth={1.6} aria-hidden="true" />;
  }
}

export const ComposeFigureItem: React.FC<ComposeFigureItemProps> = ({
  figure,
  anchorOptions,
  isSelected,
  isReadOnly = false,
  onToggleSelect,
  onUpdate,
  onDelete,
  onInsertMention,
}) => {
  const norm = normalizeFigureLayout(figure);
  const validIds = new Set(anchorOptions.map((o) => o.id));
  const resolvedAnchor = validIds.has(norm.anchorBlockId) ? norm.anchorBlockId : 'end';

  return (
    <figure
      className={`compose-figure-item is-layout-${norm.layout} ${
        norm.framed ? 'is-framed' : ''
      } ${isSelected ? 'is-selected' : ''}`}
      data-layout={norm.layout}
      data-width-percent={norm.widthPercent}
      data-framed={norm.framed ? 'true' : 'false'}
      style={{ '--fig-width': `${norm.widthPercent}%` } as React.CSSProperties}
      onClick={(e) => {
        e.stopPropagation();
        if (!isSelected) onToggleSelect(figure.id);
      }}
    >
      <div className="compose-figure-head">
        <div className="compose-figure-label-group">
          <span className="compose-figure-num">Figura {figure.number}</span>
          {!isReadOnly && (
            <button
              type="button"
              className={`compose-fig-config-btn no-print ${isSelected ? 'active' : ''}`}
              aria-expanded={isSelected}
              onClick={(e) => {
                e.stopPropagation();
                onToggleSelect(figure.id);
              }}
              title="Configurar tamaño, alineación y distribución en la hoja"
            >
              <SlidersHorizontal size={12} strokeWidth={1.6} aria-hidden="true" />
              <span>{isSelected ? 'Listo' : 'Distribución'}</span>
            </button>
          )}
        </div>

        {!isReadOnly && (
          <div className="compose-figure-quick no-print">
            <button
              type="button"
              className="compose-fig-mini-btn"
              onClick={(e) => {
                e.stopPropagation();
                onInsertMention(figure.number);
              }}
              title={`Insertar «(véase Figura ${figure.number})» en el cursor`}
            >
              <AtSign size={12} strokeWidth={1.6} aria-hidden="true" />
              <span>Citar</span>
            </button>
            <button
              type="button"
              className="icon-action sm"
              aria-label={`Eliminar Figura ${figure.number}`}
              title={`Eliminar Figura ${figure.number}`}
              onClick={(e) => {
                e.stopPropagation();
                onDelete(figure.id);
              }}
            >
              <Trash2 size={13} strokeWidth={1.6} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {isSelected && !isReadOnly && (
        <div
          className="compose-figure-toolbar no-print"
          role="toolbar"
          aria-label={`Configuración de distribución de Figura ${figure.number}`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="compose-fig-control-row">
            <span className="compose-fig-ctrl-label">Tamaño</span>
            <div className="compose-fig-pill-group" role="group" aria-label="Ancho de la figura">
              {FIGURE_WIDTH_OPTIONS.map((w) => (
                <button
                  key={w}
                  type="button"
                  aria-pressed={norm.widthPercent === w}
                  className={norm.widthPercent === w ? 'compose-fig-pill active' : 'compose-fig-pill'}
                  onClick={() => {
                    const patch: Partial<EssayFigure> = { widthPercent: w };
                    if (
                      w === 100 &&
                      (norm.layout === 'float-left' || norm.layout === 'float-right')
                    ) {
                      patch.layout = 'center';
                    }
                    onUpdate(figure.id, patch);
                  }}
                >
                  {w}%
                </button>
              ))}
            </div>
          </div>

          <div className="compose-fig-control-row">
            <span className="compose-fig-ctrl-label">Distribución</span>
            <div className="compose-fig-pill-group" role="group" aria-label="Distribución en la hoja">
              {FIGURE_LAYOUT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={norm.layout === opt.id}
                  className={norm.layout === opt.id ? 'compose-fig-pill active' : 'compose-fig-pill'}
                  title={opt.label}
                  onClick={() => {
                    const isFloat = opt.id === 'float-left' || opt.id === 'float-right';
                    const patch: Partial<EssayFigure> = { layout: opt.id };
                    if (isFloat && norm.widthPercent === 100) {
                      patch.widthPercent = 50;
                    }
                    onUpdate(figure.id, patch);
                  }}
                >
                  <LayoutIcon mode={opt.id} />
                  <span>{opt.shortLabel}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="compose-fig-control-row">
            <label className="compose-fig-select-wrap">
              <span className="compose-fig-ctrl-label">Ubicación</span>
              <select
                className="compose-fig-select"
                aria-label={`Ubicación de Figura ${figure.number}`}
                value={resolvedAnchor}
                onChange={(e) => onUpdate(figure.id, { anchorBlockId: e.target.value })}
              >
                {anchorOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              aria-pressed={norm.framed}
              className={norm.framed ? 'compose-fig-pill active' : 'compose-fig-pill'}
              onClick={() => onUpdate(figure.id, { framed: !norm.framed })}
              title="Mostrar u ocultar marco de archivo APA alrededor de la imagen"
            >
              <Square size={12} strokeWidth={1.6} aria-hidden="true" />
              <span>Marco</span>
            </button>
          </div>
        </div>
      )}

      {isReadOnly ? (
        <p className="compose-figure-title-static">{figure.title}</p>
      ) : (
        <input
          type="text"
          className="compose-figure-title-input"
          aria-label={`Título en cursiva de Figura ${figure.number}`}
          value={figure.title}
          placeholder="Título descriptivo en cursiva…"
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => onUpdate(figure.id, { title: e.target.value })}
        />
      )}

      <div className="compose-figure-stage">
        {figure.pngDataUrl ? (
          <img
            src={figure.pngDataUrl}
            alt={`Figura ${figure.number}: ${figure.title}`}
            className="compose-figure-media"
          />
        ) : figure.svgMarkup ? (
          <div
            className="compose-figure-media compose-figure-svg"
            dangerouslySetInnerHTML={{ __html: figure.svgMarkup }}
          />
        ) : null}
      </div>

      {isReadOnly ? (
        figure.note.trim() ? (
          <figcaption className="compose-figure-note-static">
            <em>Nota.</em> {figure.note}
          </figcaption>
        ) : null
      ) : (
        <label className="compose-figure-note-row" onClick={(e) => e.stopPropagation()}>
          <em className="compose-figure-note-prefix">Nota.</em>
          <input
            type="text"
            className="compose-figure-note-input"
            aria-label={`Nota APA de Figura ${figure.number}`}
            value={figure.note}
            placeholder="Fuente o aclaración breve…"
            onChange={(e) => onUpdate(figure.id, { note: e.target.value })}
          />
        </label>
      )}
    </figure>
  );
};
