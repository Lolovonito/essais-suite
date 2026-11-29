import React, { useState } from 'react';
import { FileDown, FileText, Printer, UserPen } from 'lucide-react';
import { formatApaReference, getSortedBibliography, isBlockQuote } from '../core/apa.ts';
import { exportProjectToDocxApa7, exportProjectToMarkdown } from '../core/exportApa.ts';
import type { EssayProject } from '../core/types.ts';

interface ManuscriptPreviewProps {
  project: EssayProject;
  onChangeProject: (updater: (prev: EssayProject) => EssayProject) => void;
}

export const ManuscriptPreview: React.FC<ManuscriptPreviewProps> = ({
  project,
  onChangeProject,
}) => {
  const [showCoverEditor, setShowCoverEditor] = useState(false);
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
      <div className="glass-card card-pad row-between wrap-row no-print">
        <div>
          <span className="kicker-chip">📄 Formato escolar automático APA 7</span>
          <h3 className="card-h3">Vista final lista para entregar</h3>
        </div>
        <div className="row-end wrap-row">
          <button
            type="button"
            className="btn-glass-pill"
            onClick={() => setShowCoverEditor((v) => !v)}
          >
            <UserPen size={14} /> Datos de mi portada
          </button>
          <button
            type="button"
            className="btn-glass-pill"
            onClick={() => exportProjectToMarkdown(project)}
          >
            <FileText size={14} /> Markdown (.md)
          </button>
          <button type="button" className="btn-glass-pill" onClick={() => window.print()}>
            <Printer size={14} /> Guardar PDF
          </button>
          <button
            type="button"
            className="btn-liquid-primary"
            onClick={() => exportProjectToDocxApa7(project)}
          >
            <FileDown size={15} /> Descargar Word (.docx)
          </button>
        </div>
      </div>

      {showCoverEditor && (
        <div className="glass-card card-pad cover-grid-4 no-print">
          <label className="clean-field">
            <span>Tu nombre</span>
            <input
              type="text"
              value={project.meta.author}
              onChange={(e) =>
                onChangeProject((p) => ({ ...p, meta: { ...p.meta, author: e.target.value } }))
              }
            />
          </label>
          <label className="clean-field">
            <span>Escuela</span>
            <input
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
            <span>Materia</span>
            <input
              type="text"
              value={project.meta.course}
              onChange={(e) =>
                onChangeProject((p) => ({ ...p, meta: { ...p.meta, course: e.target.value } }))
              }
            />
          </label>
          <label className="clean-field">
            <span>Profesor/a</span>
            <input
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
        <section className="apa-paper-sheet">
          <div className="apa-page-num">1</div>
          <div className="apa-cover-block">
            <h1 className="apa-cover-title">{fullTitle}</h1>
            <div className="apa-cover-meta">
              <p>{project.meta.author || 'Tu Nombre'}</p>
              <p>{project.meta.institution || 'Tu Escuela'}</p>
              <p>{project.meta.course || 'Lengua y Comunicación III'}</p>
              <p>{project.meta.instructor || 'Profesor/a'}</p>
              <p>{project.meta.date}</p>
            </div>
          </div>
        </section>

        <section className="apa-paper-sheet">
          <div className="apa-page-num">2</div>
          <h2 className="apa-body-centered-title">{fullTitle}</h2>
          {renderProseParagraphs(project.intro.content, 'intro')}
          {project.facets.map((f) => renderProseParagraphs(f.content, f.id))}
          {renderProseParagraphs(project.conclusion.content, 'conc')}
        </section>

        {project.meta.useApaBibliography && (
          <section className="apa-paper-sheet">
            <div className="apa-page-num">3</div>
            <h2 className="apa-body-centered-title">Referencias</h2>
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
      </div>
    </div>
  );
};
