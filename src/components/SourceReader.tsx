import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  ExternalLink,
  FileText,
  Highlighter,
  PanelRight,
  Plus,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  analyzeEmbedCapability,
  buildGoogleDocsPdfViewerUrl,
  fetchWikipediaFullArticle,
  isLikelyPdfUrl,
} from '../core/academicSearch.ts';
import { countWords, formatApaReference, formatNarrativeCitation, isBlockQuote } from '../core/apa.ts';
import type { AcademicSource, FacetKind, SourceStance, StudioCard } from '../core/types.ts';
import { SkeletonList } from './ui/StateViews.tsx';

interface SourceReaderProps {
  source: AcademicSource;
  existingCards: StudioCard[];
  onClose: () => void;
  onCreateCard: (card: Omit<StudioCard, 'id'>) => void;
  onQuickCite?: (source: AcademicSource, style: 'narrativa' | 'parentetica') => void;
}

export const SourceReader: React.FC<SourceReaderProps> = ({
  source,
  existingCards,
  onClose,
  onCreateCard,
  onQuickCite,
}) => {
  const [viewTab, setViewTab] = useState<'lectura' | 'visor_web'>('lectura');
  const [pdfEngine, setPdfEngine] = useState<'directo' | 'google'>('directo');
  const [forceEmbed, setForceEmbed] = useState(false);

  const [fullWikiText, setFullWikiText] = useState<string | null>(null);
  const [loadingWiki, setLoadingWiki] = useState(false);

  const [cardKind, setCardKind] = useState<'parafrasis' | 'cita_textual'>('parafrasis');
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [title, setTitle] = useState('');
  const [locator, setLocator] = useState('');
  const [stance, setStance] = useState<SourceStance>('respaldo');
  const [group, setGroup] = useState<FacetKind>('confrontacion_autores');
  const [savedNotice, setSavedNotice] = useState(false);

  const refParts = formatApaReference(source);
  const embedTarget = source.pdfUrl || source.openAccessUrl || source.doi;
  const hasPdf = Boolean(source.pdfUrl || isLikelyPdfUrl(embedTarget));
  const embedCapability = analyzeEmbedCapability(embedTarget, hasPdf);

  useEffect(() => {
    setForceEmbed(false);
    setPdfEngine('directo');
    setFullWikiText(null);
    if (source.sourceType !== 'encyclopedia') return;

    let active = true;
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
  }, [source.id, source.title, source.language, source.sourceType]);

  const openParallelWindow = (url: string) => {
    const w = Math.min(920, Math.round(window.screen.availWidth * 0.52));
    const h = Math.min(860, Math.round(window.screen.availHeight * 0.88));
    window.open(url, 'essais_lectura_paralela', `popup=yes,width=${w},height=${h},left=30,top=40`);
  };

  const handleCaptureSelection = () => {
    const sel = window.getSelection()?.toString().trim();
    if (!sel) return;
    setExcerpt(sel);
    if (cardKind === 'cita_textual') {
      setContent(`«${sel}»`);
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
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2400);
  };

  const quoteWords = countWords(content || excerpt);

  const renderReadableText = () => {
    const raw = fullWikiText || source.abstract;
    if (!raw) {
      return (
        <p className="reader-abstract-lg">
          Esta obra cuenta con metadatos académicos verificados listos para citar en APA 7. Usa la pestaña «Artículo completo» o «Abrir al lado» para consultar el texto íntegro.
        </p>
      );
    }

    return (
      <div className="reader-sections-flow">
        {raw
          .split(/\n+/)
          .map((line) => line.trim())
          .filter(Boolean)
          .map((line, idx) => {
            const headingMatch = line.match(/^={2,4}\s*(.+?)\s*={2,4}$/);
            if (headingMatch) {
              return (
                <h4 key={idx} className="reader-section-heading">
                  {headingMatch[1]}
                </h4>
              );
            }
            return (
              <p key={idx} className="reader-abstract-lg">
                {line}
              </p>
            );
          })}
      </div>
    );
  };

  const renderEmbeddedPane = () => {
    if (!embedTarget) return null;

    // Caso 1: PDF directo -> Visor PDF sin sandbox bloqueador + conmutador a Google Docs Viewer
    if (embedCapability === 'pdf_direct' || (hasPdf && pdfEngine === 'google')) {
      const iframeSrc =
        pdfEngine === 'google' ? buildGoogleDocsPdfViewerUrl(embedTarget) : embedTarget;
      return (
        <div className="reader-embed-wrapper">
          <div className="reader-embed-toolbar">
            <div className="segmented-liquid mini">
              <button
                type="button"
                className={pdfEngine === 'directo' ? 'seg-btn active' : 'seg-btn'}
                onClick={() => setPdfEngine('directo')}
              >
                Visor PDF directo
              </button>
              <button
                type="button"
                className={pdfEngine === 'google' ? 'seg-btn active' : 'seg-btn'}
                onClick={() => setPdfEngine('google')}
              >
                Visor alternativo
              </button>
            </div>
            <div className="row-end">
              <button
                type="button"
                className="btn-glass-pill sm"
                onClick={() => openParallelWindow(embedTarget)}
              >
                <PanelRight size={13} /> Abrir al lado
              </button>
              <a
                href={embedTarget}
                target="_blank"
                rel="noreferrer"
                className="btn-glass-pill sm"
                style={{ textDecoration: 'none' }}
              >
                <ExternalLink size={13} /> Nueva pestaña
              </a>
            </div>
          </div>
          <iframe
            key={iframeSrc}
            src={iframeSrc}
            title={source.title}
            className="reader-iframe-full"
            referrerPolicy="no-referrer"
          />
        </div>
      );
    }

    // Caso 2: Sitio editorial que bloquea iframes (X-Frame-Options / CSP / HTTP) -> Tarjeta limpia sin pantalla rota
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
          <div className="glass-mini-card reader-blocked-card stack-md">
            <div className="reader-blocked-icon">
              <ShieldAlert size={24} />
            </div>
            <div>
              <span className="kicker-chip">Protección del sitio externo · {hostLabel}</span>
              <h4 style={{ fontSize: '1.08rem', marginTop: 6 }}>
                Esta revista pide abrirse en su propia ventana
              </h4>
              <p className="mini-card-body" style={{ marginTop: 6 }}>
                {isHttpOnly
                  ? 'El repositorio usa una dirección antigua (http://) que los navegadores bloquean dentro de un marco por seguridad.'
                  : 'Por política de seguridad de la editorial (X-Frame-Options), el navegador no permite mostrar esta página incrustada aquí.'}{' '}
                Ábrela justo al lado para leerla completa mientras creas tus fichas en Essais.
              </p>
            </div>

            <div className="reader-blocked-actions">
              <button
                type="button"
                className="btn-liquid-primary"
                onClick={() => openParallelWindow(embedTarget)}
              >
                <PanelRight size={15} /> Abrir lectura en ventana paralela
              </button>
              <a
                href={embedTarget}
                target="_blank"
                rel="noreferrer"
                className="btn-glass-pill"
                style={{ textDecoration: 'none' }}
              >
                <ExternalLink size={15} /> Abrir en nueva pestaña
              </a>
              {hasPdf && (
                <button
                  type="button"
                  className="btn-glass-pill"
                  onClick={() => setPdfEngine('google')}
                >
                  <FileText size={15} /> Ver PDF en visor alternativo
                </button>
              )}
            </div>

            <button
              type="button"
              className="btn-text"
              style={{ alignSelf: 'center', fontSize: '0.76rem' }}
              onClick={() => setForceEmbed(true)}
            >
              Intentar mostrar dentro del marco de todos modos
            </button>
          </div>
        </div>
      );
    }

    // Caso 3: Sitio compatible o forzado manualmente -> iframe sin sandbox restrictivo + barra de rescate rápida
    return (
      <div className="reader-embed-wrapper">
        <div className="reader-embed-toolbar">
          <span className="muted-xs">
            ¿La página rechazó la conexión? Ábrela al lado sin cerrar tu ficha:
          </span>
          <div className="row-end">
            <button
              type="button"
              className="btn-glass-pill sm"
              onClick={() => openParallelWindow(embedTarget)}
            >
              <PanelRight size={13} /> Ventana al lado
            </button>
            <a
              href={embedTarget}
              target="_blank"
              rel="noreferrer"
              className="btn-glass-pill sm"
              style={{ textDecoration: 'none' }}
            >
              <ExternalLink size={13} /> Nueva pestaña
            </a>
          </div>
        </div>
        <iframe
          src={embedTarget}
          title={source.title}
          className="reader-iframe-full"
          referrerPolicy="no-referrer"
        />
      </div>
    );
  };

  return (
    <div className="reader-backdrop" role="dialog" aria-modal="true" aria-label="Sala de lectura">
      <div className="reader-liquid-modal">
        <header className="reader-liquid-header">
          <div>
            <span className="kicker-chip">Sala de Lectura Segura</span>
            <h3>{source.title}</h3>
            <p className="muted-xs">
              {refParts.authorsAndYear} {refParts.venueItalic && <em>{refParts.venueItalic}</em>}
            </p>
          </div>
          <div className="row-end">
            {onQuickCite && (
              <button
                type="button"
                className="btn-glass-pill sm"
                onClick={() => onQuickCite(source, 'narrativa')}
              >
                Citar: {formatNarrativeCitation(source)}
              </button>
            )}
            <button type="button" className="btn-icon-glass" onClick={onClose} aria-label="Cerrar">
              <X size={18} />
            </button>
          </div>
        </header>

        <div className="reader-liquid-body">
          <section className="reader-doc-col">
            <div className="reader-tabs-bar">
              <button
                type="button"
                className={viewTab === 'lectura' ? 'seg-btn active' : 'seg-btn'}
                onClick={() => setViewTab('lectura')}
              >
                <BookOpen size={14} />{' '}
                {source.sourceType === 'encyclopedia'
                  ? 'Artículo completo para subrayar'
                  : 'Texto para subrayar'}
              </button>
              {embedTarget && (
                <button
                  type="button"
                  className={viewTab === 'visor_web' ? 'seg-btn active' : 'seg-btn'}
                  onClick={() => setViewTab('visor_web')}
                >
                  <FileText size={14} /> {hasPdf ? 'Visor PDF' : 'Fuente original'}
                </button>
              )}
              {embedTarget && (
                <button
                  type="button"
                  className="ext-pill-link btn-text"
                  onClick={() => openParallelWindow(embedTarget)}
                  title="Abre el artículo en una ventana al lado de Essais"
                >
                  <PanelRight size={13} /> Abrir al lado
                </button>
              )}
            </div>

            {viewTab === 'lectura' ? (
              <div className="reader-prose-scroll" onMouseUp={handleCaptureSelection}>
                <div className="context-tip-pill">
                  <Highlighter size={15} />
                  <span>
                    Selecciona con el cursor cualquier oración interesante y aparecerá automáticamente lista en tu ficha de la derecha.
                  </span>
                </div>

                {loadingWiki && (
                  <SkeletonList count={2} compact label="Cargando artículo completo" />
                )}

                {renderReadableText()}

                {existingCards.length > 0 && (
                  <div className="stack-sm">
                    <span className="mini-heading">
                      Fichas ya guardadas de esta lectura ({existingCards.length})
                    </span>
                    {existingCards.map((c) => (
                      <div key={c.id} className="glass-mini-card">
                        <strong>{c.title}</strong>
                        <p className="mini-card-body">{c.content}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              renderEmbeddedPane()
            )}
          </section>

          <aside className="reader-ficha-col">
            <h4>Guardar hallazgo en una Ficha</h4>
            <p className="muted-xs">
              Así tendrás tus ideas ordenadas y Essais pondrá la cita APA por ti automáticamente.
            </p>

            <div className="segmented-liquid compact">
              <button
                type="button"
                className={cardKind === 'parafrasis' ? 'seg-btn active' : 'seg-btn'}
                onClick={() => setCardKind('parafrasis')}
              >
                Paráfrasis (con mis palabras)
              </button>
              <button
                type="button"
                className={cardKind === 'cita_textual' ? 'seg-btn active' : 'seg-btn'}
                onClick={() => {
                  setCardKind('cita_textual');
                  if (excerpt && !content) setContent(`«${excerpt}»`);
                }}
              >
                Cita textual (frase exacta)
              </button>
            </div>

            <div className="context-tip-pill mint">
              <span>
                {source.sourceType === 'encyclopedia'
                  ? 'Entrada enciclopédica: úsala para entender el panorama general del tema; respalda tus argumentos principales con artículos arbitrados.'
                  : cardKind === 'parafrasis'
                    ? 'Explicar lo que entendiste con tus palabras (paráfrasis) hace que el ensayo suene a ti y evita copiar.'
                    : 'Usa frase exacta solo cuando las palabras originales del autor sean muy importantes.'}
              </span>
            </div>

            <form onSubmit={handleSaveCard} className="stack-sm">
              {excerpt && (
                <div className="excerpt-preview-glass">
                  <small>Frase subrayada:</small>
                  <p>«{excerpt}»</p>
                </div>
              )}

              <label className="clean-field">
                <span>Nombre corto de la ficha</span>
                <input
                  type="text"
                  placeholder="Ej. Beneficio del juego en equipo"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </label>

              <label className="clean-field">
                <span>
                  {cardKind === 'parafrasis'
                    ? '¿Qué entendiste tú con tus palabras? *'
                    : 'Frase literal entre comillas *'}
                </span>
                <textarea
                  rows={4}
                  required
                  placeholder={
                    cardKind === 'parafrasis'
                      ? `Ej. Según ${formatNarrativeCitation(source)}, cuando colaboramos...`
                      : '«Subraya una frase a la izquierda o escríbela aquí...»'
                  }
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                />
              </label>

              {cardKind === 'cita_textual' && quoteWords > 0 && (
                <div className="quote-helper-chip">
                  {isBlockQuote(content)
                    ? `${quoteWords} palabras · Cita larga (40+): Essais le pondrá sangría especial APA.`
                    : `${quoteWords} palabras · Cita corta: irá entre comillas dentro de tu párrafo.`}
                </div>
              )}

              <div className="two-col-tight">
                <label className="clean-field">
                  <span>Página (opcional)</span>
                  <input
                    type="text"
                    placeholder="Ej. p. 72"
                    value={locator}
                    onChange={(e) => setLocator(e.target.value)}
                  />
                </label>

                <label className="clean-field">
                  <span>¿Qué aporta?</span>
                  <select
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

              <button type="submit" className="btn-liquid-primary full-w">
                <Plus size={16} /> Guardar ficha
              </button>

              {savedNotice && <div className="toast-ok-pill">¡Ficha guardada con éxito!</div>}
            </form>
          </aside>
        </div>
      </div>
    </div>
  );
};
