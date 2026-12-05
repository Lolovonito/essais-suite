import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Code2, ImagePlus, Network, Plus, RefreshCw, Table2, Trash2 } from 'lucide-react';
import {
  FIGURE_LAYOUT_OPTIONS,
  FIGURE_WIDTH_OPTIONS,
} from '../core/figureLayout.ts';
import { compressImageToDataUrl, type CompressedImageResult } from '../core/imageCompression.ts';
import type {
  EssayFigure,
  EssayProject,
  EssayTable,
  FigureLayoutMode,
  FigureWidthPercent,
} from '../core/types.ts';
import {
  generateComparisonTableFromProject,
  generateEssayMermaid,
} from '../services/diagrams/mermaidGenerator.ts';
import { renderMermaidToSvg } from '../services/diagrams/mermaidRenderer.ts';

interface DiagramTableStudioProps {
  project: EssayProject;
  onChangeProject: (updater: (prev: EssayProject) => EssayProject) => void;
  onInsertCallout?: (calloutText: string) => void;
  onNotify?: (message: string) => void;
  defaultOpen?: boolean;
  defaultAnchorBlockId?: string;
}

export const DiagramTableStudio: React.FC<DiagramTableStudioProps> = ({
  project,
  onChangeProject,
  onInsertCallout,
  onNotify,
  defaultOpen = true,
  defaultAnchorBlockId = 'end',
}) => {
  const [expanded, setExpanded] = useState(defaultOpen);
  const [mode, setMode] = useState<'diagrama' | 'imagen' | 'tabla'>('diagrama');
  const [variant, setVariant] = useState<'mapa' | 'flujo'>('mapa');
  const [showCode, setShowCode] = useState(false);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadedImage, setUploadedImage] = useState<CompressedImageResult | null>(null);
  const [compressingImg, setCompressingImg] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);
  const [imgTitle, setImgTitle] = useState('Ilustración de apoyo');
  const [imgNote, setImgNote] = useState('Fuente propia.');

  const generatedCode = useMemo(
    () => generateEssayMermaid(project, variant),
    [project, variant]
  );
  const [customCode, setCustomCode] = useState<string | null>(null);
  const activeCode = customCode ?? generatedCode;

  const [svgMarkup, setSvgMarkup] = useState<string>('');
  const [renderError, setRenderError] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);

  const nextFigureNumber = (project.figures?.length ?? 0) + 1;
  const nextTableNumber = (project.tables?.length ?? 0) + 1;

  const [figTitle, setFigTitle] = useState('Estructura argumental del ensayo');
  const [figNote, setFigNote] = useState('Elaboración propia a partir de las fuentes organizadas.');
  const [figLayout, setFigLayout] = useState<FigureLayoutMode>('center');
  const [figWidthPercent, setFigWidthPercent] = useState<FigureWidthPercent>(75);

  const suggestedTable = useMemo(
    () => generateComparisonTableFromProject(project),
    [project]
  );
  const [tableTitle, setTableTitle] = useState('Síntesis comparativa de fuentes y argumentos');
  const [tableNote, setTableNote] = useState('Elaboración propia con base en las lecturas registradas.');
  const [tableHeaders, setTableHeaders] = useState<string[]>(suggestedTable.headers);
  const [tableRows, setTableRows] = useState<string[][]>(suggestedTable.rows);

  useEffect(() => {
    setCustomCode(null);
  }, [variant, generatedCode]);

  useEffect(() => {
    if (!expanded || mode !== 'diagrama') return;
    let active = true;
    setRendering(true);
    setRenderError(null);
    const id = `essais-mermaid-${variant}-${Date.now()}`;
    renderMermaidToSvg(id, activeCode)
      .then((svg) => {
        if (active) setSvgMarkup(svg);
      })
      .catch(() => {
        if (active) setRenderError('No fue posible renderizar el diagrama con esta sintaxis.');
      })
      .finally(() => {
        if (active) setRendering(false);
      });
    return () => {
      active = false;
    };
  }, [expanded, mode, activeCode, variant]);

  const handleInsertFigure = () => {
    if (!svgMarkup) return;

    // Guardamos solo el SVG vectorial en .essai/Firestore (se rasteriza a PNG al vuelo al exportar .docx)
    const isFloat = figLayout === 'float-left' || figLayout === 'float-right';
    const safeWidth: FigureWidthPercent = isFloat && figWidthPercent === 100 ? 50 : figWidthPercent;
    const newFigure: EssayFigure = {
      id: `fig-${Date.now()}`,
      number: nextFigureNumber,
      title: figTitle.trim() || 'Mapa argumental del ensayo',
      note: figNote.trim() || 'Elaboración propia.',
      mermaidCode: activeCode,
      svgMarkup,
      width: 1200,
      height: 720,
      layout: figLayout,
      widthPercent: safeWidth,
      anchorBlockId: defaultAnchorBlockId || 'end',
      createdAt: new Date().toISOString(),
    };

    onChangeProject((prev) => ({
      ...prev,
      figures: [...(prev.figures ?? []), newFigure],
    }));

    if (onInsertCallout) {
      onInsertCallout(`(véase Figura ${newFigure.number})`);
    }
    onNotify?.(`Figura ${newFigure.number} insertada (SVG ligero en .essai).`);
  };

  const handleSelectImageFile = async (file: File) => {
    setImgError(null);
    setCompressingImg(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      setUploadedImage(compressed);
    } catch (err) {
      setImgError(err instanceof Error ? err.message : 'No pudimos comprimir esa imagen.');
    } finally {
      setCompressingImg(false);
    }
  };

  const handleInsertImageFigure = () => {
    if (!uploadedImage) return;
    const isFloat = figLayout === 'float-left' || figLayout === 'float-right';
    const safeWidth: FigureWidthPercent = isFloat && figWidthPercent === 100 ? 50 : figWidthPercent;
    const newFigure: EssayFigure = {
      id: `fig-${Date.now()}`,
      number: nextFigureNumber,
      title: imgTitle.trim() || 'Figura ilustrativa',
      note: imgNote.trim() || 'Elaboración propia.',
      mermaidCode: '',
      pngDataUrl: uploadedImage.dataUrl,
      width: uploadedImage.width,
      height: uploadedImage.height,
      layout: figLayout,
      widthPercent: safeWidth,
      anchorBlockId: defaultAnchorBlockId || 'end',
      createdAt: new Date().toISOString(),
    };

    onChangeProject((prev) => ({
      ...prev,
      figures: [...(prev.figures ?? []), newFigure],
    }));

    if (onInsertCallout) {
      onInsertCallout(`(véase Figura ${newFigure.number})`);
    }
    onNotify?.(
      `Figura ${newFigure.number} añadida (${Math.max(1, Math.round(uploadedImage.bytes / 1024))} KB comprimida).`
    );
    setUploadedImage(null);
  };

  const handleInsertTable = () => {
    const cleanRows = tableRows.filter((row) => row.some((cell) => cell.trim().length > 0));
    if (cleanRows.length === 0) return;

    const newTable: EssayTable = {
      id: `tbl-${Date.now()}`,
      number: nextTableNumber,
      title: tableTitle.trim() || 'Síntesis comparativa del ensayo',
      note: tableNote.trim() || 'Elaboración propia.',
      headers: tableHeaders.map((h) => h.trim() || 'Columna'),
      rows: cleanRows,
      createdAt: new Date().toISOString(),
    };

    onChangeProject((prev) => ({
      ...prev,
      tables: [...(prev.tables ?? []), newTable],
    }));

    if (onInsertCallout) {
      onInsertCallout(`(véase Tabla ${newTable.number})`);
    }
    onNotify?.(`Tabla ${newTable.number} insertada con formato APA 7.`);
  };

  const handleDeleteFigure = (id: string) => {
    onChangeProject((prev) => ({
      ...prev,
      figures: (prev.figures ?? [])
        .filter((f) => f.id !== id)
        .map((f, idx) => ({ ...f, number: idx + 1 })),
    }));
  };

  const handleDeleteTable = (id: string) => {
    onChangeProject((prev) => ({
      ...prev,
      tables: (prev.tables ?? [])
        .filter((t) => t.id !== id)
        .map((t, idx) => ({ ...t, number: idx + 1 })),
    }));
  };

  const totalAssets = (project.figures?.length ?? 0) + (project.tables?.length ?? 0);

  return (
    <section className="surface-well stack-md" aria-label="Figuras Mermaid y Tablas APA 7">
      <div className="row-between wrap-row">
        <div className="stack-xs">
          <h2 className="section-heading">Figuras y tablas comparativas (APA 7)</h2>
          <p className="muted-sm">
            Visualiza tus argumentos en SVG sin conexión o sintetiza fuentes en tablas APA listas para tu documento final.
          </p>
        </div>
        <button
          type="button"
          className="action-outline sm"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? 'Ocultar estudio visual' : `Abrir estudio visual (${totalAssets})`}
        </button>
      </div>

      {expanded && (
        <div className="stack-md">
          <div className="row-between wrap-row">
            <div className="seg-group" role="tablist" aria-label="Tipo de recurso visual">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'diagrama'}
                className={mode === 'diagrama' ? 'seg-tab active' : 'seg-tab'}
                onClick={() => setMode('diagrama')}
              >
                <Network size={14} strokeWidth={1.5} aria-hidden="true" /> Diagrama
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'imagen'}
                className={mode === 'imagen' ? 'seg-tab active' : 'seg-tab'}
                onClick={() => setMode('imagen')}
              >
                <ImagePlus size={14} strokeWidth={1.5} aria-hidden="true" /> Imagen
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'tabla'}
                className={mode === 'tabla' ? 'seg-tab active' : 'seg-tab'}
                onClick={() => setMode('tabla')}
              >
                <Table2 size={14} strokeWidth={1.5} aria-hidden="true" /> Tabla APA 7
              </button>
            </div>

            {mode === 'diagrama' ? (
              <div className="row-actions-compact">
                <div className="chip-row" role="group" aria-label="Orientación del diagrama">
                  <button
                    type="button"
                    aria-pressed={variant === 'mapa'}
                    className={variant === 'mapa' ? 'chip-option active' : 'chip-option'}
                    onClick={() => setVariant('mapa')}
                  >
                    Mapa jerárquico
                  </button>
                  <button
                    type="button"
                    aria-pressed={variant === 'flujo'}
                    className={variant === 'flujo' ? 'chip-option active' : 'chip-option'}
                    onClick={() => setVariant('flujo')}
                  >
                    Flujo horizontal
                  </button>
                </div>
                <button
                  type="button"
                  className="action-outline sm"
                  aria-expanded={showCode}
                  onClick={() => setShowCode((v) => !v)}
                >
                  <Code2 size={14} strokeWidth={1.5} aria-hidden="true" /> Código Mermaid
                </button>
              </div>
            ) : mode === 'imagen' ? (
              <div>
                <button
                  type="button"
                  className="action-outline sm"
                  disabled={compressingImg}
                  onClick={() => imageInputRef.current?.click()}
                >
                  <ImagePlus size={14} strokeWidth={1.5} aria-hidden="true" />{' '}
                  {compressingImg ? 'Comprimiendo…' : 'Elegir imagen'}
                </button>
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  className="sr-hidden"
                  aria-label="Seleccionar imagen para figura APA 7"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleSelectImageFile(f);
                    e.target.value = '';
                  }}
                />
              </div>
            ) : (
              <button
                type="button"
                className="action-outline sm"
                onClick={() => {
                  const fresh = generateComparisonTableFromProject(project);
                  setTableHeaders(fresh.headers);
                  setTableRows(fresh.rows);
                }}
              >
                <RefreshCw size={14} strokeWidth={1.5} aria-hidden="true" /> Sincronizar con fuentes
              </button>
            )}
          </div>

          {mode === 'diagrama' ? (
            <div className="stack-md">
              {showCode && (
                <label className="clean-field">
                  <span className="field-label">Definición Mermaid (editable)</span>
                  <textarea
                    className="app-textarea mono-code"
                    rows={5}
                    value={activeCode}
                    onChange={(e) => setCustomCode(e.target.value)}
                  />
                </label>
              )}

              <div className="diagram-preview-frame" aria-live="polite">
                {rendering ? (
                  <p className="muted-sm">Generando esquema vectorial…</p>
                ) : renderError ? (
                  <p className="muted-sm">{renderError}</p>
                ) : svgMarkup ? (
                  <div
                    className="diagram-svg-host"
                    dangerouslySetInnerHTML={{ __html: svgMarkup }}
                  />
                ) : null}
              </div>

              <div className="two-col-spacious">
                <label className="clean-field">
                  <span className="field-label">Título en cursiva (Figura {nextFigureNumber})</span>
                  <input
                    className="app-input"
                    type="text"
                    value={figTitle}
                    onChange={(e) => setFigTitle(e.target.value)}
                  />
                </label>
                <label className="clean-field">
                  <span className="field-label">Nota al pie (APA 7)</span>
                  <input
                    className="app-input"
                    type="text"
                    value={figNote}
                    onChange={(e) => setFigNote(e.target.value)}
                  />
                </label>
              </div>

              <div className="two-col-spacious">
                <label className="clean-field">
                  <span className="field-label">Distribución en la hoja</span>
                  <select
                    className="app-input"
                    value={figLayout}
                    onChange={(e) => {
                      const next = e.target.value as FigureLayoutMode;
                      setFigLayout(next);
                      if ((next === 'float-left' || next === 'float-right') && figWidthPercent === 100) {
                        setFigWidthPercent(50);
                      }
                    }}
                  >
                    {FIGURE_LAYOUT_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="clean-field">
                  <span className="field-label">Tamaño sobre el ancho útil</span>
                  <select
                    className="app-input"
                    value={figWidthPercent}
                    onChange={(e) => {
                      const w = Number(e.target.value) as FigureWidthPercent;
                      setFigWidthPercent(w);
                      if (w === 100 && (figLayout === 'float-left' || figLayout === 'float-right')) {
                        setFigLayout('center');
                      }
                    }}
                  >
                    {FIGURE_WIDTH_OPTIONS.map((w) => (
                      <option key={w} value={w}>
                        {w}% del ancho
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="row-end">
                <button
                  type="button"
                  className="btn-primary sm"
                  disabled={!svgMarkup || rendering}
                  onClick={handleInsertFigure}
                >
                  <Plus size={14} strokeWidth={1.5} aria-hidden="true" /> Insertar como Figura APA
                </button>
              </div>
            </div>
          ) : mode === 'imagen' ? (
            <div className="stack-md">
              <div className="diagram-preview-frame" aria-live="polite">
                {compressingImg ? (
                  <p className="muted-sm">Optimizando imagen sin pérdida visual…</p>
                ) : imgError ? (
                  <p className="muted-sm">{imgError}</p>
                ) : uploadedImage ? (
                  <div className="stack-xs" style={{ alignItems: 'center' }}>
                    <img
                      src={uploadedImage.dataUrl}
                      alt={imgTitle || 'Vista previa de figura comprimida'}
                      style={{ maxHeight: 240, width: 'auto' }}
                    />
                    <span className="muted-xs mono-num">
                      {uploadedImage.width}×{uploadedImage.height}px ·{' '}
                      {Math.max(1, Math.round(uploadedImage.originalBytes / 1024))} KB →{' '}
                      <strong>{Math.max(1, Math.round(uploadedImage.bytes / 1024))} KB</strong> (
                      {uploadedImage.mimeType.replace('image/', '').toUpperCase()})
                    </span>
                  </div>
                ) : (
                  <p className="muted-sm">
                    Sube una fotografía, gráfica o esquema: Essais lo comprime automáticamente a WebP ligero para tu archivo .essai.
                  </p>
                )}
              </div>

              <div className="two-col-spacious">
                <label className="clean-field">
                  <span className="field-label">Título en cursiva (Figura {nextFigureNumber})</span>
                  <input
                    className="app-input"
                    type="text"
                    value={imgTitle}
                    onChange={(e) => setImgTitle(e.target.value)}
                  />
                </label>
                <label className="clean-field">
                  <span className="field-label">Nota al pie (APA 7)</span>
                  <input
                    className="app-input"
                    type="text"
                    value={imgNote}
                    onChange={(e) => setImgNote(e.target.value)}
                  />
                </label>
              </div>

              <div className="two-col-spacious">
                <label className="clean-field">
                  <span className="field-label">Distribución en la hoja</span>
                  <select
                    className="app-input"
                    value={figLayout}
                    onChange={(e) => {
                      const next = e.target.value as FigureLayoutMode;
                      setFigLayout(next);
                      if ((next === 'float-left' || next === 'float-right') && figWidthPercent === 100) {
                        setFigWidthPercent(50);
                      }
                    }}
                  >
                    {FIGURE_LAYOUT_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="clean-field">
                  <span className="field-label">Tamaño sobre el ancho útil</span>
                  <select
                    className="app-input"
                    value={figWidthPercent}
                    onChange={(e) => {
                      const w = Number(e.target.value) as FigureWidthPercent;
                      setFigWidthPercent(w);
                      if (w === 100 && (figLayout === 'float-left' || figLayout === 'float-right')) {
                        setFigLayout('center');
                      }
                    }}
                  >
                    {FIGURE_WIDTH_OPTIONS.map((w) => (
                      <option key={w} value={w}>
                        {w}% del ancho
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="row-end">
                <button
                  type="button"
                  className="btn-primary sm"
                  disabled={!uploadedImage || compressingImg}
                  onClick={handleInsertImageFigure}
                >
                  <Plus size={14} strokeWidth={1.5} aria-hidden="true" /> Insertar imagen como Figura APA
                </button>
              </div>
            </div>
          ) : (
            <div className="stack-md">
              <div className="two-col-spacious">
                <label className="clean-field">
                  <span className="field-label">Título en cursiva (Tabla {nextTableNumber})</span>
                  <input
                    className="app-input"
                    type="text"
                    value={tableTitle}
                    onChange={(e) => setTableTitle(e.target.value)}
                  />
                </label>
                <label className="clean-field">
                  <span className="field-label">Nota al pie (APA 7)</span>
                  <input
                    className="app-input"
                    type="text"
                    value={tableNote}
                    onChange={(e) => setTableNote(e.target.value)}
                  />
                </label>
              </div>

              <div className="apa-table-editor">
                <div className="apa-table-preview-head">
                  <strong>Tabla {nextTableNumber}</strong>
                  <em>{tableTitle || 'Síntesis comparativa'}</em>
                </div>
                <div className="table-scroll-x">
                  <table className="apa-table">
                    <thead>
                      <tr>
                        {tableHeaders.map((header, colIdx) => (
                          <th key={colIdx}>
                            <input
                              className="apa-cell-input header"
                              type="text"
                              aria-label={`Encabezado columna ${colIdx + 1}`}
                              value={header}
                              onChange={(e) => {
                                const next = [...tableHeaders];
                                next[colIdx] = e.target.value;
                                setTableHeaders(next);
                              }}
                            />
                          </th>
                        ))}
                        <th className="apa-action-col" aria-label="Acciones" />
                      </tr>
                    </thead>
                    <tbody>
                      {tableRows.map((row, rowIdx) => (
                        <tr key={rowIdx}>
                          {tableHeaders.map((_, colIdx) => (
                            <td key={colIdx}>
                              <input
                                className="apa-cell-input"
                                type="text"
                                aria-label={`Fila ${rowIdx + 1}, columna ${colIdx + 1}`}
                                value={row[colIdx] ?? ''}
                                onChange={(e) => {
                                  const next = tableRows.map((r) => [...r]);
                                  next[rowIdx][colIdx] = e.target.value;
                                  setTableRows(next);
                                }}
                              />
                            </td>
                          ))}
                          <td className="apa-action-col">
                            <button
                              type="button"
                              className="icon-action sm danger"
                              onClick={() =>
                                setTableRows((rows) => rows.filter((_, i) => i !== rowIdx))
                              }
                              aria-label={`Quitar fila ${rowIdx + 1}`}
                            >
                              <Trash2 size={13} strokeWidth={1.5} aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {tableNote && (
                  <p className="apa-table-note">
                    <em>Nota.</em> {tableNote}
                  </p>
                )}
              </div>

              <div className="row-between wrap-row">
                <button
                  type="button"
                  className="action-outline sm"
                  onClick={() =>
                    setTableRows((rows) => [...rows, tableHeaders.map(() => '')])
                  }
                >
                  <Plus size={14} strokeWidth={1.5} aria-hidden="true" /> Agregar fila
                </button>
                <button
                  type="button"
                  className="btn-primary sm"
                  onClick={handleInsertTable}
                >
                  <Plus size={14} strokeWidth={1.5} aria-hidden="true" /> Insertar como Tabla APA
                </button>
              </div>
            </div>
          )}

          {totalAssets > 0 && (
            <div className="stack-xs">
              <span className="meta-label">Recursos insertados en este ensayo ({totalAssets})</span>
              <div className="asset-pill-list">
                {(project.figures ?? []).map((fig) => (
                  <div key={fig.id} className="asset-chip">
                    <span>
                      <strong>Figura {fig.number}.</strong> {fig.title}
                    </span>
                    <button
                      type="button"
                      className="icon-action sm danger"
                      onClick={() => handleDeleteFigure(fig.id)}
                      aria-label={`Eliminar Figura ${fig.number}`}
                    >
                      <Trash2 size={13} strokeWidth={1.5} aria-hidden="true" />
                    </button>
                  </div>
                ))}
                {(project.tables ?? []).map((tbl) => (
                  <div key={tbl.id} className="asset-chip">
                    <span>
                      <strong>Tabla {tbl.number}.</strong> {tbl.title}
                    </span>
                    <button
                      type="button"
                      className="icon-action sm danger"
                      onClick={() => handleDeleteTable(tbl.id)}
                      aria-label={`Eliminar Tabla ${tbl.number}`}
                    >
                      <Trash2 size={13} strokeWidth={1.5} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
