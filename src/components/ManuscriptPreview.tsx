import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookPlus,
  Compass,
  Download,
  EyeOff,
  FileDown,
  FileText,
  Printer,
  UserPen,
} from 'lucide-react';
import { getDocumentProfile } from '../config/documentProfiles.ts';
import { buildEssaiRenderModel, serializeEssaiDocument } from '../core/essaiFormat.ts';
import {
  exportProjectEssai,
  exportProjectToDocxApa7,
  exportProjectToMarkdown,
  exportProjectToPdfFromEssai,
} from '../core/exportApa.ts';
import {
  groupFiguresByAnchor,
  isFloatedFigure,
  normalizeFigureLayout,
} from '../core/figureLayout.ts';
import type { EssayFigure, EssayProject, StageId, UserProfile } from '../core/types.ts';
import { downloadBibliographyFile } from '../services/apa/bibliographyExchange.ts';
import { checkOrphanCitations } from '../services/apa/orphanCitationChecker.ts';

/** Exact US Letter physical dimensions @ 96 CSS dpi (matches Word 12240x15840 twips & PDF @page letter) */
const LETTER_WIDTH_PX = 816; // 8.5in
const LETTER_HEIGHT_PX = 1056; // 11in
const LETTER_CONTENT_HEIGHT_PX = 864; // 9in printable area (11in - 2x1in margins)

interface ManuscriptPreviewProps {
  project: EssayProject;
  profile?: UserProfile;
  isReadOnly?: boolean;
  onGoToStage?: (stage: StageId, blockId?: string) => void;
  onChangeProject: (updater: (prev: EssayProject) => EssayProject) => void;
  onNotify: (msg: string, opts?: { tone?: 'info' | 'error' }) => void;
}

