import React, { useState } from 'react';
import {
  BookmarkCheck,
  BookmarkPlus,
  BookOpen,
  Compass,
  Edit3,
  Layers,
  Link2,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  type CatalogMode,
  type LanguageFilter,
  lookupSourceByDoi,
  searchCuratedAcademicSources,
} from '../core/academicSearch.ts';
import { formatShortSourceBadge } from '../core/apa.ts';
import type { AcademicSource, FacetKind, SourceStance, StudioCard } from '../core/types.ts';
import { EmptyState, ErrorState, SkeletonList } from './ui/StateViews.tsx';

interface ResearchPanelProps {
  layout: 'stage' | 'drawer';
  sources: AcademicSource[];
  cards: StudioCard[];
  usedSourceIds: string[];
  onSaveSource: (source: AcademicSource) => void;
  onRemoveSource: (sourceId: string) => void;
  onOpenReader: (source: AcademicSource) => void;
  onQuickCite?: (source: AcademicSource, style: 'narrativa' | 'parentetica') => void;
  onCreateCard: (card: Omit<StudioCard, 'id'>) => void;
  onUpdateCard?: (card: StudioCard) => void;
  onInsertCardIntoActive?: (card: StudioCard) => void;
  onDeleteCard: (cardId: string) => void;
}

