import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Feather,
  MessageSquarePlus,
  Moon,
  Send,
  ShieldOff,
  Sun,
} from 'lucide-react';
import { getDocumentTypeSpec } from '../config/documentTypes.ts';
import type { AuroraTheme } from '../core/types.ts';
import {
  defaultReviewLinksService,
  isReviewLinkExpired,
  validateReviewCommentInput,
  type ReviewLinkComment,
  type ReviewLinkSnapshot,
} from '../services/review/reviewLinksService.ts';
import { SkeletonList } from './ui/StateViews.tsx';

interface PublicReviewViewProps {
  token: string;
  theme: AuroraTheme;
  onToggleDarkMode: () => void;
  onGoHome: () => void;
}

export const PublicReviewView: React.FC<PublicReviewViewProps> = ({
  token,
  theme,
  onToggleDarkMode,
  onGoHome,
}) => {
  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<ReviewLinkSnapshot | null>(null);
  const [comments, setComments] = useState<ReviewLinkComment[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [advisorName, setAdvisorName] = useState('');
  const [openComposerSectionId, setOpenComposerSectionId] = useState<string | null>(null);
  const [draftBodies, setDraftBodies] = useState<Record<string, string>>({});
  const [submittingSectionId, setSubmittingSectionId] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    tone: 'ok' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    setSnapshot(null);

    defaultReviewLinksService
      .getReviewLink(token)
      .then(async (found) => {
        if (!active) return;
        if (!found || !found.isActive || isReviewLinkExpired(found)) {
          setSnapshot(null);
          setLoadError(
            'Este enlace de revisión no existe, venció o fue desactivado por la persona autora.'
          );
          return;
        }
        setSnapshot(found);
        const initialComments = await defaultReviewLinksService.listReviewComments(token, {
          storageMode: found.storageMode,
        });
        if (active) setComments(initialComments);
      })
      .catch(() => {
        if (active) {
          setLoadError('No fue posible cargar este manuscrito en este momento.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const commentsBySection = useMemo(() => {
    const map = new Map<string, ReviewLinkComment[]>();
    for (const c of comments) {
      const list = map.get(c.sectionId) ?? [];
      list.push(c);
      map.set(c.sectionId, list);
    }
    return map;
  }, [comments]);

  const handleSubmitComment = async (e: React.FormEvent, sectionId: string) => {
    e.preventDefault();
    if (!snapshot) return;

    const validation = validateReviewCommentInput({
      sectionId,
      authorName: advisorName,
      body: draftBodies[sectionId] ?? '',
    });

    if (!validation.ok) {
      setFeedbackBanner({
        tone: 'error',
        text: validation.error ?? 'Revisa tu comentario antes de enviarlo.',
      });
      return;
    }

    setSubmittingSectionId(sectionId);
    setFeedbackBanner(null);
    try {
      const created = await defaultReviewLinksService.addReviewComment(
        snapshot.token,
        {
          sectionId,
          authorName: advisorName,
          body: draftBodies[sectionId] ?? '',
        },
        { storageMode: snapshot.storageMode }
      );
      setComments((prev) => [...prev, created]);
      setDraftBodies((prev) => ({ ...prev, [sectionId]: '' }));
      setOpenComposerSectionId(null);
      setFeedbackBanner({
        tone: 'ok',
        text: 'Comentario enviado. Aparecerá automáticamente en el checklist de Etapa VII del autor.',
      });
    } catch (err) {
      setFeedbackBanner({
        tone: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'No pudimos registrar tu comentario en este momento.',
      });
    } finally {
      setSubmittingSectionId(null);
    }
  };

  const docSpec = snapshot ? getDocumentTypeSpec(snapshot.docType) : null;

  return (
    <div className="public-review-shell">
      <header className="public-review-topbar">
        <div className="row-actions-compact">
          <div className="brand-seal is-guest" aria-hidden="true">
            <Feather size={14} strokeWidth={1.6} />
          </div>
          <div className="brand-copy">
            <span className="brand-wordmark">Essais</span>
            <span className="brand-meta">Vista de revisión para asesor · Solo lectura</span>
          </div>
        </div>

        <div className="row-actions-compact">
          <button
            type="button"
            className="icon-action"
            onClick={onToggleDarkMode}
            aria-label={theme === 'nocturno' ? 'Cambiar a modo claro' : 'Cambiar a modo nocturno'}
          >
            {theme === 'nocturno' ? (
              <Sun size={16} strokeWidth={1.6} aria-hidden="true" />
            ) : (
              <Moon size={16} strokeWidth={1.6} aria-hidden="true" />
            )}
          </button>
          <button type="button" className="action-outline sm" onClick={onGoHome}>
            <ArrowLeft size={14} strokeWidth={1.6} aria-hidden="true" /> Ir a Essais
          </button>
        </div>
      </header>

      <main className="public-review-main">
        {loading && (
          <section className="surface-sheet stack-md" aria-busy="true">
            <h1 className="display-sub">Cargando manuscrito para revisión…</h1>
            <SkeletonList count={3} label="Preparando lectura por apartados" />
          </section>
        )}

        {!loading && loadError && (
          <section className="surface-sheet stack-md public-review-empty" role="alert">
            <div className="row-actions-compact">
              <ShieldOff size={20} strokeWidth={1.6} aria-hidden="true" />
              <h1 className="display-sub">Enlace no disponible</h1>
            </div>
            <p className="muted-sm">{loadError}</p>
            <div>
              <button type="button" className="action-outline sm" onClick={onGoHome}>
                Volver al inicio de Essais
              </button>
            </div>
          </section>
        )}

        {!loading && snapshot && (
          <div className="stack-lg">
            <header className="surface-sheet stack-md">
              <div className="row-between wrap-row">
                <span className="doc-base-badge">{docSpec?.cardTitle ?? snapshot.docType}</span>
                <span className="muted-xs mono-num">
                  Instantánea del{' '}
                  {new Date(snapshot.createdAt).toLocaleDateString('es-MX', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              </div>

              <div className="stack-xs">
                <h1 className="public-review-title">{snapshot.title}</h1>
                {snapshot.subtitle && <p className="muted-sm">{snapshot.subtitle}</p>}
                {snapshot.authorName && (
                  <p className="muted-xs">Autoría: {snapshot.authorName}</p>
                )}
              </div>

              <div className="public-review-advisor-bar">
                <label className="clean-field public-review-name-field">
                  <span className="field-label">Tu nombre como revisor (opcional)</span>
                  <input
                    type="text"
                    className="app-input"
                    maxLength={80}
                    placeholder="Asesor"
                    value={advisorName}
                    onChange={(e) => setAdvisorName(e.target.value)}
                  />
                </label>
                <p className="muted-xs">
                  No necesitas iniciar sesión. Selecciona cualquier apartado del manuscrito para dejar una observación puntual.
                </p>
              </div>
            </header>

            {feedbackBanner && (
              <div
                className={
                  feedbackBanner.tone === 'ok'
                    ? 'status-pill-ok'
                    : 'editorial-note tone-warning'
                }
                role="status"
              >
                {feedbackBanner.tone === 'ok' ? (
                  <CheckCircle2 size={15} strokeWidth={1.6} aria-hidden="true" />
                ) : (
                  <AlertTriangle size={15} strokeWidth={1.6} aria-hidden="true" />
                )}
                <span>{feedbackBanner.text}</span>
              </div>
            )}

            <div className="stack-md">
              {snapshot.sections.map((section, idx) => {
                const secComments = commentsBySection.get(section.id) ?? [];
                const isComposerOpen = openComposerSectionId === section.id;
                const paragraphs = section.content
                  .split(/\n+/)
                  .map((p) => p.trim())
                  .filter(Boolean);

                return (
                  <article key={section.id} className="surface-sheet public-review-section">
                    <div className="row-between wrap-row">
                      <div className="stack-xs">
                        <span className="muted-xs mono-num">
                          Apartado {idx + 1}
                          {section.kindLabel ? ` · ${section.kindLabel}` : ''}
                        </span>
                        <h2 className="section-heading">{section.title}</h2>
                      </div>
                      <button
                        type="button"
                        className={
                          isComposerOpen ? 'action-outline sm tone-accent' : 'action-outline sm'
                        }
                        aria-expanded={isComposerOpen}
                        onClick={() =>
                          setOpenComposerSectionId((curr) =>
                            curr === section.id ? null : section.id
                          )
                        }
                      >
                        <MessageSquarePlus size={14} strokeWidth={1.6} aria-hidden="true" />
                        <span>
                          {isComposerOpen ? 'Cerrar nota' : 'Comentar apartado'}
                          {secComments.length > 0 ? ` (${secComments.length})` : ''}
                        </span>
                      </button>
                    </div>

                    <div className="public-review-prose">
                      {paragraphs.length === 0 ? (
                        <p className="muted-xs">Apartado aún sin texto redactado.</p>
                      ) : (
                        paragraphs.map((para, pIdx) => <p key={pIdx}>{para}</p>)
                      )}
                    </div>

                    {secComments.length > 0 && (
                      <div className="public-review-comments stack-xs">
                        <span className="meta-label">
                          Observaciones en este apartado ({secComments.length})
                        </span>
                        {secComments.map((c) => (
                          <div
                            key={c.id}
                            className={`public-review-comment-item ${c.resolved ? 'is-resolved' : ''}`}
                          >
                            <div className="row-between wrap-row">
                              <strong className="auditor-block-name">{c.authorName}</strong>
                              <span className="row-actions-compact">
                                {c.resolved && (
                                  <span className="role-tag tag-example">Atendido</span>
                                )}
                                <span className="muted-xs mono-num">
                                  {new Date(c.createdAt).toLocaleDateString('es-MX', {
                                    month: 'short',
                                    day: 'numeric',
                                  })}
                                </span>
                              </span>
                            </div>
                            <p className="muted-sm">{c.body}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {isComposerOpen && (
                      <form
                        className="inset-form"
                        onSubmit={(e) => handleSubmitComment(e, section.id)}
                      >
                        <label className="clean-field">
                          <span className="field-label">
                            Observación para «{section.title}»
                          </span>
                          <textarea
                            className="app-textarea"
                            rows={3}
                            maxLength={2000}
                            required
                            placeholder="Señala precisiones de argumento, metodología, redacción o citas APA 7…"
                            value={draftBodies[section.id] ?? ''}
                            onChange={(e) =>
                              setDraftBodies((prev) => ({
                                ...prev,
                                [section.id]: e.target.value,
                              }))
                            }
                          />
                        </label>
                        <div className="row-between wrap-row">
                          <span className="muted-xs">
                            Publicando como: <strong>{advisorName.trim() || 'Asesor'}</strong>
                          </span>
                          <div className="row-actions-compact">
                            <button
                              type="button"
                              className="action-quiet"
                              onClick={() => setOpenComposerSectionId(null)}
                            >
                              Cancelar
                            </button>
                            <button
                              type="submit"
                              className="btn-primary sm"
                              disabled={submittingSectionId === section.id}
                            >
                              <Send size={13} strokeWidth={1.6} aria-hidden="true" />
                              <span>
                                {submittingSectionId === section.id
                                  ? 'Enviando…'
                                  : 'Enviar observación'}
                              </span>
                            </button>
                          </div>
                        </div>
                      </form>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
