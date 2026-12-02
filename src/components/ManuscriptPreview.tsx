import React, { useState } from 'react';
import { FileDown, FileText, Printer, UserPen } from 'lucide-react';
import { formatApaReference, getSortedBibliography, isBlockQuote } from '../core/apa.ts';
import { exportProjectToDocxApa7, exportProjectToMarkdown } from '../core/exportApa.ts';
import type { EssayProject } from '../core/types.ts';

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
  const bibliography = project.meta.useApaBibliography ? getSortedBibliography(project) : [];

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
          <span className="muted-xs">Portada, texto con sangría y referencias ordenadas</span>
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
            className="btn-primary has-island"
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
            <span>{exportingDocx ? 'Generando Word…' : 'Descargar Word (.docx)'}</span>
            <span className="cta-trail" aria-hidden="true">
              <FileDown size={15} strokeWidth={1.6} />
            </span>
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

      <div className="apa-sheets-stack">
        <div className="apa-bezel">
          <section className="apa-paper-sheet" aria-label="Hoja 1: Portada APA 7">
            <div className="apa-page-num mono-num">1</div>
            <div className="apa-cover-block">
              <p className="apa-cover-title">{fullTitle}</p>
              <div className="apa-cover-meta">
                <p>{project.meta.author || 'Tu Nombre'}</p>
                <p>{project.meta.institution || 'Tu Escuela'}</p>
                <p>{project.meta.course || 'Lengua y Comunicación III'}</p>
                <p>{project.meta.instructor || 'Profesor/a'}</p>
                <p>{project.meta.date}</p>
              </div>
            </div>
          </section>
        </div>

        <div className="apa-bezel">
          <section className="apa-paper-sheet" aria-label="Hoja 2: Cuerpo del ensayo">
            <div className="apa-page-num mono-num">2</div>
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
          </section>
        </div>

        {project.meta.useApaBibliography && (
          <div className="apa-bezel">
            <section className="apa-paper-sheet" aria-label="Hoja 3: Referencias APA 7">
              <div className="apa-page-num mono-num">3</div>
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
          </div>
        )}
      </div>
    </div>
  );
};
