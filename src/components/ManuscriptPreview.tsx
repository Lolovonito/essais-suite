import React, { useEffect, useRef, useState } from 'react';
import { FileDown, FileText, Printer, UserPen } from 'lucide-react';
import { formatApaReference, getSortedBibliography, isBlockQuote } from '../core/apa.ts';
import { exportProjectToDocxApa7, exportProjectToMarkdown } from '../core/exportApa.ts';
import type { EssayProject } from '../core/types.ts';

/** Exact US Letter physical dimensions @ 96 CSS dpi (matches Word 12240x15840 twips & PDF @page letter) */
const LETTER_WIDTH_PX = 816; // 8.5in
const LETTER_HEIGHT_PX = 1056; // 11in
const LETTER_CONTENT_HEIGHT_PX = 864; // 9in printable area (11in - 2x1in margins)

interface ManuscriptPreviewProps {
  project: EssayProject;
  onChangeProject: (updater: (prev: EssayProject) => EssayProject) => void;
  onNotify: (msg: string, opts?: { tone?: 'info' | 'error' }) => void;
}

export const ManuscriptPreview: React.FC<ManuscriptPreviewProps> = ({
  project,
  onChangeProject,
  onNotify,
}) => {
  const [showCoverEditor, setShowCoverEditor] = useState(false);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [scale, setScale] = useState(1);
  const [stackHeight, setStackHeight] = useState<number | null>(null);
  const [bodyPages, setBodyPages] = useState(1);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const stackRef = useRef<HTMLElement | null>(null);
  const bodyContentRef = useRef<HTMLDivElement | null>(null);

  const bibliography = project.meta.useApaBibliography ? getSortedBibliography(project) : [];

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
  }, [project]);

  const baseTitle = project.meta.title.trim() || 'Mi ensayo';
  const sub = project.meta.subtitle.trim();
  const fullTitle = sub
    ? /[?!.]$/.test(baseTitle)
      ? `${baseTitle} ${sub}`
      : `${baseTitle}: ${sub}`
    : baseTitle;

  const renderProseParagraphs = (raw: string, keyPrefix: string) =>
    raw
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((para, idx) => {
        const startsQuoted = para.startsWith('«') || para.startsWith('"') || para.startsWith('“');
        if (startsQuoted && isBlockQuote(para)) {
          return (
            <blockquote key={`${keyPrefix}-${idx}`} className="apa-paper-blockquote">
              {para.replace(/^[«"“]|[»"”]$/g, '')}
            </blockquote>
          );
        }
        return (
          <p key={`${keyPrefix}-${idx}`} className="apa-paper-paragraph">
            {para}
          </p>
        );
      });

  return (
    <div className="stack-md">
      <div className="surface-sheet row-between wrap-row no-print">
        <div className="stack-xs">
          <h2 className="section-heading">Vista final APA 7 lista para entregar</h2>
          <span className="muted-xs">
            Carta 8.5 × 11 in · Márgenes 2.54 cm · Times New Roman 12 pt · Doble espacio ({Math.round(scale * 100)}%)
          </span>
        </div>
        <div className="row-end wrap-row">
          <button
            type="button"
            className="action-outline sm"
            aria-expanded={showCoverEditor}
            onClick={() => setShowCoverEditor((v) => !v)}
          >
            <UserPen size={14} strokeWidth={1.5} aria-hidden="true" /> Datos de portada
          </button>
          <button
            type="button"
            className="action-outline sm"
            onClick={() => {
              exportProjectToMarkdown(project);
              onNotify('Ensayo descargado en Markdown (.md).');
            }}
          >
            <FileText size={14} strokeWidth={1.5} aria-hidden="true" /> Markdown (.md)
          </button>
          <button type="button" className="action-outline sm" onClick={() => window.print()}>
            <Printer size={14} strokeWidth={1.5} aria-hidden="true" /> Guardar PDF
          </button>
          <button
            type="button"
            className="btn-primary sm"
            disabled={exportingDocx}
            onClick={async () => {
              setExportingDocx(true);
              try {
                await exportProjectToDocxApa7(project);
                onNotify('Documento Word APA 7 (.docx) descargado.');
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
              <div className="apa-cover-block">
                <p className="apa-cover-title">{fullTitle}</p>
                <div className="apa-cover-meta">
                  <p>{project.meta.author || 'Estudiante'}</p>
                  {project.meta.institution && <p>{project.meta.institution}</p>}
                  {project.meta.course && <p>{project.meta.course}</p>}
                  {project.meta.instructor && <p>{project.meta.instructor}</p>}
                  {project.meta.date && <p>{project.meta.date}</p>}
                </div>
              </div>
            </section>

            <section
              className="apa-paper-sheet is-body"
              aria-label="Hoja 2: Cuerpo del ensayo"
              style={
                bodyPages > 1
                  ? { minHeight: `${bodyPages * LETTER_HEIGHT_PX}px` }
                  : undefined
              }
            >
              <div className="apa-page-num">2</div>
              {Array.from({ length: Math.max(0, bodyPages - 1) }, (_, idx) => (
                <div
                  key={idx}
                  className="apa-page-guide"
                  aria-hidden="true"
                  style={{ top: `${(idx + 1) * LETTER_HEIGHT_PX}px` }}
                >
                  {idx + 3}
                </div>
              ))}
              <div ref={bodyContentRef}>
                <p className="apa-body-centered-title">{fullTitle}</p>
                {renderProseParagraphs(project.intro.content, 'intro')}
                {project.facets.map((f) => renderProseParagraphs(f.content, f.id))}
                {renderProseParagraphs(project.conclusion.content, 'conc')}

                {(project.figures ?? []).map((fig) => (
                  <figure key={fig.id} className="apa-paper-figure">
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
                ))}

                {(project.tables ?? []).map((tbl) => (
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

            {project.meta.useApaBibliography && (
              <section
                className="apa-paper-sheet is-refs"
                aria-label={`Hoja ${2 + bodyPages}: Referencias APA 7`}
              >
                <div className="apa-page-num">{2 + bodyPages}</div>
                <p className="apa-body-centered-title">Referencias</p>
                {bibliography.length === 0 ? (
                  <p className="apa-empty-refs">
                    Cuando menciones lecturas en la Etapa VI (Composición), Essais armará aquí tus referencias APA 7 en orden alfabético automáticamente.
                  </p>
                ) : (
                  <div>
                    {bibliography.map((src) => {
                      const r = formatApaReference(src);
                      return (
                        <p key={src.id} className="apa-hanging-ref">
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
                      );
                    })}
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