export const ManuscriptPreview: React.FC<ManuscriptPreviewProps> = ({
  project,
  profile,
  isReadOnly = false,
  onGoToStage,
  onChangeProject,
  onNotify,
}) => {
  const [showCoverEditor, setShowCoverEditor] = useState(false);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [scale, setScale] = useState(1);
  const [stackHeight, setStackHeight] = useState<number | null>(null);
  const [bodyPages, setBodyPages] = useState(1);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const stackRef = useRef<HTMLElement | null>(null);
  const bodyContentRef = useRef<HTMLDivElement | null>(null);

  const docProfile = getDocumentProfile(project.meta.documentType);

  // Única fuente de verdad: el archivo .essai y su modelo de maquetación compartido con PDF y .docx
  const model = useMemo(
    () => buildEssaiRenderModel(serializeEssaiDocument(project), { institutionalProfile: profile }),
    [project, profile]
  );

  const useInstitutionalCover = project.meta.useInstitutionalCover !== false;
  const orphanReport = useMemo(() => checkOrphanCitations(project), [project]);

  useEffect(() => {
    const updateLayout = () => {
      const vp = viewportRef.current;
      const stack = stackRef.current;
      const content = bodyContentRef.current;
      if (vp) {
        const avail = vp.clientWidth;
        if (avail > 0) {
          setScale(Math.min(1, avail / LETTER_WIDTH_PX));
        }
      }
      if (content) {
        const pages = Math.max(1, Math.ceil((content.scrollHeight - 2) / LETTER_CONTENT_HEIGHT_PX));
        setBodyPages(pages);
      }
      if (stack) {
        setStackHeight(stack.scrollHeight);
      }
    };

    updateLayout();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateLayout) : null;
    if (ro) {
      if (viewportRef.current) ro.observe(viewportRef.current);
      if (stackRef.current) ro.observe(stackRef.current);
      if (bodyContentRef.current) ro.observe(bodyContentRef.current);
    }
    window.addEventListener('resize', updateLayout);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateLayout);
    };
  }, [model]);

  return (
    <div className="stack-md">
      <div className="surface-sheet row-between wrap-row no-print">
        <div className="stack-xs">
          <h2 className="section-heading">
            Vista final APA 7 · {model.documentLabel}
          </h2>
          <span className="muted-xs">
            Carta {model.layout.widthIn} × {model.layout.heightIn} in · Márgenes 2.54 cm ·{' '}
            {model.layout.fontFamily} {model.layout.fontSizePt} pt · Doble espacio ({Math.round(scale * 100)}%)
          </span>
        </div>
        <div className="row-end wrap-row">
          <button
            type="button"
            className="action-outline sm"
            aria-expanded={showCoverEditor}
            onClick={() => setShowCoverEditor((v) => !v)}
          >
            <UserPen size={14} strokeWidth={1.5} aria-hidden="true" /> Portada
          </button>
          <button
            type="button"
            className="action-outline sm"
            onClick={() => {
              exportProjectEssai(project);
              onNotify('Archivo maestro .essai descargado.');
            }}
          >
            <Download size={14} strokeWidth={1.5} aria-hidden="true" /> .essai
          </button>
          <button
            type="button"
            className="action-outline sm"
            onClick={() => {
              exportProjectToMarkdown(project);
              onNotify(docProfile.stage7.exportMdSuccess);
            }}
          >
            <FileText size={14} strokeWidth={1.5} aria-hidden="true" /> .md
          </button>
          {project.sources.length > 0 && (
            <>
              <button
                type="button"
                className="action-outline sm"
                onClick={() => {
                  downloadBibliographyFile(project.sources, 'bib', project.meta.title);
                  onNotify('Referencias exportadas en formato BibTeX (.bib).');
                }}
              >
                <Download size={14} strokeWidth={1.5} aria-hidden="true" /> Exportar .bib
              </button>
              <button
                type="button"
                className="action-outline sm"
                onClick={() => {
                  downloadBibliographyFile(project.sources, 'ris', project.meta.title);
                  onNotify('Referencias exportadas en formato RIS (.ris).');
                }}
              >
                <Download size={14} strokeWidth={1.5} aria-hidden="true" /> Exportar .ris
              </button>
            </>
          )}
          <button
            type="button"
            className="action-outline sm"
            disabled={exportingPdf}
            onClick={async () => {
              setExportingPdf(true);
              try {
                await exportProjectToPdfFromEssai(project, { institutionalProfile: profile });
              } finally {
                setExportingPdf(false);
              }
            }}
          >
            <Printer size={14} strokeWidth={1.5} aria-hidden="true" />{' '}
            {exportingPdf ? 'Preparando PDF…' : 'Guardar PDF'}
          </button>
          <button
            type="button"
            className="btn-primary sm"
            disabled={exportingDocx}
            onClick={async () => {
              setExportingDocx(true);
              try {
                await exportProjectToDocxApa7(project, { institutionalProfile: profile });
                onNotify(docProfile.stage7.exportDocxSuccess);
              } catch {
                onNotify('No pudimos generar el archivo .docx en este momento.', { tone: 'error' });
              } finally {
                setExportingDocx(false);
              }
            }}
          >
            <FileDown size={15} strokeWidth={1.6} aria-hidden="true" />
            <span>{exportingDocx ? 'Generando Word…' : 'Descargar Word (.docx)'}</span>
          </button>
        </div>
      </div>

      <div className="institutional-cover-bar no-print">
        <label className="row-actions-compact institutional-cover-toggle">
          <input
            type="checkbox"
            disabled={isReadOnly}
            checked={useInstitutionalCover}
            onChange={(e) =>
              onChangeProject((p) => ({
                ...p,
                meta: { ...p.meta, useInstitutionalCover: e.target.checked },
              }))
            }
          />
          <span>
            <strong>Usar portada institucional</strong>
            {model.usesInstitutionalCover
              ? ' (escudo y datos del perfil inyectados en .docx y PDF)'
              : ' (configura tu escudo y matrícula en Perfil y ambiente)'}
          </span>
        </label>
        <button
          type="button"
          className="action-quiet"
          onClick={() => setShowCoverEditor((v) => !v)}
        >
          {showCoverEditor ? 'Ocultar sobrescritura' : 'Sobrescribir asignatura / docente'}
        </button>
      </div>

      {!orphanReport.isClean && (
        <div className="export-orphan-banner no-print" role="status">
          <div className="export-orphan-banner-copy">
            <AlertTriangle size={15} strokeWidth={1.6} aria-hidden="true" />
            <div className="stack-xs" style={{ minWidth: 0 }}>
              <strong>Aviso previo a exportar (.docx / PDF): citas huérfanas APA 7</strong>
              <span className="muted-xs">{orphanReport.summary} Puedes exportar de todos modos o corregir ahora.</span>
            </div>
          </div>
          <div className="row-actions-compact">
            {orphanReport.missingInBibliography[0] && onGoToStage && (
              <button
                type="button"
                className="action-outline sm"
                onClick={() => onGoToStage(6, orphanReport.missingInBibliography[0].blockId)}
              >
                <Compass size={13} strokeWidth={1.6} aria-hidden="true" /> Ir a la cita
              </button>
            )}
            {orphanReport.missingInBibliography.length > 0 && (
              <button
                type="button"
                className="action-outline sm tone-accent"
                onClick={() => {
                  document.getElementById('orphan-citation-panel')?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'center',
                  });
                }}
              >
                <BookPlus size={13} strokeWidth={1.6} aria-hidden="true" /> Agregar referencia
              </button>
            )}
            {orphanReport.uncitedReferences[0] && !isReadOnly && (
              <button
                type="button"
                className="action-outline sm"
                onClick={() => {
                  const firstUncited = orphanReport.uncitedReferences[0];
                  onChangeProject((prev) => ({
                    ...prev,
                    excludedBibliographySourceIds: Array.from(
                      new Set([
                        ...(prev.excludedBibliographySourceIds ?? []),
                        firstUncited.sourceId,
                      ])
                    ),
                  }));
                  onNotify(`«${firstUncited.shortBadge}» excluida de la bibliografía APA 7.`);
                }}
              >
                <EyeOff size={13} strokeWidth={1.6} aria-hidden="true" /> Excluir de la bibliografía
              </button>
            )}
          </div>
        </div>
      )}

      {showCoverEditor && (
        <div className="surface-well cover-grid-4 no-print">
          <label className="clean-field">
            <span className="field-label">Tu nombre</span>
            <input
              className="app-input"
              type="text"
              value={project.meta.author}
              onChange={(e) =>
                onChangeProject((p) => ({ ...p, meta: { ...p.meta, author: e.target.value } }))
              }
            />
          </label>
          <label className="clean-field">
            <span className="field-label">Escuela</span>
            <input
              className="app-input"
              type="text"
              value={project.meta.institution}
              onChange={(e) =>
                onChangeProject((p) => ({
                  ...p,
                  meta: { ...p.meta, institution: e.target.value },
                }))
              }
            />
          </label>
          <label className="clean-field">
            <span className="field-label">Materia</span>
            <input
              className="app-input"
              type="text"
              value={project.meta.course}
              onChange={(e) =>
                onChangeProject((p) => ({ ...p, meta: { ...p.meta, course: e.target.value } }))
              }
            />
          </label>
          <label className="clean-field">
            <span className="field-label">Profesor/a</span>
            <input
              className="app-input"
              type="text"
              value={project.meta.instructor}
              onChange={(e) =>
                onChangeProject((p) => ({
                  ...p,
                  meta: { ...p.meta, instructor: e.target.value },
                }))
              }
            />
          </label>
        </div>
      )}

      <div ref={viewportRef} className="apa-preview-viewport">
        <div
          className="apa-scale-stage"
          style={stackHeight !== null ? { height: `${Math.ceil(stackHeight * scale)}px` } : undefined}
        >
          <figure
            ref={stackRef}
            className="apa-sheets-stack"
            aria-label="Vista previa a escala real Carta APA 7"
            style={scale < 1 ? { transform: `scale(${scale})` } : undefined}
          >
            <section className="apa-paper-sheet is-cover" aria-label="Hoja 1: Portada APA 7">
              <div className="apa-page-num">1</div>
              <div
                className={`apa-cover-sheet-layout ${model.usesInstitutionalCover ? 'is-institutional' : ''}`}
              >
                {model.usesInstitutionalCover ? (
                  <>
                    <div className="apa-cover-zone-top">
                      {model.coverLogoDataUrl && (
                        <img
                          src={model.coverLogoDataUrl}
                          alt="Escudo institucional"
                          className="apa-cover-logo"
                        />
                      )}
                      {model.coverHeaderLines[0] && (
                        <p className="apa-cover-institution">{model.coverHeaderLines[0]}</p>
                      )}
                      {model.coverHeaderLines.slice(1).map((line, i) => (
                        <p key={i} className="apa-cover-faculty">
                          {line}
                        </p>
                      ))}
                    </div>
                    <div className="apa-cover-zone-center">
                      {model.coverDocumentLabel && (
                        <p className="apa-cover-doctype">{model.coverDocumentLabel}</p>
                      )}
                      <p className="apa-cover-title">{model.fullTitle}</p>
                    </div>
                    <div className="apa-cover-zone-meta">
                      {model.coverMetaEntries.map((entry, i) => (
                        <p key={i} className="apa-cover-meta-row">
                          <strong>{entry.label}:</strong> {entry.value}
                        </p>
                      ))}
                    </div>
                    {model.coverDateLine && (
                      <div className="apa-cover-zone-date">
                        <p className="apa-cover-date">{model.coverDateLine}</p>
                      </div>
                    )}
                  </>
                ) : (
                  <div className={`apa-cover-block ${model.coverLogoDataUrl ? 'has-logo' : ''}`}>
                    {model.coverLogoDataUrl && (
                      <img
                        src={model.coverLogoDataUrl}
                        alt="Escudo institucional"
                        className="apa-cover-logo"
                      />
                    )}
                    <p className="apa-cover-title">{model.fullTitle}</p>
                    <div className="apa-cover-meta">
                      {model.coverLines.map((line, idx) => (
                        <p key={idx}>{line}</p>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>

            {model.abstractText && (
              <section className="apa-paper-sheet" aria-label="Hoja 2: Resumen APA 7">
                <div className="apa-page-num">2</div>
                <p className="apa-body-centered-title">{model.abstractHeading ?? 'Resumen'}</p>
                <p className="apa-paper-blockquote" style={{ marginLeft: 0 }}>
                  {model.abstractText}
                </p>
              </section>
            )}

            <section
              className="apa-paper-sheet is-body"
              aria-label={`Hoja ${model.abstractText ? 3 : 2}: Cuerpo del documento`}
              style={
                bodyPages > 1
                  ? { minHeight: `${bodyPages * LETTER_HEIGHT_PX}px` }
                  : undefined
              }
            >
              <div className="apa-page-num">{model.abstractText ? 3 : 2}</div>
              {Array.from({ length: Math.max(0, bodyPages - 1) }, (_, idx) => (
                <div
                  key={idx}
                  className="apa-page-guide"
                  aria-hidden="true"
                  style={{ top: `${(idx + 1) * LETTER_HEIGHT_PX}px` }}
                >
                  {idx + (model.abstractText ? 4 : 3)}
                </div>
              ))}
              <div ref={bodyContentRef}>
                <p className="apa-body-centered-title">{model.fullTitle}</p>
                {(() => {
                  const validBlockIds = new Set(model.blockOrder);
                  const figuresByAnchor = groupFiguresByAnchor(model.figures, validBlockIds);

                  const renderPreviewFigure = (fig: EssayFigure) => {
                    const norm = normalizeFigureLayout(fig);
                    return (
                      <figure
                        key={fig.id}
                        className={`apa-paper-figure is-layout-${norm.layout} ${
                          norm.framed ? 'is-framed' : ''
                        }`}
                        style={{ '--fig-w': `${norm.widthPercent}%` } as React.CSSProperties}
                      >
                        <p className="apa-paper-figure-num">Figura {fig.number}</p>
                        <p className="apa-paper-figure-title">{fig.title}</p>
                        {fig.pngDataUrl ? (
                          <img
                            src={fig.pngDataUrl}
                            alt={`Figura ${fig.number}: ${fig.title}`}
                            className="apa-paper-figure-media"
                          />
                        ) : fig.svgMarkup ? (
                          <div
                            className="apa-paper-figure-media"
                            dangerouslySetInnerHTML={{ __html: fig.svgMarkup }}
                          />
                        ) : null}
                        {fig.note && (
                          <figcaption className="apa-paper-figure-note">
                            <em>Nota.</em> {fig.note}
                          </figcaption>
                        )}
                      </figure>
                    );
                  };

                  return (
                    <>
                      {model.blockOrder.map((blockId) => {
                        const blockParas = model.paragraphs.filter((p) => p.blockId === blockId);
                        const anchored = figuresByAnchor.get(blockId) ?? [];
                        const floated = anchored.filter((f) => isFloatedFigure(f));
                        const stacked = anchored.filter((f) => !isFloatedFigure(f));

                        if (blockId === 'manual') {
                          const firstBodyIdx = blockParas.findIndex((p) => !p.isHeading);
                          return (
                            <React.Fragment key={blockId}>
                              {firstBodyIdx === -1 && floated.map(renderPreviewFigure)}
                              {blockParas.map((para, idx) => (
                                <React.Fragment key={para.key}>
                                  {idx === firstBodyIdx && floated.map(renderPreviewFigure)}
                                  {para.isHeading ? (
                                    <p
                                      className="apa-body-centered-title"
                                      style={{
                                        marginTop: '12pt',
                                        textAlign: para.headingLevel === 2 ? 'left' : undefined,
                                      }}
                                    >
                                      {para.text}
                                    </p>
                                  ) : para.isBlockQuote ? (
                                    <blockquote className="apa-paper-blockquote">
                                      {para.text}
                                    </blockquote>
                                  ) : (
                                    <p className="apa-paper-paragraph">
                                      {para.text}
                                    </p>
                                  )}
                                </React.Fragment>
                              ))}
                              {floated.length > 0 && <div className="apa-float-clear" />}
                              {stacked.map(renderPreviewFigure)}
                            </React.Fragment>
                          );
                        }

                        const headings = blockParas.filter((p) => p.isHeading);
                        const bodyParas = blockParas.filter((p) => !p.isHeading);

                        return (
                          <React.Fragment key={blockId}>
                            {headings.map((para) => (
                              <p
                                key={para.key}
                                className="apa-body-centered-title"
                                style={{ marginTop: '12pt' }}
                              >
                                {para.text}
                              </p>
                            ))}
                            {floated.map(renderPreviewFigure)}
                            {bodyParas.map((para) =>
                              para.isBlockQuote ? (
                                <blockquote key={para.key} className="apa-paper-blockquote">
                                  {para.text}
                                </blockquote>
                              ) : (
                                <p key={para.key} className="apa-paper-paragraph">
                                  {para.text}
                                </p>
                              )
                            )}
                            {floated.length > 0 && <div className="apa-float-clear" />}
                            {stacked.map(renderPreviewFigure)}
                          </React.Fragment>
                        );
                      })}
                      {(figuresByAnchor.get('end') ?? []).map(renderPreviewFigure)}
                      <div className="apa-float-clear" />
                    </>
                  );
                })()}

                {model.tables.map((tbl) => (
                  <div key={tbl.id} className="apa-paper-table-block">
                    <p className="apa-paper-figure-num">Tabla {tbl.number}</p>
                    <p className="apa-paper-figure-title">{tbl.title}</p>
                    <table className="apa-paper-table">
                      <thead>
                        <tr>
                          {tbl.headers.map((h, idx) => (
                            <th key={idx}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {tbl.rows.map((row, rIdx) => (
                          <tr key={rIdx}>
                            {tbl.headers.map((_, cIdx) => (
                              <td key={cIdx}>{row[cIdx] ?? ''}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {tbl.note && (
                      <p className="apa-paper-figure-note">
                        <em>Nota.</em> {tbl.note}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {model.useApaBibliography && (
              <section
                className="apa-paper-sheet is-refs"
                aria-label={`Hoja ${(model.abstractText ? 3 : 2) + bodyPages}: Referencias APA 7`}
              >
                <div className="apa-page-num">{(model.abstractText ? 3 : 2) + bodyPages}</div>
                <p className="apa-body-centered-title">Referencias</p>
                {model.references.length === 0 ? (
                  <p className="apa-empty-refs">
                    Cuando menciones lecturas en la Etapa VI (Composición), Essais armará aquí tus referencias APA 7 en orden alfabético automáticamente.
                  </p>
                ) : (
                  <div>
                    {model.references.map((r) => (
                      <p key={r.id} className="apa-hanging-ref">
                        {r.authorsAndYear}{' '}
                        {r.italicTitle ? <em>{r.title}</em> : r.title}{' '}
                        {r.venueItalic && <em>{r.venueItalic}</em>}
                        {r.venueRest}{' '}
                        {r.url && (
                          <a href={r.url} target="_blank" rel="noreferrer">
                            {r.url}
                          </a>
                        )}
                      </p>
                    ))}
                  </div>
                )}
              </section>
            )}
          </figure>
        </div>
      </div>
    </div>
  );
};
