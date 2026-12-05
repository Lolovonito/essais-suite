import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Highlighter,
  PanelRight,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  analyzeEmbedCapability,
  buildGoogleDocsPdfViewerUrl,
  buildGoogleDrivePdfViewerUrl,
  fetchWikipediaFullArticle,
  isLikelyPdfUrl,
  toRawPdfBytesUrl,
  toWebReadablePdfUrl,
} from '../core/academicSearch.ts';
import { countWords, formatApaReference, formatNarrativeCitation, isBlockQuote } from '../core/apa.ts';
import type { AcademicSource, FacetKind, SourceStance, StudioCard } from '../core/types.ts';
import { loadReaderDocument } from '../services/reader/hybridFetcher.ts';
import { openPdfDocumentFromBytes, type LoadedPdfHandle } from '../services/reader/pdfRenderer.ts';
import type { ReaderDocument } from '../services/reader/types.ts';
import { ModalDialog } from './ui/ModalDialog.tsx';
import { SkeletonList } from './ui/StateViews.tsx';

interface SourceReaderProps {
  source: AcademicSource;
  existingCards: StudioCard[];
  onClose: () => void;
  onCreateCard: (card: Omit<StudioCard, 'id'>) => void;
  onQuickCite?: (source: AcademicSource, style: 'narrativa' | 'parentetica') => void;
  onNotify?: (message: string) => void;
}

