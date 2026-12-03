import React, { useEffect, useState } from 'react';
import { BookOpen, Check, Copy, Flag, Search, X } from 'lucide-react';
import { DOCUMENT_TYPE_LIST, DOCUMENT_TYPE_META } from '../core/sampleProject.ts';
import type { DocumentKind } from '../core/types.ts';
import {
  defaultCommunityRepository,
  formatPublicDocumentApa7,
  type PublicDocumentRecord,
} from '../services/repositories/communityRepository.ts';
import { ModalDialog } from './ui/ModalDialog.tsx';
import { EmptyState, SkeletonList } from './ui/StateViews.tsx';

interface PublicLibraryViewProps {
  onNotify: (msg: string, opts?: { tone?: 'info' | 'error' }) => void;
}

const REPORT_REASONS = [
  'Plagio o autoría dudosa',
  'Contenido inapropiado o ajeno al ámbito académico',
  'Referencias falsas o información engañosa',
  'Otro motivo de moderación',
];

export const PublicLibraryView: React.FC<PublicLibraryViewProps> = ({ onNotify }) => {
  const [query, setQuery] = useState('');
  const [docFilter, setDocFilter] = useState<DocumentKind | 'all'>('all');
  const [documents, setDocuments] = useState<PublicDocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeDoc, setActiveDoc] = useState<PublicDocumentRecord | null>(null);
  const [copiedApa, setCopiedApa] = useState(false);

  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    defaultCommunityRepository
      .listPublicDocuments({ documentType: docFilter, query })
      .then((list) => {
        if (mounted) setDocuments(list);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [docFilter, query]);

  const handleCopyApa = async (doc: PublicDocumentRecord) => {
    const citation = formatPublicDocumentApa7(doc);
    try {
      await navigator.clipboard.writeText(citation);
      setCopiedApa(true);
      onNotify('Cita APA 7 copiada al portapapeles.');
      window.setTimeout(() => setCopiedApa(false), 2200);
    } catch {
      onNotify(citation);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDoc) return;
    setSubmittingReport(true);
    try {
      await defaultCommunityRepository.reportDocument(activeDoc.id, reportReason, reportDetails);
      setShowReportModal(false);
      setReportDetails('');
      onNotify('Reporte registrado para revisión de moderación.');
    } finally {
      setSubmittingReport(false);
    }
  };

  return (
    <div className="stack-lg">
      <div className="section-intro">
        <h1 className="display-sub">Explorar / Biblioteca Pública</h1>
        <p className="muted-sm">
          Consulta trabajos académicos compartidos en modo de solo lectura para inspirarte, estudiar estructuras argumentales y citarlos correctamente en APA 7.
        </p>

        <div className="stack-sm">
          <div className="search-bar">
            <Search size={16} strokeWidth={1.5} className="search-ico" aria-hidden="true" />
            <input
              className="search-field"
              type="search"
              aria-label="Buscar en la biblioteca pública"
              placeholder="Buscar por título, tema, autor o etiqueta…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="chip-row" role="tablist" aria-label="Filtrar por tipo de documento">
            <button
              type="button"
              role="tab"
              aria-selected={docFilter === 'all'}
              className={`chip-option ${docFilter === 'all' ? 'active' : ''}`}
              onClick={() => setDocFilter('all')}
            >
              Todos
            </button>
            {DOCUMENT_TYPE_LIST.map((kind) => (
              <button
                key={kind.id}
                type="button"
                role="tab"
                aria-selected={docFilter === kind.id}
                className={`chip-option ${docFilter === kind.id ? 'active' : ''}`}
                onClick={() => setDocFilter(kind.id)}
              >
                {kind.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <SkeletonList count={3} label="Cargando documentos públicos" />
      ) : documents.length === 0 ? (
        <EmptyState
          icon={<BookOpen size={20} strokeWidth={1.5} />}
          title="No encontramos trabajos con ese filtro"
          description="Prueba con otro término de búsqueda o restablece el filtro a Todos los tipos de documento."
          actionLabel="Ver todos"
          onAction={() => {
            setDocFilter('all');
            setQuery('');
          }}
        />
      ) : (
        <div className="projects-grid">
          {documents.map((doc) => {
            const typeLabel = DOCUMENT_TYPE_META[doc.documentType]?.label ?? 'Documento';
            const pubDate = new Date(doc.publishedAt).toLocaleDateString('es-MX', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            });
            return (
              <article key={doc.id} className="project-item">
                <div className="row-between wrap-row">
                  <span className="role-tag tag-opinion">{typeLabel}</span>
                  <time className="muted-xs mono-num" dateTime={doc.publishedAt}>
                    {pubDate}
                  </time>
                </div>

                <h2 className="project-title">{doc.title}</h2>
                <span className="muted-xs">
                  Por {doc.authorDisplayName}
                  {doc.institution ? ` (${doc.institution})` : ''}
                </span>
                <p className="project-question">{doc.summary}</p>

                {doc.tags.length > 0 && (
                  <div className="chip-row">
                    {doc.tags.slice(0, 3).map((tag) => (
                      <span key={tag} className="role-tag tag-source">
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                <div className="row-between project-footer">
                  <span className="muted-xs mono-num">{doc.wordCount} palabras</span>
                  <button
                    type="button"
                    className="action-outline sm tone-accent"
                    onClick={() => {
                      setActiveDoc(doc);
                      setCopiedApa(false);
                    }}
                  >
                    <BookOpen size={14} strokeWidth={1.5} aria-hidden="true" /> Leer documento
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ModalDialog
        open={Boolean(activeDoc)}
        wide
        label={activeDoc?.title || 'Visor de lectura pública'}
        onClose={() => {
          setActiveDoc(null);
          setShowReportModal(false);
        }}
      >
        {activeDoc && (
          <div className="reader-shell">
            <header className="reader-header">
              <div className="stack-xs">
                <div className="row-actions-compact">
                  <span className="role-tag tag-opinion">
                    {DOCUMENT_TYPE_META[activeDoc.documentType]?.label ?? 'Documento'}
                  </span>
                  <span className="muted-xs">Solo lectura</span>
                </div>
                <h2 className="reader-title">{activeDoc.title}</h2>
                <p className="muted-xs">
                  {activeDoc.authorDisplayName}
                  {activeDoc.institution ? ` — ${activeDoc.institution}` : ''}
                </p>
              </div>
              <div className="row-actions-compact">
                <button
                  type="button"
                  className="btn-primary sm"
                  onClick={() => handleCopyApa(activeDoc)}
                >
                  {copiedApa ? (
                    <Check size={14} strokeWidth={1.8} aria-hidden="true" />
                  ) : (
                    <Copy size={14} strokeWidth={1.5} aria-hidden="true" />
                  )}{' '}
                  {copiedApa ? 'Cita copiada' : 'Copiar cita APA 7'}
                </button>
                <button
                  type="button"
                  className="action-quiet"
                  onClick={() => setShowReportModal(true)}
                  aria-label="Reportar este documento"
                  title="Reportar contenido"
                >
                  <Flag size={14} strokeWidth={1.5} aria-hidden="true" /> Reportar
                </button>
                <button
                  type="button"
                  className="icon-action"
                  onClick={() => setActiveDoc(null)}
                  aria-label="Cerrar lector público"
                >
                  <X size={18} strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>
            </header>

            <div className="modal-scroll-body">
              <article className="public-doc-reader stack-md">
                {activeDoc.subtitle && <p className="muted-sm">{activeDoc.subtitle}</p>}

                <div className="editorial-note">
                  <span>
                    <strong>Referencia sugerida (APA 7):</strong> {formatPublicDocumentApa7(activeDoc)}
                  </span>
                </div>

                {activeDoc.sections.map((sec, idx) => (
                  <section key={idx} className="stack-xs">
                    <h3 className="reader-section-heading">{sec.heading}</h3>
                    <p className="reader-paragraph">{sec.content}</p>
                  </section>
                ))}

                {activeDoc.references.length > 0 && (
                  <section className="stack-xs">
                    <h3 className="reader-section-heading">Referencias</h3>
                    <ul className="guide-list">
                      {activeDoc.references.map((ref) => (
                        <li key={ref}>{ref}</li>
                      ))}
                    </ul>
                  </section>
                )}
              </article>
            </div>
          </div>
        )}
      </ModalDialog>

      <ModalDialog
        open={showReportModal}
        label="Reportar documento público"
        onClose={() => setShowReportModal(false)}
      >
        <form className="dialog-surface stack-md" onSubmit={handleSubmitReport}>
          <div className="row-between">
            <h2 className="section-heading">Reportar publicación</h2>
            <button
              type="button"
              className="icon-action"
              onClick={() => setShowReportModal(false)}
              aria-label="Cerrar reporte"
            >
              <X size={18} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>
          <p className="muted-sm">
            Selecciona el motivo del reporte. El registro queda guardado para el flujo de moderación.
          </p>

          <label className="clean-field">
            <span className="field-label">Motivo</span>
            <select
              className="app-select"
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
            >
              {REPORT_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>

          <label className="clean-field">
            <span className="field-label">Detalles adicionales (opcional)</span>
            <textarea
              className="app-textarea"
              rows={3}
              placeholder="Indica brevemente el fragmento o razón…"
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
            />
          </label>

          <div className="row-end">
            <button
              type="button"
              className="action-outline"
              onClick={() => setShowReportModal(false)}
            >
              Cancelar
            </button>
            <button type="submit" className="btn-primary" disabled={submittingReport}>
              {submittingReport ? 'Enviando…' : 'Enviar reporte'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};
