import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  RefreshCw,
  ShieldOff,
  UserCheck,
} from 'lucide-react';
import { getDocumentTypeSpec } from '../config/documentTypes.ts';
import type { EssayProject } from '../core/types.ts';
import { ensureFirebaseInitialized, isFirebaseConfigured } from '../services/firebase.ts';
import {
  buildReviewLinkUrl,
  defaultReviewLinksService,
  mergeReviewCommentsIntoFeedback,
  type ReviewLinkComment,
} from '../services/review/reviewLinksService.ts';

interface AdvisorSharePanelProps {
  project: EssayProject;
  authUserId?: string | null;
  isReadOnly?: boolean;
  onOpenAuth?: () => void;
  onChangeProject: (updater: (prev: EssayProject) => EssayProject) => void;
  onNotify: (msg: string, opts?: { tone?: 'info' | 'error' }) => void;
}

export const AdvisorSharePanel: React.FC<AdvisorSharePanelProps> = ({
  project,
  authUserId = null,
  isReadOnly = false,
  onOpenAuth,
  onChangeProject,
  onNotify,
}) => {
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [syncingComments, setSyncingComments] = useState(false);
  const [receivedCount, setReceivedCount] = useState(0);
  const [firebaseReady, setFirebaseReady] = useState(isFirebaseConfigured);
  const lastCommentsSigRef = useRef<string>('');

  useEffect(() => {
    if (firebaseReady) return;
    let active = true;
    void ensureFirebaseInitialized().then((ok) => {
      if (active && ok) setFirebaseReady(true);
    });
    return () => {
      active = false;
    };
  }, [firebaseReady]);

  const activeLink = project.reviewLink?.isActive ? project.reviewLink : null;
  const shareUrl = useMemo(
    () => (activeLink ? buildReviewLinkUrl(activeLink.token) : ''),
    [activeLink]
  );

  const sectionsMeta = useMemo(() => {
    const spec = getDocumentTypeSpec(project.meta.documentType);
    return [
      { id: 'intro', title: spec.introLabel },
      ...project.facets.map((f, idx) => ({
        id: f.id,
        title: f.title.trim() || `Apartado ${idx + 1}`,
      })),
      { id: 'conclusion', title: spec.conclusionLabel },
    ];
  }, [project.facets, project.meta.documentType]);

  const sectionsMetaRef = useRef(sectionsMeta);
  sectionsMetaRef.current = sectionsMeta;

  const applySyncedComments = (comments: ReviewLinkComment[]) => {
    setReceivedCount(comments.length);
    const sig = comments.map((c) => `${c.id}:${c.resolved ? 1 : 0}:${c.body.length}`).join('|');
    if (sig === lastCommentsSigRef.current) return;
    lastCommentsSigRef.current = sig;

    if (comments.length === 0) return;
    onChangeProject((prev) => ({
      ...prev,
      advisorFeedback: mergeReviewCommentsIntoFeedback(
        prev.advisorFeedback ?? [],
        comments,
        sectionsMetaRef.current
      ),
    }));
  };

  // Subscribe to incoming advisor comments whenever a review link exists for this project
  useEffect(() => {
    const meta = project.reviewLink;
    if (!meta?.token) return;
    return defaultReviewLinksService.subscribeReviewComments(
      meta.token,
      (comments) => {
        applySyncedComments(comments);
      },
      { storageMode: meta.storageMode }
    );
  }, [project.reviewLink?.token, project.reviewLink?.storageMode]);

  const handleCreateOrRefreshLink = async () => {
    if (isReadOnly) return;
    setBusy(true);
    try {
      const { meta } = await defaultReviewLinksService.createReviewLink(project, {
        ownerId: authUserId,
        preferCloud: Boolean(firebaseReady && authUserId),
      });
      onChangeProject((prev) => ({
        ...prev,
        reviewLink: meta,
      }));
      const url = buildReviewLinkUrl(meta.token);
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(url).catch(() => {});
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2400);
      }
      onNotify(
        meta.storageMode === 'firestore'
          ? 'Enlace de revisión creado y copiado. Tu asesor puede comentar sin registrarse.'
          : 'Enlace local de revisión creado y copiado (modo sin nube en este navegador).'
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'No pudimos generar el enlace de revisión.',
        { tone: 'error' }
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCopyUrl = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
      onNotify('Enlace copiado al portapapeles.');
    } catch {
      onNotify('Copia manualmente la dirección mostrada.', { tone: 'error' });
    }
  };

  const handleRevokeLink = async () => {
    if (!activeLink || isReadOnly) return;
    setBusy(true);
    try {
      await defaultReviewLinksService.revokeReviewLink(activeLink.token, {
        storageMode: activeLink.storageMode,
      });
      onChangeProject((prev) => ({
        ...prev,
        reviewLink: prev.reviewLink
          ? { ...prev.reviewLink, isActive: false }
          : undefined,
      }));
      onNotify('Enlace revocado. Ya no es accesible para revisores externos.');
    } catch {
      onNotify('No pudimos revocar el enlace en este momento.', { tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const handleManualSync = async () => {
    if (!project.reviewLink?.token) return;
    setSyncingComments(true);
    try {
      const comments = await defaultReviewLinksService.listReviewComments(
        project.reviewLink.token,
        { storageMode: project.reviewLink.storageMode }
      );
      lastCommentsSigRef.current = '';
      applySyncedComments(comments);
      onNotify(
        comments.length > 0
          ? `${comments.length} comentario(s) del asesor sincronizado(s) en tu checklist.`
          : 'Aún no hay nuevos comentarios del asesor en este enlace.'
      );
    } finally {
      setSyncingComments(false);
    }
  };

  return (
    <section
      className="surface-well stack-md no-print"
      aria-label="Enlace de revisión para asesor sin registro"
    >
      <div className="row-between wrap-row">
        <div className="row-actions-compact">
          <UserCheck size={15} strokeWidth={1.6} aria-hidden="true" />
          <h2 className="section-heading">Revisión con asesor</h2>
          {activeLink && (
            <span className="role-tag tag-example">
              {activeLink.storageMode === 'firestore' ? 'Activo en nube' : 'Activo local'}
            </span>
          )}
        </div>
        {receivedCount > 0 && (
          <span className="role-tag tag-opinion mono-num">
            {receivedCount} comentario{receivedCount === 1 ? '' : 's'}
          </span>
        )}
      </div>

      <p className="muted-xs">
        Comparte una instantánea de solo lectura para que tu docente o asesor deje comentarios por apartado sin crear cuenta.
      </p>

      {!activeLink ? (
        <div className="stack-xs">
          <button
            type="button"
            className="action-outline sm full-w tone-accent"
            disabled={busy || isReadOnly}
            onClick={handleCreateOrRefreshLink}
          >
            {busy ? (
              <>
                <Loader2 size={14} strokeWidth={1.6} className="spin-icon" aria-hidden="true" />
                <span>Generando enlace seguro…</span>
              </>
            ) : (
              <>
                <Link2 size={14} strokeWidth={1.6} aria-hidden="true" />
                <span>Compartir enlace con asesor</span>
              </>
            )}
          </button>

          {firebaseReady && !authUserId && (
            <div className="editorial-note row-between wrap-row">
              <span className="muted-xs">
                <Cloud size={12} strokeWidth={1.6} aria-hidden="true" /> Sin sesión iniciada se crea un enlace local de demostración. Inicia sesión para compartirlo desde cualquier dispositivo.
              </span>
              {onOpenAuth && (
                <button type="button" className="action-outline sm" onClick={onOpenAuth}>
                  Iniciar sesión
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="stack-sm">
          <div className="review-link-box">
            <input
              type="text"
              readOnly
              className="app-input mono-code"
              aria-label="Enlace público de revisión para asesor"
              value={shareUrl}
              onFocus={(e) => e.currentTarget.select()}
            />
            <div className="row-actions-compact">
              <button
                type="button"
                className="btn-primary sm"
                onClick={handleCopyUrl}
              >
                {copied ? (
                  <>
                    <Check size={13} strokeWidth={1.8} aria-hidden="true" /> Copiado
                  </>
                ) : (
                  <>
                    <Copy size={13} strokeWidth={1.6} aria-hidden="true" /> Copiar enlace
                  </>
                )}
              </button>
              <a
                href={shareUrl}
                target="_blank"
                rel="noreferrer"
                className="action-outline sm"
              >
                <ExternalLink size={13} strokeWidth={1.6} aria-hidden="true" /> Abrir vista
              </a>
              <button
                type="button"
                className="action-outline sm"
                disabled={syncingComments}
                onClick={handleManualSync}
                title="Sincronizar comentarios recibidos del asesor"
              >
                <RefreshCw
                  size={13}
                  strokeWidth={1.6}
                  className={syncingComments ? 'spin-icon' : undefined}
                  aria-hidden="true"
                />{' '}
                Sincronizar
              </button>
            </div>
          </div>

          {activeLink.storageMode === 'local' && isFirebaseConfigured && !authUserId && (
            <div className="editorial-note row-between wrap-row">
              <span className="muted-xs">
                Enlace almacenado en este navegador. Inicia sesión con Google para publicarlo en Cloud Firestore y enviarlo a otro dispositivo.
              </span>
              {onOpenAuth && (
                <button type="button" className="action-outline sm" onClick={onOpenAuth}>
                  Conectar nube
                </button>
              )}
            </div>
          )}

          <div className="row-between wrap-row">
            <span className="muted-xs">
              Comentarios recibidos se integran directo al checklist inferior.
            </span>
            {!isReadOnly && (
              <button
                type="button"
                className="action-outline sm tone-warning"
                disabled={busy}
                onClick={handleRevokeLink}
              >
                <ShieldOff size={13} strokeWidth={1.6} aria-hidden="true" /> Revocar enlace
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