export const ResearchPanel: React.FC<ResearchPanelProps> = ({
  layout,
  sources,
  cards,
  usedSourceIds,
  onSaveSource,
  onRemoveSource,
  onOpenReader,
  onQuickCite,
  onCreateCard,
  onUpdateCard,
  onInsertCardIntoActive,
  onDeleteCard,
}) => {
  const [drawerTab, setDrawerTab] = useState<'fichas' | 'fuentes'>('fichas');
  const [sourceMode, setSourceMode] = useState<'indirecta' | 'directa'>('indirecta');
  const [catalogMode, setCatalogMode] = useState<CatalogMode>('academico');
  const [query, setQuery] = useState('');
  const [lang, setLang] = useState<LanguageFilter>('es');
  const [results, setResults] = useState<AcademicSource[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Importar por DOI
  const [showDoiBox, setShowDoiBox] = useState(false);
  const [doiInput, setDoiInput] = useState('');
  const [doiLoading, setDoiLoading] = useState(false);

  // Filtro de fichas y edición inline
  const [cardFilter, setCardFilter] = useState('');
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editLocator, setEditLocator] = useState('');

  // Fuente directa
  const [directKind, setDirectKind] = useState<'ejemplo' | 'vivencia' | 'intuicion'>('ejemplo');
  const [directTitle, setDirectTitle] = useState('');
  const [directContent, setDirectContent] = useState('');
  const [directGroup, setDirectGroup] = useState<FacetKind>('ejemplo_ilustrativo');

  // Libro impreso
  const [showBookForm, setShowBookForm] = useState(false);
  const [bookTitle, setBookTitle] = useState('');
  const [bookFamily, setBookFamily] = useState('');
  const [bookGiven, setBookGiven] = useState('');
  const [bookYear, setBookYear] = useState('2024');
  const [bookVenue, setBookVenue] = useState('');

  const savedIds = new Set(sources.map((s) => s.id));
  const usedSet = new Set(usedSourceIds);
  const sourceMap = new Map(sources.map((s) => [s.id, s]));

  const [searchedOnce, setSearchedOnce] = useState(false);

  const runSearch = async () => {
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    setSearchedOnce(true);
    try {
      const found = await searchCuratedAcademicSources(query, lang, true, catalogMode);
      setResults(found);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos conectar con los catálogos.');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    await runSearch();
  };

  const handleDoiImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doiInput.trim()) return;
    setDoiLoading(true);
    setError(null);
    try {
      const src = await lookupSourceByDoi(doiInput);
      onSaveSource(src);
      setDoiInput('');
      setShowDoiBox(false);
      onOpenReader(src);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos importar ese DOI.');
    } finally {
      setDoiLoading(false);
    }
  };

  const handleAddDirectCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!directContent.trim()) return;
    onCreateCard({
      kind: 'semilla_propia',
      seedType: directKind,
      title: directTitle.trim() || 'Observación / Fuente directa',
      content: directContent.trim(),
      stance: 'respaldo' as SourceStance,
      group: directGroup,
    });
    setDirectTitle('');
    setDirectContent('');
  };

  const handleAddManualBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookTitle.trim() || !bookFamily.trim()) return;
    onSaveSource({
      id: `manual-${Date.now()}`,
      title: bookTitle.trim(),
      authors: [{ given: bookGiven.trim(), family: bookFamily.trim() }],
      year: Number(bookYear) || null,
      venue: bookVenue.trim() || 'Libro impreso',
      sourceType: 'book',
      origin: 'indirecta',
    });
    setBookTitle('');
    setBookFamily('');
    setBookGiven('');
    setBookVenue('');
    setShowBookForm(false);
  };

  const startEditCard = (card: StudioCard) => {
    setEditingCardId(card.id);
    setEditTitle(card.title);
    setEditContent(card.content);
    setEditLocator(card.locator || '');
  };

  const saveEditCard = (card: StudioCard) => {
    if (!onUpdateCard || !editContent.trim()) return;
    onUpdateCard({
      ...card,
      title: editTitle.trim() || card.title,
      content: editContent.trim(),
      locator: editLocator.trim() || undefined,
    });
    setEditingCardId(null);
  };

  const filteredCards = cardFilter.trim()
    ? cards.filter(
        (c) =>
          c.title.toLowerCase().includes(cardFilter.toLowerCase()) ||
          c.content.toLowerCase().includes(cardFilter.toLowerCase())
      )
    : cards;

  const renderFichaCard = (card: StudioCard, allowInsert: boolean) => {
    const src = card.sourceId ? sourceMap.get(card.sourceId) : undefined;
    const isEditing = editingCardId === card.id;

    if (isEditing) {
      return (
        <div key={card.id} className="glass-inset-form">
          <input
            type="text"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            placeholder="Título de la ficha"
          />
          <textarea
            rows={3}
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
          />
          {card.sourceId && (
            <input
              type="text"
              value={editLocator}
              onChange={(e) => setEditLocator(e.target.value)}
              placeholder="Página o párrafo (ej. p. 14)"
            />
          )}
          <div className="row-end">
            <button type="button" className="btn-text" onClick={() => setEditingCardId(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn-liquid-primary sm"
              onClick={() => saveEditCard(card)}
            >
              Guardar cambios
            </button>
          </div>
        </div>
      );
    }

    return (
      <article
        key={card.id}
        className={`glass-mini-card ficha-card kind-${card.kind}`}
        draggable={allowInsert}
        onDragStart={(e) => {
          e.dataTransfer.setData('application/x-essais-card', card.id);
          e.dataTransfer.effectAllowed = 'copy';
        }}
      >
        <div className="row-between">
          <span className={`soft-tag tag-${card.kind}`}>
            {card.kind === 'parafrasis'
              ? 'Paráfrasis'
              : card.kind === 'cita_textual'
                ? 'Cita textual'
                : 'Fuente directa'}
          </span>
          {src && (
            <span className="apa-mini-chip" title={`${formatShortSourceBadge(src)}${card.locator ? `, ${card.locator}` : ''}`}>
              {formatShortSourceBadge(src)}
              {card.locator ? `, ${card.locator}` : ''}
            </span>
          )}
        </div>
        <h4>{card.title}</h4>
        <p className="mini-card-body">{card.content}</p>
        <div className="mini-card-actions">
          {allowInsert && onInsertCardIntoActive && (
            <button
              type="button"
              className="btn-glass-pill sm"
              onClick={() => onInsertCardIntoActive(card)}
            >
              <Plus size={13} /> Insertar
            </button>
          )}
          {src && (
            <button
              type="button"
              className="btn-icon-glass"
              onClick={() => onOpenReader(src)}
              title="Abrir lectura"
            >
              <BookOpen size={13} />
            </button>
          )}
          {onUpdateCard && (
            <button
              type="button"
              className="btn-icon-glass"
              onClick={() => startEditCard(card)}
              title="Editar ficha"
            >
              <Edit3 size={13} />
            </button>
          )}
          <button
            type="button"
            className="btn-icon-glass danger"
            onClick={() => onDeleteCard(card.id)}
            title="Borrar ficha"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </article>
    );
  };

  if (layout === 'stage') {
    return (
      <div className="stage2-grid">
        <div className="glass-card card-pad stack-md">
          <div className="segmented-liquid">
            <button
              type="button"
              className={sourceMode === 'indirecta' ? 'seg-btn active' : 'seg-btn'}
              onClick={() => setSourceMode('indirecta')}
            >
              <Search size={14} /> Fuentes indirectas (Artículos y enciclopedia)
            </button>
            <button
              type="button"
              className={sourceMode === 'directa' ? 'seg-btn active' : 'seg-btn'}
              onClick={() => setSourceMode('directa')}
            >
              <Sparkles size={14} /> Fuentes directas (Experiencias y testimonios)
            </button>
          </div>

          {sourceMode === 'indirecta' ? (
            <div className="stack-md">
              <div className="row-between wrap-row">
                <div className="lang-mini-group">
                  <button
                    type="button"
                    className={catalogMode === 'academico' ? 'lang-chip active' : 'lang-chip'}
                    onClick={() => setCatalogMode('academico')}
                  >
                    Artículos arbitrados
                  </button>
                  <button
                    type="button"
                    className={catalogMode === 'enciclopedia' ? 'lang-chip active' : 'lang-chip'}
                    onClick={() => setCatalogMode('enciclopedia')}
                  >
                    Enciclopedia base
                  </button>
                  <button
                    type="button"
                    className={catalogMode === 'todo' ? 'lang-chip active' : 'lang-chip'}
                    onClick={() => setCatalogMode('todo')}
                  >
                    Todo el catálogo
                  </button>
                </div>

                <button
                  type="button"
                  className="btn-glass-pill sm"
                  onClick={() => setShowDoiBox((v) => !v)}
                >
                  <Link2 size={13} /> Pegar DOI
                </button>
              </div>

              {showDoiBox && (
                <form className="glass-inset-form" onSubmit={handleDoiImport}>
                  <span className="mini-heading">Importar artículo directamente por su DOI</span>
                  <div className="two-col-tight">
                    <input
                      type="text"
                      placeholder="Ej. 10.1037/a0034857"
                      value={doiInput}
                      onChange={(e) => setDoiInput(e.target.value)}
                    />
                    <button type="submit" className="btn-liquid-primary sm" disabled={doiLoading}>
                      {doiLoading ? 'Buscando...' : 'Importar'}
                    </button>
                  </div>
                </form>
              )}

              <div className="context-tip-pill">
                <Compass size={15} />
                <span>
                  {catalogMode === 'enciclopedia'
                    ? 'Enciclopedia abierta: útil para entender un tema nuevo rápidamente. Respalda tus argumentos principales con artículos arbitrados.'
                    : 'Catálogo académico abierto (OpenAlex + DOAJ + Crossref): solo artículos y libros reales verificados.'}
                </span>
              </div>

              <form className="search-bar-liquid" onSubmit={handleSearch}>
                <Search size={16} className="search-ico" />
                <input
                  type="search"
                  placeholder="Busca tu tema: videojuegos, reciclaje, redes sociales..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <div className="lang-mini-group">
                  {(['es', 'all', 'en'] as LanguageFilter[]).map((l) => (
                    <button
                      key={l}
                      type="button"
                      className={lang === l ? 'lang-chip active' : 'lang-chip'}
                      onClick={() => setLang(l)}
                    >
                      {l === 'es' ? 'ES' : l === 'en' ? 'EN' : 'ES+EN'}
                    </button>
                  ))}
                </div>
                <button type="submit" className="btn-liquid-primary sm" disabled={loading}>
                  {loading ? 'Buscando...' : 'Buscar'}
                </button>
              </form>

              {loading && <SkeletonList count={3} label="Buscando fuentes académicas" />}
              {!loading && error && (
                <ErrorState
                  title="Error al consultar el catálogo"
                  message={error}
                  onRetry={runSearch}
                  retryLabel="Reintentar búsqueda"
                />
              )}
              {!loading && !error && searchedOnce && results.length === 0 && (
                <EmptyState
                  icon={<Search size={18} />}
                  title="Sin resultados para esta consulta"
                  description="Prueba con palabras clave más cortas o cambia el idioma a ES+EN."
                  actionLabel="Cambiar a ES+EN y buscar"
                  onAction={() => {
                    setLang('all');
                    setTimeout(() => runSearch(), 20);
                  }}
                />
              )}

              {!loading && results.length > 0 && (
                <div className="results-scroll-area">
                  {results.map((item) => {
                    const saved = savedIds.has(item.id);
                    return (
                      <article key={item.id} className="glass-mini-card">
                        <div className="row-between">
                          <span className="apa-mini-chip">{formatShortSourceBadge(item)}</span>
                          <span
                            className={
                              item.sourceType === 'encyclopedia'
                                ? 'soft-tag tag-cita_textual'
                                : 'soft-tag tag-semilla_propia'
                            }
                          >
                            {item.sourceType === 'encyclopedia'
                              ? 'Enciclopedia'
                              : item.pdfUrl
                                ? 'PDF Abierto'
                                : 'Acceso Abierto'}
                          </span>
                        </div>
                        <h4>{item.title}</h4>
                        <span className="venue-sub">{item.venue}</span>
                        {item.abstract && (
                          <p className="mini-card-body">
                            {item.abstract.slice(0, 175)}
                            {item.abstract.length > 175 ? '…' : ''}
                          </p>
                        )}
                        <div className="mini-card-actions">
                          <button
                            type="button"
                            className="btn-liquid-primary sm"
                            onClick={() => {
                              if (!saved) onSaveSource(item);
                              onOpenReader(item);
                            }}
                          >
                            <BookOpen size={13} /> Leer y crear ficha
                          </button>
                          <button
                            type="button"
                            className="btn-glass-pill sm"
                            onClick={() => !saved && onSaveSource(item)}
                          >
                            {saved ? <BookmarkCheck size={13} /> : <BookmarkPlus size={13} />}
                            {saved ? 'Guardada' : 'Guardar'}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              <div className="saved-books-bar">
                <div className="row-between">
                  <span className="mini-heading">Lecturas guardadas ({sources.length})</span>
                  <button
                    type="button"
                    className="btn-glass-pill sm"
                    onClick={() => setShowBookForm((v) => !v)}
                  >
                    <Plus size={13} /> Agregar libro de papel
                  </button>
                </div>

                {showBookForm && (
                  <form className="glass-inset-form" onSubmit={handleAddManualBook}>
                    <input
                      type="text"
                      required
                      placeholder="Título del libro *"
                      value={bookTitle}
                      onChange={(e) => setBookTitle(e.target.value)}
                    />
                    <div className="two-col-tight">
                      <input
                        type="text"
                        required
                        placeholder="Apellido del autor *"
                        value={bookFamily}
                        onChange={(e) => setBookFamily(e.target.value)}
                      />
                      <input
                        type="text"
                        placeholder="Nombre"
                        value={bookGiven}
                        onChange={(e) => setBookGiven(e.target.value)}
                      />
                    </div>
                    <div className="two-col-tight">
                      <input
                        type="number"
                        placeholder="Año"
                        value={bookYear}
                        onChange={(e) => setBookYear(e.target.value)}
                      />
                      <input
                        type="text"
                        placeholder="Editorial"
                        value={bookVenue}
                        onChange={(e) => setBookVenue(e.target.value)}
                      />
                    </div>
                    <div className="row-end">
                      <button type="button" className="btn-text" onClick={() => setShowBookForm(false)}>
                        Cancelar
                      </button>
                      <button type="submit" className="btn-liquid-primary sm">
                        Guardar libro
                      </button>
                    </div>
                  </form>
                )}

                <div className="stack-sm">
                  {sources.map((src) => (
                    <div key={src.id} className="saved-source-pill-row">
                      <div className="saved-source-text">
                        <strong>{src.title}</strong>
                        <span>
                          {formatShortSourceBadge(src)} · {src.venue}
                        </span>
                      </div>
                      <div className="row-end">
                        <button
                          type="button"
                          className="btn-glass-pill sm"
                          onClick={() => onOpenReader(src)}
                        >
                          <BookOpen size={13} /> Leer / Fichar
                        </button>
                        <button
                          type="button"
                          className="btn-icon-glass danger"
                          onClick={() => onRemoveSource(src.id)}
                          title="Quitar fuente"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <form className="stack-md" onSubmit={handleAddDirectCard}>
              <div className="context-tip-pill mint">
                <Sparkles size={15} />
                <span>
                  <strong>Fuentes directas:</strong> Testimonios, entrevistas, experiencias propias o ejemplos reales que observaste.
                </span>
              </div>

              <div className="two-col-tight">
                <label className="clean-field">
                  <span>Tipo de fuente directa</span>
                  <select
                    value={directKind}
                    onChange={(e) => setDirectKind(e.target.value as 'ejemplo' | 'vivencia' | 'intuicion')}
                  >
                    <option value="ejemplo">Ejemplo de la vida real</option>
                    <option value="vivencia">Testimonio, entrevista o vivencia</option>
                    <option value="intuicion">Obra, libro o juego observado</option>
                  </select>
                </label>

                <label className="clean-field">
                  <span>¿Dónde te servirá mejor?</span>
                  <select
                    value={directGroup}
                    onChange={(e) => setDirectGroup(e.target.value as FacetKind)}
                  >
                    <option value="ejemplo_ilustrativo">Como ejemplo claro</option>
                    <option value="juicio_propio">Para apoyar mi postura</option>
                    <option value="digresion_reflexiva">Como dato curioso</option>
                  </select>
                </label>
              </div>

              <label className="clean-field">
                <span>Nombre corto de tu ficha</span>
                <input
                  type="text"
                  placeholder="Ej. Entrevista a mi maestra o la historia con mi amigo..."
                  value={directTitle}
                  onChange={(e) => setDirectTitle(e.target.value)}
                />
              </label>

              <label className="clean-field">
                <span>Cuéntalo con claridad *</span>
                <textarea
                  rows={4}
                  required
                  placeholder="Describe lo que observaste, viviste o te contaron..."
                  value={directContent}
                  onChange={(e) => setDirectContent(e.target.value)}
                />
              </label>

              <button type="submit" className="btn-liquid-primary">
                <Plus size={16} /> Guardar ficha directa
              </button>
            </form>
          )}
        </div>

        <aside className="glass-card card-pad stack-md">
          <div className="row-between">
            <div>
              <span className="kicker-chip">Tu colección de hallazgos</span>
              <h3 className="card-h3">Fichas guardadas ({cards.length})</h3>
            </div>
          </div>

          {cards.length > 2 && (
            <input
              type="search"
              placeholder="Filtrar fichas..."
              value={cardFilter}
              onChange={(e) => setCardFilter(e.target.value)}
            />
          )}

          {filteredCards.length === 0 ? (
            <EmptyState
              icon={<Layers size={18} />}
              title={cards.length === 0 ? 'Aún no tienes fichas' : 'Sin coincidencias'}
              description={
                cards.length === 0
                  ? 'Abre una lectura a la izquierda o registra un ejemplo real para empezar tu fichero.'
                  : 'Ninguna ficha coincide con tu búsqueda actual.'
              }
              actionLabel={cards.length === 0 ? 'Registrar ejemplo real' : 'Limpiar filtro'}
              onAction={() => {
                if (cards.length === 0) setSourceMode('directa');
                else setCardFilter('');
              }}
            />
          ) : (
            <div className="stack-sm">{filteredCards.map((c) => renderFichaCard(c, false))}</div>
          )}
        </aside>
      </div>
    );
  }

  return (
    <aside className="glass-side-drawer">
      <div className="segmented-liquid compact">
        <button
          type="button"
          className={drawerTab === 'fichas' ? 'seg-btn active' : 'seg-btn'}
          onClick={() => setDrawerTab('fichas')}
        >
          <Layers size={13} /> Mis Fichas ({cards.length})
        </button>
        <button
          type="button"
          className={drawerTab === 'fuentes' ? 'seg-btn active' : 'seg-btn'}
          onClick={() => setDrawerTab('fuentes')}
        >
          <BookOpen size={13} /> Lecturas ({sources.length})
        </button>
      </div>

      <div className="drawer-scroll-inner">
        {drawerTab === 'fichas' ? (
          cards.length === 0 ? (
            <EmptyState
              icon={<Layers size={18} />}
              title="Sin fichas todavía"
              description="Crea tus fichas en la Etapa II (Fuentes) para arrastrarlas o insertarlas aquí."
            />
          ) : (
            <div className="stack-sm">
              <p className="muted-xs">Arrastra una ficha a un párrafo o pulsa «Insertar».</p>
              {cards.map((c) => renderFichaCard(c, true))}
            </div>
          )
        ) : (
          <div className="stack-sm">
            {sources.map((src) => {
              const isUsed = usedSet.has(src.id);
              return (
                <article key={src.id} className="glass-mini-card">
                  <div className="row-between">
                    <span className="apa-mini-chip">{formatShortSourceBadge(src)}</span>
                    <span className={isUsed ? 'soft-tag tag-semilla_propia' : 'soft-tag'}>
                      {isUsed ? 'Citada' : 'Sin usar'}
                    </span>
                  </div>
                  <h4>{src.title}</h4>
                  <div className="mini-card-actions">
                    <button
                      type="button"
                      className="btn-glass-pill sm"
                      onClick={() => onOpenReader(src)}
                    >
                      <BookOpen size={13} /> Leer
                    </button>
                    {onQuickCite && (
                      <button
                        type="button"
                        className="btn-glass-pill sm"
                        onClick={() => onQuickCite(src, 'narrativa')}
                      >
                        + Citar APA
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
};
