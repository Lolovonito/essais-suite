import React, { useState } from 'react';
import { BookOpen, ExternalLink, FileText, Highlighter, Plus, X } from 'lucide-react';
import { countWords, formatApaReference, formatNarrativeCitation, isBlockQuote } from '../core/apa';
import { AcademicSource, FacetKind, SourceStance, StudioCard } from '../core/types';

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
  const [cardKind, setCardKind] = useState<'parafrasis' | 'cita_textual'>('parafrasis');
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [title, setTitle] = useState('');
  const [locator, setLocator] = useState('');
  const [stance, setStance] = useState<SourceStance>('respaldo');
  const [group, setGroup] = useState<FacetKind>('confrontacion_autores');
  const [savedNotice, setSavedNotice] = useState(false);

  const refParts = formatApaReference(source);
  const embedTarget = source.pdfUrl || source.openAccessUrl;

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

  return (
    <div className="reader-backdrop" role="dialog" aria-modal="true" aria-label="Sala de lectura">
      <div className="reader-liquid-modal">
        <header className="reader-liquid-header">
          <div>
            <span className="kicker-chip">📖 Sala de Lectura Segura</span>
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
                <BookOpen size={14} /> Texto para subrayar
              </button>
              {embedTarget && (
                <button
                  type="button"
                  className={viewTab === 'visor_web' ? 'seg-btn active' : 'seg-btn'}
                  onClick={() => setViewTab('visor_web')}
                >
                  <FileText size={14} /> Artículo completo
                </button>
              )}
              {embedTarget && (
                <a href={embedTarget} target="_blank" rel="noreferrer" className="ext-pill-link">
                  Abrir enlace <ExternalLink size={12} />
                </a>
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

                <p className="reader-abstract-lg">
                  {source.abstract ||
                    'Esta obra cuenta con metadatos académicos listos para citarse en formato APA 7. Abre la pestaña «Artículo completo» si tiene acceso abierto.'}
                </p>

                {existingCards.length > 0 && (
                  <div className="stack-sm">
                    <span className="mini-heading">Fichas ya guardadas de esta lectura ({existingCards.length})</span>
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
              <iframe
                src={embedTarget}
                title={source.title}
                className="reader-iframe-full"
                sandbox="allow-scripts allow-same-origin allow-popups"
              />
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
                ✨ Con mis palabras
              </button>
              <button
                type="button"
                className={cardKind === 'cita_textual' ? 'seg-btn active' : 'seg-btn'}
                onClick={() => {
                  setCardKind('cita_textual');
                  if (excerpt && !content) setContent(`«${excerpt}»`);
                }}
              >
                ❝ Frase exacta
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