export const SourceReader: React.FC<SourceReaderProps> = ({
  source,
  existingCards,
  onClose,
  onCreateCard,
  onQuickCite,
  onNotify,
}) => {
  const [viewTab, setViewTab] = useState<'lectura' | 'visor_web'>('lectura');
  const [pdfEngine, setPdfEngine] = useState<'web_google' | 'web_pdfjs'>('web_google');
  const [iframeNonce, setIframeNonce] = useState(0);
  const [forceEmbed, setForceEmbed] = useState(false);

  const [fullWikiText, setFullWikiText] = useState<string | null>(null);
  const [loadingWiki, setLoadingWiki] = useState(false);
  const [readerDoc, setReaderDoc] = useState<ReaderDocument | null>(null);
  const [loadingReader, setLoadingReader] = useState(false);

  const [pdfHandle, setPdfHandle] = useState<LoadedPdfHandle | null>(null);
  const [pdfPage, setPdfPage] = useState(1);
  const [pdfNumPages, setPdfNumPages] = useState(0);
  const [pdfScale, setPdfScale] = useState(1.15);
  const [pdfPageText, setPdfPageText] = useState('');
  const [pdfError, setPdfError] = useState<string | null>(null);

  const [pendingSelection, setPendingSelection] = useState('');
  const [justExtracted, setJustExtracted] = useState(false);

  const [cardKind, setCardKind] = useState<'parafrasis' | 'cita_textual'>('parafrasis');
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [title, setTitle] = useState('');
  const [locator, setLocator] = useState('');
  const [stance, setStance] = useState<SourceStance>('respaldo');
  const [group, setGroup] = useState<FacetKind>('confrontacion_autores');

  const proseContainerRef = useRef<HTMLDivElement | null>(null);
  const pdfTextContainerRef = useRef<HTMLDivElement | null>(null);
  const pdfCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const refParts = formatApaReference(source);
  const embedTarget =
    readerDoc?.unpaywallUrl || readerDoc?.sourceUrl || source.pdfUrl || source.openAccessUrl || source.doi;
  const rawViewerCandidate =
    readerDoc?.unpaywallUrl ||
    source.pdfUrl ||
    (isLikelyPdfUrl(readerDoc?.sourceUrl) ? readerDoc?.sourceUrl : undefined) ||
    embedTarget;
  const pdfViewerSourceUrl = toRawPdfBytesUrl(rawViewerCandidate) || rawViewerCandidate;
  const webOpenUrl =
    toWebReadablePdfUrl(embedTarget) || source.openAccessUrl || embedTarget;
  const hasPdf = Boolean(readerDoc?.kind === 'pdf' || source.pdfUrl || isLikelyPdfUrl(embedTarget));
  const embedCapability = analyzeEmbedCapability(embedTarget, hasPdf);

  useEffect(() => {
    setForceEmbed(false);
    setPdfEngine('web_google');
    setIframeNonce(0);
    setFullWikiText(null);
    setReaderDoc(null);
    setViewTab('lectura');
    setPendingSelection('');
    setJustExtracted(false);

    let active = true;

    if (source.sourceType === 'encyclopedia') {
      setLoadingWiki(true);
      fetchWikipediaFullArticle(source.title, source.language || 'es')
        .then((text) => {
          if (active && text) setFullWikiText(text);
        })
        .finally(() => {
          if (active) setLoadingWiki(false);
        });
      return () => {
        active = false;
      };
    }

    setLoadingReader(true);
    loadReaderDocument(source)
      .then((doc) => {
        if (!active) return;
        setReaderDoc(doc);
        if (doc.kind === 'pdf') {
          setViewTab('visor_web');
        }
      })
      .finally(() => {
        if (active) setLoadingReader(false);
      });

    return () => {
      active = false;
    };
  }, [source.id, source.title, source.language, source.sourceType]);

  // Open pdfjs-dist document whenever hybridFetcher retrieves PDF bytes
  useEffect(() => {
    if (readerDoc?.kind !== 'pdf' || !readerDoc.pdfBytes) {
      setPdfHandle(null);
      setPdfNumPages(0);
      setPdfPage(1);
      setPdfPageText('');
      setPdfError(null);
      return;
    }

    let cancelled = false;
    let opened: LoadedPdfHandle | null = null;
    setPdfError(null);

    openPdfDocumentFromBytes(readerDoc.pdfBytes)
      .then((handle) => {
        if (cancelled) {
          void handle.destroy();
          return;
        }
        opened = handle;
        setPdfHandle(handle);
        setPdfNumPages(handle.numPages);
        setPdfPage(1);
      })
      .catch(() => {
        if (!cancelled) {
          setPdfError('No fue posible decodificar el PDF en el visor local.');
        }
      });

    return () => {
      cancelled = true;
      if (opened) void opened.destroy();
    };
  }, [readerDoc]);

  useEffect(() => {
    if (!pdfHandle || !pdfCanvasRef.current || viewTab !== 'visor_web') return;
    let active = true;
    pdfHandle
      .renderPage(pdfPage, pdfCanvasRef.current, pdfScale)
      .then((res) => {
        if (active) setPdfPageText(res.text);
      })
      .catch(() => {
        if (active) setPdfError('No pudimos renderizar esta página del PDF.');
      });
    return () => {
      active = false;
    };
  }, [pdfHandle, pdfPage, pdfScale, viewTab]);

  // Track text selection across clean HTML prose and PDF extracted page text
  useEffect(() => {
    const onSelectionChange = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) {
        setPendingSelection('');
        return;
      }
      const anchorNode = sel.anchorNode;
      const inProse = Boolean(proseContainerRef.current && anchorNode && proseContainerRef.current.contains(anchorNode));
      const inPdfText = Boolean(
        pdfTextContainerRef.current && anchorNode && pdfTextContainerRef.current.contains(anchorNode)
      );
      if (inProse || inPdfText) {
        const chosen = sel.toString().trim();
        setPendingSelection(chosen);
        if (chosen) setJustExtracted(false);
      } else {
        setPendingSelection('');
      }
    };
    document.addEventListener('selectionchange', onSelectionChange);
    return () => document.removeEventListener('selectionchange', onSelectionChange);
  }, []);

  const openParallelWindow = (url: string) => {
    const w = Math.min(920, Math.round(window.screen.availWidth * 0.52));
    const h = Math.min(860, Math.round(window.screen.availHeight * 0.88));
    window.open(url, 'essais_lectura_paralela', `popup=yes,width=${w},height=${h},left=30,top=40`);
  };

  const applySelectionToCard = (rawText: string) => {
    const clean = rawText.trim();
    if (!clean) return;
    setExcerpt(clean);
    if (cardKind === 'cita_textual') {
      setContent(`«${clean}»`);
    }
    if (readerDoc?.kind === 'pdf' && !locator.trim()) {
      setLocator(`p. ${pdfPage}`);
    }
    setPendingSelection('');
  };

  const handleExtractQuoteChip = () => {
    const clean = (pendingSelection || window.getSelection()?.toString() || '').trim();
    if (!clean) return;
    const defaultLocator =
      locator.trim() || (readerDoc?.kind === 'pdf' ? `p. ${pdfPage}` : '');

    onCreateCard({
      kind: 'cita_textual',
      sourceId: source.id,
      title: `Cita de ${formatNarrativeCitation(source)}`,
      originalExcerpt: clean,
      content: `«${clean}»`,
      locator: defaultLocator || undefined,
      stance,
      group: 'confrontacion_autores',
    });

    setExcerpt(clean);
    setCardKind('cita_textual');
    setContent('');
    setPendingSelection('');
    setJustExtracted(true);
    window.getSelection()?.removeAllRanges();
    onNotify?.(`Cita APA guardada desde ${formatNarrativeCitation(source)}.`);
  };

  const handleCaptureSelection = () => {
    const sel = window.getSelection()?.toString().trim();
    if (sel) {
      setPendingSelection(sel);
      setJustExtracted(false);
    }
  };

  const handleSaveCard = (e: React.FormEvent) => {
    e.preventDefault();
    const finalContent =
      cardKind === 'cita_textual'
        ? content.trim() || (excerpt.trim() ? `«${excerpt.trim()}»` : '')
        : content.trim();
    if (!finalContent) return;

    onCreateCard({
      kind: cardKind,
      sourceId: source.id,
      title:
        title.trim() ||
        `${cardKind === 'parafrasis' ? 'Idea' : 'Frase'} de ${formatNarrativeCitation(source)}`,
      originalExcerpt: excerpt.trim() || undefined,
      content: finalContent,
      locator: locator.trim() || undefined,
      stance,
      group,
    });

    setTitle('');
    setContent('');
    setExcerpt('');
    onNotify?.('Ficha guardada en esta fuente.');
  };

  const quoteWords = countWords(content || excerpt);

  const renderReadableText = () => {
    if (readerDoc?.kind === 'html' && readerDoc.htmlContent && !fullWikiText) {
      return (
        <div className="reader-sections-flow">
          {(readerDoc.siteName || readerDoc.byline) && (
            <p className="muted-xs">
              {[readerDoc.siteName, readerDoc.byline].filter(Boolean).join(' · ')}
            </p>
          )}
          {/* Html is sanitized via @mozilla/readability + DOMPurify inside extractReadableArticle */}
          <article
            className="reader-clean-article"
            dangerouslySetInnerHTML={{ __html: readerDoc.htmlContent }}
          />
        </div>
      );
    }

    const raw = fullWikiText || readerDoc?.textContent || source.abstract;
    if (!raw) {
      return (
        <div className="stack-sm">
          <p className="reader-paragraph">
            {readerDoc?.warning ||
              'Esta obra cuenta con metadatos académicos verificados listos para citar en APA 7.'}
          </p>
          {readerDoc?.unpaywallUrl && (
            <div>
              <a
                href={readerDoc.unpaywallUrl}
                target="_blank"
                rel="noreferrer"
                className="action-outline sm tone-accent"
              >
                <ExternalLink size={14} strokeWidth={1.5} aria-hidden="true" /> Copia abierta en Unpaywall
              </a>
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="reader-sections-flow">
        {readerDoc?.warning && (
          <div className="editorial-note">
            <span>{readerDoc.warning}</span>
          </div>
        )}
        {raw
          .split(/\n+/)
          .map((line) => line.trim())
          .filter(Boolean)
          .map((line, idx) => {
            const headingMatch = line.match(/^={2,4}\s*(.+?)\s*={2,4}$/);
            if (headingMatch) {
              return (
                <h3 key={idx} className="reader-section-heading">
                  {headingMatch[1]}
                </h3>
              );
            }
            return (
              <p key={idx} className="reader-paragraph">
                {line}
              </p>
            );
          })}
      </div>
    );
  };

  const renderSelectionFloatingBar = () => {
    if (pendingSelection) {
      return (
        <div className="reader-selection-bar" role="status">
          <span className="reader-selection-label">
            Fragmento subrayado ({countWords(pendingSelection)} palabras)
          </span>
          <div className="row-actions-compact">
            <button
              type="button"
              className="btn-primary sm"
              onClick={handleExtractQuoteChip}
            >
              <Sparkles size={13} strokeWidth={1.5} aria-hidden="true" /> Extraer cita APA
            </button>
            <button
              type="button"
              className="action-outline sm"
              onClick={() => applySelectionToCard(pendingSelection)}
            >
              Pasar a ficha
            </button>
          </div>
        </div>
      );
    }
    if (justExtracted) {
      return (
        <div className="reader-selection-bar tone-extracted" role="status">
          <span>
            <Check size={14} strokeWidth={1.5} aria-hidden="true" /> Cita textual APA guardada en tus fichas
          </span>
        </div>
      );
    }
    return null;
  };

  const renderEmbeddedPane = () => {
    if (readerDoc?.kind === 'pdf' && readerDoc.pdfBytes && !pdfError) {
      return (
        <div className="reader-embed-wrapper">
          <div className="reader-embed-toolbar">
            <div className="row-actions-compact">
              <button
                type="button"
                className="action-outline sm"
                disabled={pdfPage <= 1}
                onClick={() => setPdfPage((p) => Math.max(1, p - 1))}
                aria-label="Página anterior"
              >
                <ChevronLeft size={14} strokeWidth={1.5} aria-hidden="true" />
              </button>
              <span className="mono-num muted-xs">
                Pág. {pdfPage} / {pdfNumPages || '…'}
              </span>
              <button
                type="button"
                className="action-outline sm"
                disabled={pdfNumPages > 0 && pdfPage >= pdfNumPages}
                onClick={() => setPdfPage((p) => Math.min(pdfNumPages, p + 1))}
                aria-label="Página siguiente"
              >
                <ChevronRight size={14} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>

            <div className="row-actions-compact">
              <button
                type="button"
                className="action-outline sm"
                onClick={() => setPdfScale((s) => Math.max(0.75, +(s - 0.15).toFixed(2)))}
                aria-label="Alejar página"
              >
                <ZoomOut size={14} strokeWidth={1.5} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="action-outline sm"
                onClick={() => setPdfScale((s) => Math.min(2.2, +(s + 0.15).toFixed(2)))}
                aria-label="Acercar página"
              >
                <ZoomIn size={14} strokeWidth={1.5} aria-hidden="true" />
              </button>
              {(webOpenUrl || embedTarget) && (
                <a
                  href={webOpenUrl || embedTarget}
                  target="_blank"
                  rel="noreferrer"
                  className="action-outline sm"
                >
                  <ExternalLink size={14} strokeWidth={1.5} aria-hidden="true" /> Nueva pestaña
                </a>
              )}
            </div>
          </div>

          <div className="reader-pdf-scroll">
            {renderSelectionFloatingBar()}
            <div className="reader-pdf-canvas-wrap">
              <canvas
                ref={pdfCanvasRef}
                className="reader-pdf-canvas"
                aria-label={`Página ${pdfPage} del documento PDF`}
              />
            </div>
            {pdfPageText && (
              <div
                ref={pdfTextContainerRef}
                className="reader-pdf-text-layer"
                onMouseUp={handleCaptureSelection}
              >
                <span className="meta-label">
                  Texto seleccionable de la página {pdfPage} (subraya para extraer cita APA)
                </span>
                <p className="reader-paragraph">{pdfPageText}</p>
              </div>
            )}
          </div>
        </div>
      );
    }

    if (!embedTarget) return null;

    if (embedCapability === 'pdf_direct' || hasPdf) {
      const targetForViewer = pdfViewerSourceUrl || embedTarget;
      const iframeSrc =
        pdfEngine === 'web_pdfjs'
          ? buildGoogleDrivePdfViewerUrl(targetForViewer)
          : buildGoogleDocsPdfViewerUrl(targetForViewer);
      const externalUrl = webOpenUrl || embedTarget;
      return (
        <div className="reader-embed-wrapper">
          <div className="reader-embed-toolbar">
            <div className="seg-group" role="tablist" aria-label="Motor de visor web PDF">
              <button
                type="button"
                role="tab"
                aria-selected={pdfEngine === 'web_google'}
                className={pdfEngine === 'web_google' ? 'seg-tab active' : 'seg-tab'}
                onClick={() => setPdfEngine('web_google')}
              >
                Visor web PDF
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={pdfEngine === 'web_pdfjs'}
                className={pdfEngine === 'web_pdfjs' ? 'seg-tab active' : 'seg-tab'}
                onClick={() => setPdfEngine('web_pdfjs')}
              >
                Visor alterno
              </button>
            </div>
            <div className="row-end">
              <button
                type="button"
                className="action-outline sm"
                onClick={() => setIframeNonce((n) => n + 1)}
                title="Recargar visor web"
              >
                <RefreshCw size={13} strokeWidth={1.6} aria-hidden="true" /> Recargar
              </button>
              <button
                type="button"
                className="action-outline sm"
                onClick={() => openParallelWindow(externalUrl)}
              >
                <PanelRight size={14} strokeWidth={1.5} aria-hidden="true" /> Abrir al lado
              </button>
              <a
                href={externalUrl}
                target="_blank"
                rel="noreferrer"
                className="action-outline sm"
              >
                <ExternalLink size={14} strokeWidth={1.5} aria-hidden="true" /> Nueva pestaña
              </a>
            </div>
          </div>
          <div className="reader-embed-hint">
            Vista web sin descarga. Si la revista bloquea visores externos (código HTML o en blanco), pulsa «Abrir al lado» para leer el PDF en su visor oficial.
          </div>
          <iframe
            key={`${iframeSrc}-${iframeNonce}`}
            src={iframeSrc}
            title={source.title}
            className="reader-iframe-full"
            referrerPolicy="no-referrer"
          />
        </div>
      );
    }

    if (embedCapability === 'blocked_by_publisher' && !forceEmbed) {
      let hostLabel = embedTarget;
      try {
        hostLabel = new URL(embedTarget).hostname.replace(/^www\./, '');
      } catch {
        // conservar url
      }
      const isHttpOnly = embedTarget.startsWith('http://');

      return (
        <div className="reader-blocked-stage">
          <div className="reader-blocked-panel">
            <div className="reader-blocked-icon" aria-hidden="true">
              <ShieldAlert size={24} strokeWidth={1.5} />
            </div>
            <div className="stack-xs">
              <h3 className="section-heading">Esta revista pide abrirse en su propia ventana</h3>
              <p className="muted-xs">Sitio externo: {hostLabel}</p>
              <p className="muted-sm">
                {isHttpOnly
                  ? 'El repositorio usa una dirección http:// que los navegadores bloquean dentro de un marco por seguridad.'
                  : 'Por política de seguridad editorial (CORS / X-Frame-Options), el navegador restringe incrustar este sitio en Web.'}{' '}
                Ábrela justo al lado mientras guardas tus fichas en Essais.
              </p>
            </div>

            <div className="reader-blocked-actions">
              <button
                type="button"
                className="btn-primary"
                onClick={() => openParallelWindow(webOpenUrl || embedTarget)}
              >
                <PanelRight size={15} strokeWidth={1.5} aria-hidden="true" /> Ventana paralela
              </button>
              <a
                href={webOpenUrl || embedTarget}
                target="_blank"
                rel="noreferrer"
                className="action-outline"
              >
                <ExternalLink size={15} strokeWidth={1.5} aria-hidden="true" /> Nueva pestaña
              </a>
              {readerDoc?.unpaywallUrl && readerDoc.unpaywallUrl !== embedTarget && (
                <a
                  href={toWebReadablePdfUrl(readerDoc.unpaywallUrl) || readerDoc.unpaywallUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="action-outline"
                >
                  <ExternalLink size={15} strokeWidth={1.5} aria-hidden="true" /> Enlace abierto Unpaywall
                </a>
              )}
            </div>

            <button
              type="button"
              className="action-quiet"
              onClick={() => setForceEmbed(true)}
            >
              Intentar mostrar aquí
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="reader-embed-wrapper">
        <div className="reader-embed-toolbar">
          <span className="muted-xs">¿La página rechazó la conexión? Ábrela al lado sin cerrar tu ficha:</span>
          <div className="row-end">
            <button
              type="button"
              className="action-outline sm"
              onClick={() => openParallelWindow(webOpenUrl || embedTarget)}
            >
              <PanelRight size={14} strokeWidth={1.5} aria-hidden="true" /> Ventana al lado
            </button>
            <a
              href={webOpenUrl || embedTarget}
              target="_blank"
              rel="noreferrer"
              className="action-outline sm"
            >
              <ExternalLink size={14} strokeWidth={1.5} aria-hidden="true" /> Nueva pestaña
            </a>
          </div>
        </div>
        <iframe
          src={webOpenUrl || embedTarget}
          title={source.title}
          className="reader-iframe-full"
          referrerPolicy="no-referrer"
        />
      </div>
    );
  };

  return (
    <ModalDialog open={true} wide label={`Sala de lectura: ${source.title}`} onClose={onClose}>
      <div className="reader-shell">
        <header className="reader-header">
          <div className="stack-xs">
            <h2 className="reader-title">{source.title}</h2>
            <p className="muted-xs">
              {refParts.authorsAndYear} {refParts.venueItalic && <em>{refParts.venueItalic}</em>}
            </p>
          </div>
          <div className="row-end">
            {onQuickCite && (
              <button
                type="button"
                className="action-outline sm tone-accent"
                onClick={() => onQuickCite(source, 'narrativa')}
              >
                Citar: {formatNarrativeCitation(source)}
              </button>
            )}
            <button
              type="button"
              className="icon-action"
              onClick={onClose}
              aria-label="Cerrar sala de lectura"
            >
              <X size={18} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="reader-body">
          <section className="reader-doc-col" aria-label="Texto de la fuente">
            <div className="reader-tabs-bar" role="tablist" aria-label="Vista del documento">
              <button
                type="button"
                role="tab"
                aria-selected={viewTab === 'lectura'}
                className={viewTab === 'lectura' ? 'seg-tab active' : 'seg-tab'}
                onClick={() => setViewTab('lectura')}
              >
                <BookOpen size={14} strokeWidth={1.5} aria-hidden="true" />{' '}
                {readerDoc?.kind === 'html' ? 'Lectura limpia' : 'Subrayar texto'}
              </button>
              {(embedTarget || readerDoc?.kind === 'pdf') && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewTab === 'visor_web'}
                  className={viewTab === 'visor_web' ? 'seg-tab active' : 'seg-tab'}
                  onClick={() => setViewTab('visor_web')}
                >
                  <FileText size={14} strokeWidth={1.5} aria-hidden="true" />{' '}
                  {hasPdf ? 'Visor PDF' : 'Fuente original'}
                </button>
              )}
              {(webOpenUrl || embedTarget) && (
                <button
                  type="button"
                  className="action-quiet reader-parallel-btn"
                  onClick={() => openParallelWindow(webOpenUrl || embedTarget!)}
                  title="Abre el artículo en una ventana al lado de Essais"
                >
                  <PanelRight size={14} strokeWidth={1.5} aria-hidden="true" /> Abrir al lado
                </button>
              )}
            </div>

            {viewTab === 'lectura' ? (
              <div
                ref={proseContainerRef}
                className="reader-prose-scroll"
                onMouseUp={handleCaptureSelection}
              >
                <div className="editorial-note">
                  <Highlighter size={16} strokeWidth={1.5} className="editorial-note-icon" aria-hidden="true" />
                  <span>
                    Subraya cualquier fragmento y usa <strong>Extraer cita APA</strong> para guardarlo directo en tus fichas.
                    {readerDoc?.mode === 'tauri' && ' Lectura nativa activada (sin bloqueos CORS).'}
                    {readerDoc?.mode === 'proxy' && ' Lectura cargada vía proxy configurado.'}
                  </span>
                </div>

                {renderSelectionFloatingBar()}

                {(loadingWiki || loadingReader) && (
                  <SkeletonList count={2} compact label="Preparando lectura sin distracciones" />
                )}

                {renderReadableText()}

                {existingCards.length > 0 && (
                  <div className="stack-sm">
                    <span className="meta-label">
                      Fichas guardadas de esta lectura ({existingCards.length})
                    </span>
                    {existingCards.map((c) => (
                      <div key={c.id} className="item-entry">
                        <strong className="item-entry-title">{c.title}</strong>
                        <p className="item-entry-body">{c.content}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              renderEmbeddedPane()
            )}
          </section>

          <aside className="reader-ficha-col" aria-label="Formulario para guardar ficha">
            <h3 className="section-heading">Guardar hallazgo en una ficha</h3>
            <p className="muted-xs">
              Essais conservará la referencia completa y generará la cita APA 7 por ti.
            </p>

            <div className="seg-group stretch" role="tablist" aria-label="Modalidad de ficha">
              <button
                type="button"
                role="tab"
                aria-selected={cardKind === 'parafrasis'}
                className={cardKind === 'parafrasis' ? 'seg-tab active' : 'seg-tab'}
                onClick={() => setCardKind('parafrasis')}
              >
                Paráfrasis
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={cardKind === 'cita_textual'}
                className={cardKind === 'cita_textual' ? 'seg-tab active' : 'seg-tab'}
                onClick={() => {
                  setCardKind('cita_textual');
                  if (excerpt && !content) setContent(`«${excerpt}»`);
                }}
              >
                Cita textual
              </button>
            </div>

            <div className="editorial-note tone-success">
              <span>
                {source.sourceType === 'encyclopedia'
                  ? 'Entrada enciclopédica: úsala para el panorama general y respalda tus argumentos centrales con artículos arbitrados.'
                  : cardKind === 'parafrasis'
                    ? 'Explicar lo que entendiste con tus palabras (paráfrasis) hace que el ensayo suene a ti y evita copiar.'
                    : 'Usa frase exacta solo cuando las palabras originales del autor sean clave.'}
              </span>
            </div>

            <form onSubmit={handleSaveCard} className="stack-sm">
              {excerpt && (
                <div className="excerpt-preview">
                  <span className="muted-xs">Frase subrayada:</span>
                  <p className="excerpt-preview-text">«{excerpt}»</p>
                </div>
              )}

              <label className="clean-field">
                <span className="field-label">Nombre corto de la ficha</span>
                <input
                  className="app-input"
                  type="text"
                  placeholder="Ej. Beneficio del juego en equipo"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </label>

              <label className="clean-field">
                <span className="field-label">
                  {cardKind === 'parafrasis'
                    ? '¿Qué entendiste con tus palabras? (obligatorio)'
                    : 'Frase literal entre comillas (obligatorio)'}
                </span>
                <textarea
                  className="app-textarea"
                  rows={4}
                  required
                  aria-required="true"
                  placeholder={
                    cardKind === 'parafrasis'
                      ? `Ej. Según ${formatNarrativeCitation(source)}, cuando colaboramos…`
                      : '«Subraya una frase a la izquierda o escríbela aquí…»'
                  }
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                />
              </label>

              {cardKind === 'cita_textual' && quoteWords > 0 && (
                <div className="quote-helper">
                  {isBlockQuote(content)
                    ? `${quoteWords} palabras (cita larga 40+): Essais aplicará sangría de bloque APA.`
                    : `${quoteWords} palabras (cita corta): irá entre comillas dentro de tu párrafo.`}
                </div>
              )}

              <div className="two-col-tight">
                <label className="clean-field">
                  <span className="field-label">Página (opcional)</span>
                  <input
                    className="app-input"
                    type="text"
                    placeholder="Ej. p. 72"
                    value={locator}
                    onChange={(e) => setLocator(e.target.value)}
                  />
                </label>

                <label className="clean-field">
                  <span className="field-label">¿Qué aporta?</span>
                  <select
                    className="app-select"
                    value={stance}
                    onChange={(e) => {
                      const next = e.target.value as SourceStance;
                      setStance(next);
                      setGroup(next === 'contraste' ? 'juicio_propio' : 'confrontacion_autores');
                    }}
                  >
                    <option value="respaldo">Apoya mi postura</option>
                    <option value="contraste">Muestra otro punto de vista</option>
                    <option value="contexto">Da datos o contexto</option>
                  </select>
                </label>
              </div>

              <button type="submit" className="btn-primary full-w">
                <Plus size={15} strokeWidth={1.5} aria-hidden="true" /> Guardar ficha ({existingCards.length})
              </button>
            </form>
          </aside>
        </div>
      </div>
    </ModalDialog>
  );
};
