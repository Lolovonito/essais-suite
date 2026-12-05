import React, { useEffect, useRef, useState } from 'react';
import {
  BookmarkCheck,
  BookmarkPlus,
  BookOpen,
  Compass,
  Download,
  Edit3,
  Feather,
  Globe,
  GripVertical,
  Layers,
  Link2,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  type CatalogMode,
  type LanguageFilter,
  lookupSourceByDoi,
  searchCuratedWithMeta,
} from '../core/academicSearch.ts';
import {
  detectAndParseBibliography,
  downloadBibliographyFile,
  mergeImportedSources,
} from '../services/apa/bibliographyExchange.ts';
import {
  getConfiguredReaderProxyUrl,
  isTauriEnvironment,
  setConfiguredReaderProxyUrl,
} from '../services/reader/hybridFetcher.ts';
import { classifyQuery } from '../services/search/searchEngine.ts';
import { getDocumentProfile, resolveDocumentRoles } from '../config/documentProfiles.ts';
import { formatShortSourceBadge } from '../core/apa.ts';
import type {
  AcademicSource,
  AdvisorGuidelines,
  DocumentKind,
  FacetKind,
  SourceStance,
  StudioCard,
} from '../core/types.ts';
import { EmptyState, ErrorState, SkeletonList } from './ui/StateViews.tsx';

interface ResearchPanelProps {
  layout: 'stage' | 'drawer';
  documentType?: DocumentKind;
  projectTitle?: string;
  advisorGuidelines?: AdvisorGuidelines;
  sources: AcademicSource[];
  cards: StudioCard[];
  usedSourceIds: string[];
  bibImportTrigger?: number;
  onSaveSource: (source: AcademicSource) => void;
  onImportSources?: (sources: AcademicSource[], summary: { addedCount: number; skippedCount: number; format: 'bib' | 'ris' }) => void;
  onRemoveSource: (sourceId: string) => void;
  onOpenReader: (source: AcademicSource) => void;
  onQuickCite?: (source: AcademicSource, style: 'narrativa' | 'parentetica') => void;
  onCreateCard: (card: Omit<StudioCard, 'id'>) => void;
  onUpdateCard?: (card: StudioCard) => void;
  onInsertCardIntoActive?: (card: StudioCard) => void;
  onDeleteCard: (cardId: string) => void;
  onNotify?: (msg: string, opts?: { tone?: 'info' | 'error' }) => void;
}

export const ResearchPanel: React.FC<ResearchPanelProps> = ({
  layout,
  documentType = 'ensayo',
  projectTitle,
  advisorGuidelines,
  sources,
  cards,
  usedSourceIds,
  bibImportTrigger,
  onSaveSource,
  onImportSources,
  onRemoveSource,
  onOpenReader,
  onQuickCite,
  onCreateCard,
  onUpdateCard,
  onInsertCardIntoActive,
  onDeleteCard,
  onNotify,
}) => {
  const docProfile = getDocumentProfile(documentType);
  const docRoles = resolveDocumentRoles(documentType, advisorGuidelines);
  const [drawerTab, setDrawerTab] = useState<'fichas' | 'fuentes'>('fichas');
  const [sourceMode, setSourceMode] = useState<'indirecta' | 'directa'>('indirecta');
  const [catalogMode, setCatalogMode] = useState<CatalogMode>('academico');
  const [query, setQuery] = useState('');
  const [lang, setLang] = useState<LanguageFilter>('es');
  const [results, setResults] = useState<AcademicSource[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showDoiBox, setShowDoiBox] = useState(false);
  const [doiInput, setDoiInput] = useState('');
  const [doiLoading, setDoiLoading] = useState(false);
  const [showProxyBox, setShowProxyBox] = useState(false);
  const [proxyInput, setProxyInput] = useState(() => getConfiguredReaderProxyUrl() ?? '');
  const [searchMeta, setSearchMeta] = useState<{
    fromCache: boolean;
    partialErrors: string[];
    queryType: 'doi' | 'url' | 'text';
  } | null>(null);

  const [cardFilter, setCardFilter] = useState('');
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editLocator, setEditLocator] = useState('');

  const [directKind, setDirectKind] = useState<'ejemplo' | 'vivencia' | 'intuicion'>('ejemplo');
  const [directTitle, setDirectTitle] = useState('');
  const [directContent, setDirectContent] = useState('');
  const [directGroup, setDirectGroup] = useState<FacetKind>('ejemplo_ilustrativo');

  const [showBookForm, setShowBookForm] = useState(false);
  const [bookTitle, setBookTitle] = useState('');
  const [bookFamily, setBookFamily] = useState('');
  const [bookGiven, setBookGiven] = useState('');
  const [bookYear, setBookYear] = useState('2024');
  const [bookVenue, setBookVenue] = useState('');
  const [bibImportSummary, setBibImportSummary] = useState<string | null>(null);
  const bibFileInputRef = useRef<HTMLInputElement | null>(null);
  const lastBibTriggerRef = useRef<number>(bibImportTrigger ?? 0);

  useEffect(() => {
    if (
      layout === 'stage' &&
      bibImportTrigger &&
      bibImportTrigger !== lastBibTriggerRef.current
    ) {
      lastBibTriggerRef.current = bibImportTrigger;
      setSourceMode('indirecta');
      window.setTimeout(() => bibFileInputRef.current?.click(), 40);
    }
  }, [bibImportTrigger, layout]);

  const handleBibRisFileSelected = async (file: File) => {
    try {
      const raw = await file.text();
      const parsed = detectAndParseBibliography(raw, file.name);
      if (parsed.sources.length === 0) {
        const msg = `No se encontraron referencias válidas en «${file.name}». Verifica que sea .bib (BibTeX) o .ris (RIS).`;
        setBibImportSummary(msg);
        onNotify?.(msg, { tone: 'error' });
        return;
      }

      const { added, skippedDuplicates } = mergeImportedSources(sources, parsed.sources);
      if (onImportSources) {
        onImportSources(added, {
          addedCount: added.length,
          skippedCount: skippedDuplicates,
          format: parsed.format,
        });
      } else {
        for (const src of added) onSaveSource(src);
      }

      const fmtLabel = parsed.format === 'bib' ? 'BibTeX (.bib)' : 'RIS (.ris)';
      const summaryMsg =
        added.length > 0
          ? `Importación ${fmtLabel}: ${added.length} fuente(s) agregada(s)${
              skippedDuplicates > 0 ? ` y ${skippedDuplicates} duplicada(s) omitida(s)` : ''
            }.`
          : `Importación ${fmtLabel}: las ${skippedDuplicates} referencia(s) detectadas ya estaban guardadas.`;
      setBibImportSummary(summaryMsg);
      onNotify?.(summaryMsg);
    } catch {
      const msg = 'No pudimos leer el archivo bibliográfico seleccionado.';
      setBibImportSummary(msg);
      onNotify?.(msg, { tone: 'error' });
    }
  };

  const savedIds = new Set(sources.map((s) => s.id));
  const usedSet = new Set(usedSourceIds);
  const sourceMap = new Map(sources.map((s) => [s.id, s]));

  const [searchedOnce, setSearchedOnce] = useState(false);

  const runSearch = async (overrideLang?: LanguageFilter) => {
    if (!query.trim()) return;
    const effectiveLang = overrideLang ?? lang;
    setLoading(true);
    setError(null);
    setSearchedOnce(true);
    try {
      const detected = classifyQuery(query);
      if (detected.type === 'doi') {
        const direct = await lookupSourceByDoi(detected.value);
        setResults([direct]);
        setSearchMeta({ fromCache: false, partialErrors: [], queryType: 'doi' });
        return;
      }
      const meta = await searchCuratedWithMeta(query, effectiveLang, true, catalogMode);
      setResults(meta.results);
      setSearchMeta({
        fromCache: meta.fromCache,
        partialErrors: meta.partialErrors,
        queryType: meta.queryType,
      });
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
      title: directTitle.trim() || 'Observación directa',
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
        <div key={card.id} className="inset-form">
          <label className="clean-field">
            <span className="field-label">Título de la ficha</span>
            <input
              className="app-input"
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
            />
          </label>
          <label className="clean-field">
            <span className="field-label">Contenido</span>
            <textarea
              className="app-textarea"
              rows={3}
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
            />
          </label>
          {card.sourceId && (
            <label className="clean-field">
              <span className="field-label">Página o párrafo</span>
              <input
                className="app-input"
                type="text"
                value={editLocator}
                onChange={(e) => setEditLocator(e.target.value)}
                placeholder="Ej. p. 14"
              />
            </label>
          )}
          <div className="row-end">
            <button type="button" className="action-quiet" onClick={() => setEditingCardId(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="action-outline sm tone-accent"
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
        className={`item-entry ${allowInsert ? 'draggable' : ''}`}
        draggable={allowInsert}
        title={allowInsert ? 'Arrastra esta ficha a la hoja o pulsa Insertar' : undefined}
        onDragStart={(e) => {
          e.dataTransfer.setData('application/x-essais-card', card.id);
          e.dataTransfer.setData('text/x-essais-card', card.id);
          e.dataTransfer.effectAllowed = 'copy';
        }}
      >
        <div className="item-meta-row">
          <span className={`role-tag tag-${card.kind}`}>
            {card.kind === 'parafrasis'
              ? 'Paráfrasis'
              : card.kind === 'cita_textual'
                ? 'Cita textual'
                : 'Fuente directa'}
          </span>
          {allowInsert && (
            <GripVertical size={13} strokeWidth={1.5} className="drag-grip-icon" aria-hidden="true" />
          )}
          {src && (
            <span
              className="apa-badge"
              title={`${formatShortSourceBadge(src)}${card.locator ? `, ${card.locator}` : ''}`}
            >
              {formatShortSourceBadge(src)}
              {card.locator ? `, ${card.locator}` : ''}
            </span>
          )}
        </div>
        <h3 className="item-entry-title">{card.title}</h3>
        <p className="item-entry-body">{card.content}</p>
        <div className="item-actions">
          {allowInsert && onInsertCardIntoActive && (
            <button
              type="button"
              className="action-outline sm tone-accent"
              onClick={() => onInsertCardIntoActive(card)}
            >
              <Plus size={14} strokeWidth={1.5} aria-hidden="true" /> Insertar
            </button>
          )}
          {src && (
            <button
              type="button"
              className="icon-action sm"
              onClick={() => onOpenReader(src)}
              aria-label="Abrir lectura de esta ficha"
              title="Abrir lectura"
            >
              <BookOpen size={14} strokeWidth={1.5} aria-hidden="true" />
            </button>
          )}
          {onUpdateCard && (
            <button
              type="button"
              className="icon-action sm"
              onClick={() => startEditCard(card)}
              aria-label="Editar ficha"
              title="Editar ficha"
            >
              <Edit3 size={14} strokeWidth={1.5} aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            className="icon-action sm danger"
            onClick={() => onDeleteCard(card.id)}
            aria-label="Borrar ficha"
            title="Borrar ficha"
          >
            <Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      </article>
    );
  };

  if (layout === 'stage') {
    return (
      <div className="stage2-grid">
        <div className="surface-well stack-md">
          <div className="seg-group stretch" role="tablist" aria-label="Tipo de fuente">
            <button
              type="button"
              role="tab"
              aria-selected={sourceMode === 'indirecta'}
              className={sourceMode === 'indirecta' ? 'seg-tab active' : 'seg-tab'}
              onClick={() => setSourceMode('indirecta')}
            >
              <Search size={14} strokeWidth={1.5} aria-hidden="true" /> Artículos y enciclopedia
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sourceMode === 'directa'}
              className={sourceMode === 'directa' ? 'seg-tab active' : 'seg-tab'}
              onClick={() => setSourceMode('directa')}
            >
              <Feather size={14} strokeWidth={1.5} aria-hidden="true" /> {docProfile.stage2.directTabLabel}
            </button>
          </div>

          {sourceMode === 'indirecta' ? (
            <div className="stack-md">
              <div className="row-between wrap-row">
                <div className="chip-row" role="tablist" aria-label="Filtro de catálogo">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={catalogMode === 'academico'}
                    className={catalogMode === 'academico' ? 'chip-option active' : 'chip-option'}
                    onClick={() => setCatalogMode('academico')}
                  >
                    Arbitrados
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={catalogMode === 'enciclopedia'}
                    className={catalogMode === 'enciclopedia' ? 'chip-option active' : 'chip-option'}
                    onClick={() => setCatalogMode('enciclopedia')}
                  >
                    Enciclopedia
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={catalogMode === 'todo'}
                    className={catalogMode === 'todo' ? 'chip-option active' : 'chip-option'}
                    onClick={() => setCatalogMode('todo')}
                  >
                    Todo
                  </button>
                </div>

                <div className="row-actions-compact">
                  <button
                    type="button"
                    className="action-outline sm"
                    onClick={() => bibFileInputRef.current?.click()}
                  >
                    <Upload size={14} strokeWidth={1.5} aria-hidden="true" /> Importar .bib / .ris
                  </button>
                  <input
                    ref={bibFileInputRef}
                    type="file"
                    accept=".bib,.bibtex,.ris,text/plain"
                    className="sr-hidden"
                    aria-label="Importar archivo BibTeX (.bib) o RIS (.ris)"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleBibRisFileSelected(file);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    className="action-outline sm"
                    aria-expanded={showDoiBox}
                    onClick={() => setShowDoiBox((v) => !v)}
                  >
                    <Link2 size={14} strokeWidth={1.5} aria-hidden="true" /> Pegar DOI
                  </button>
                  {!isTauriEnvironment() && (
                    <button
                      type="button"
                      className="action-outline sm"
                      aria-expanded={showProxyBox}
                      onClick={() => setShowProxyBox((v) => !v)}
                    >
                      <Globe size={14} strokeWidth={1.5} aria-hidden="true" /> Proxy lector
                    </button>
                  )}
                </div>
              </div>

              {showProxyBox && !isTauriEnvironment() && (
                <form
                  className="inset-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    setConfiguredReaderProxyUrl(proxyInput);
                    setShowProxyBox(false);
                  }}
                >
                  <label className="clean-field">
                    <span className="field-label">
                      Endpoint proxy opcional para el visor Web/PWA (ej. https://tu-proxy/?url=)
                    </span>
                    <div className="two-col-tight">
                      <input
                        className="app-input"
                        type="url"
                        placeholder="https://proxy.ejemplo.org/?url="
                        value={proxyInput}
                        onChange={(e) => setProxyInput(e.target.value)}
                      />
                      <button type="submit" className="action-outline sm tone-accent">
                        Guardar proxy
                      </button>
                    </div>
                  </label>
                </form>
              )}

              {showDoiBox && (
                <form className="inset-form" onSubmit={handleDoiImport}>
                  <label className="clean-field">
                    <span className="field-label">Importar artículo por su DOI</span>
                    <div className="two-col-tight">
                      <input
                        className="app-input"
                        type="text"
                        placeholder="Ej. 10.1037/a0034857"
                        value={doiInput}
                        onChange={(e) => setDoiInput(e.target.value)}
                      />
                      <button type="submit" className="action-outline sm tone-accent" disabled={doiLoading}>
                        {doiLoading ? 'Buscando…' : 'Importar DOI'}
                      </button>
                    </div>
                  </label>
                </form>
              )}

              {bibImportSummary && (
                <div className="editorial-note tone-success" role="status">
                  <span>{bibImportSummary}</span>
                </div>
              )}

              <div className="editorial-note">
                <Compass size={16} strokeWidth={1.5} className="editorial-note-icon" aria-hidden="true" />
                <span>
                  {catalogMode === 'enciclopedia'
                    ? 'Enciclopedia abierta: útil para entender un tema nuevo rápidamente. Respalda tus argumentos principales con artículos arbitrados.'
                    : 'Catálogo académico abierto (OpenAlex, DOAJ y Crossref): solo artículos y libros reales verificados.'}
                </span>
              </div>

              <form className="search-bar" onSubmit={handleSearch}>
                <Search size={16} strokeWidth={1.5} className="search-ico" aria-hidden="true" />
                <input
                  className="search-field"
                  type="search"
                  aria-label="Buscar fuentes académicas"
                  placeholder="Busca un tema, pega un DOI (10.xxxx/…) o una URL…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <div className="lang-group" role="group" aria-label="Idioma de búsqueda">
                  {(['es', 'all', 'en'] as LanguageFilter[]).map((l) => (
                    <button
                      key={l}
                      type="button"
                      className={lang === l ? 'lang-chip active' : 'lang-chip'}
                      aria-pressed={lang === l}
                      onClick={() => setLang(l)}
                    >
                      {l === 'es' ? 'ES' : l === 'en' ? 'EN' : 'ES+EN'}
                    </button>
                  ))}
                </div>
                <button type="submit" className="btn-primary sm" disabled={loading}>
                  {loading ? 'Buscando…' : 'Buscar'}
                </button>
              </form>

              {loading && <SkeletonList count={3} label="Buscando fuentes académicas" />}
              {!loading && error && (
                <ErrorState
                  title="Error al consultar el catálogo"
                  message={error}
                  onRetry={() => runSearch()}
                  retryLabel="Reintentar búsqueda"
                />
              )}
              {!loading && !error && searchedOnce && results.length === 0 && (
                <EmptyState
                  icon={<Search size={20} strokeWidth={1.5} />}
                  title="Sin resultados para esta consulta"
                  description="Prueba con palabras clave más cortas o amplía el idioma a español e inglés."
                  actionLabel="Buscar en ES+EN"
                  onAction={() => {
                    setLang('all');
                    void runSearch('all');
                  }}
                />
              )}

              {!loading && results.length > 0 && (
                <>
                  {searchMeta && (searchMeta.fromCache || searchMeta.partialErrors.length > 0 || searchMeta.queryType !== 'text') && (
                    <div className="editorial-note">
                      <Compass size={16} strokeWidth={1.5} className="editorial-note-icon" aria-hidden="true" />
                      <span>
                        {searchMeta.queryType === 'doi'
                          ? 'DOI detectado y resuelto directamente. '
                          : searchMeta.queryType === 'url'
                            ? 'URL detectada en la consulta. '
                            : ''}
                        {searchMeta.fromCache
                          ? 'Resultados cargados desde caché local (24 h).'
                          : `Mostrando ${results.length} fuentes ordenadas por acceso abierto y completitud APA 7.`}
                        {searchMeta.partialErrors.length > 0
                          ? ` Sin respuesta de: ${searchMeta.partialErrors.join(', ')}.`
                          : ''}
                      </span>
                    </div>
                  )}
                <div className="results-scroll">
                  {results.map((item) => {
                    const saved = savedIds.has(item.id);
                    return (
                      <article key={item.id} className="item-entry">
                        <div className="row-between wrap-row">
                          <span className="apa-badge">{formatShortSourceBadge(item)}</span>
                          <span
                            className={
                              item.sourceType === 'encyclopedia'
                                ? 'role-tag tag-curiosity'
                                : 'role-tag tag-example'
                            }
                          >
                            {item.sourceType === 'encyclopedia'
                              ? 'Enciclopedia'
                              : item.pdfUrl
                                ? 'PDF abierto'
                                : 'Acceso abierto'}
                          </span>
                        </div>
                        <h3 className="item-entry-title">{item.title}</h3>
                        <span className="venue-sub">{item.venue}</span>
                        {item.abstract && (
                          <p className="item-entry-body">
                            {item.abstract.slice(0, 175)}
                            {item.abstract.length > 175 ? '…' : ''}
                          </p>
                        )}
                        <div className="item-actions">
                          <button
                            type="button"
                            className="action-outline sm tone-accent"
                            onClick={() => {
                              if (!saved) onSaveSource(item);
                              onOpenReader(item);
                            }}
                          >
                            <BookOpen size={14} strokeWidth={1.5} aria-hidden="true" /> Leer y fichar
                          </button>
                          <button
                            type="button"
                            className="action-outline sm"
                            disabled={saved}
                            onClick={() => !saved && onSaveSource(item)}
                          >
                            {saved ? (
                              <BookmarkCheck size={14} strokeWidth={1.5} aria-hidden="true" />
                            ) : (
                              <BookmarkPlus size={14} strokeWidth={1.5} aria-hidden="true" />
                            )}
                            {saved ? 'Guardada' : 'Guardar'}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
                </>
              )}

              <div className="saved-list-block">
                <div className="row-between wrap-row">
                  <h2 className="section-heading">
                    Lecturas guardadas <span className="mono-num muted-count">({sources.length})</span>
                  </h2>
                  <div className="row-actions-compact">
                    {sources.length > 0 && (
                      <>
                        <button
                          type="button"
                          className="action-outline sm"
                          onClick={() => {
                            downloadBibliographyFile(sources, 'bib', projectTitle);
                            onNotify?.(`Referencias exportadas en formato BibTeX (.bib).`);
                          }}
                        >
                          <Download size={13} strokeWidth={1.5} aria-hidden="true" /> Exportar .bib
                        </button>
                        <button
                          type="button"
                          className="action-outline sm"
                          onClick={() => {
                            downloadBibliographyFile(sources, 'ris', projectTitle);
                            onNotify?.(`Referencias exportadas en formato RIS (.ris).`);
                          }}
                        >
                          <Download size={13} strokeWidth={1.5} aria-hidden="true" /> Exportar .ris
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      className="action-outline sm"
                      aria-expanded={showBookForm}
                      onClick={() => setShowBookForm((v) => !v)}
                    >
                      <Plus size={14} strokeWidth={1.5} aria-hidden="true" /> Libro de papel
                    </button>
                  </div>
                </div>

                {showBookForm && (
                  <form className="inset-form" onSubmit={handleAddManualBook}>
                    <label className="clean-field">
                      <span className="field-label">Título del libro (obligatorio)</span>
                      <input
                        className="app-input"
                        type="text"
                        required
                        aria-required="true"
                        placeholder="Ej. Ensayos escogidos"
                        value={bookTitle}
                        onChange={(e) => setBookTitle(e.target.value)}
                      />
                    </label>
                    <div className="two-col-tight">
                      <label className="clean-field">
                        <span className="field-label">Apellido del autor (obligatorio)</span>
                        <input
                          className="app-input"
                          type="text"
                          required
                          aria-required="true"
                          placeholder="Ej. Montaigne"
                          value={bookFamily}
                          onChange={(e) => setBookFamily(e.target.value)}
                        />
                      </label>
                      <label className="clean-field">
                        <span className="field-label">Nombre</span>
                        <input
                          className="app-input"
                          type="text"
                          placeholder="Ej. Michel de"
                          value={bookGiven}
                          onChange={(e) => setBookGiven(e.target.value)}
                        />
                      </label>
                    </div>
                    <div className="two-col-tight">
                      <label className="clean-field">
                        <span className="field-label">Año</span>
                        <input
                          className="app-input"
                          type="number"
                          value={bookYear}
                          onChange={(e) => setBookYear(e.target.value)}
                        />
                      </label>
                      <label className="clean-field">
                        <span className="field-label">Editorial</span>
                        <input
                          className="app-input"
                          type="text"
                          placeholder="Ej. Fondo de Cultura Económica"
                          value={bookVenue}
                          onChange={(e) => setBookVenue(e.target.value)}
                        />
                      </label>
                    </div>
                    <div className="row-end">
                      <button type="button" className="action-quiet" onClick={() => setShowBookForm(false)}>
                        Cancelar
                      </button>
                      <button type="submit" className="action-outline sm tone-accent">
                        Guardar libro
                      </button>
                    </div>
                  </form>
                )}

                {sources.length === 0 ? (
                  <EmptyState
                    icon={<BookOpen size={20} strokeWidth={1.5} />}
                    title="Todavía no guardas lecturas"
                    description="Busca un artículo arriba, pega un DOI o registra un libro impreso para armar tu bibliografía APA 7."
                  />
                ) : (
                  <div className="stack-xs">
                    {sources.map((src) => (
                      <div key={src.id} className="saved-source-row">
                        <div className="saved-source-copy">
                          <strong>{src.title}</strong>
                          <span className="muted-xs">
                            {formatShortSourceBadge(src)}, {src.venue}
                          </span>
                        </div>
                        <div className="row-end">
                          <button
                            type="button"
                            className="action-outline sm"
                            onClick={() => onOpenReader(src)}
                          >
                            <BookOpen size={14} strokeWidth={1.5} aria-hidden="true" /> Leer
                          </button>
                          <button
                            type="button"
                            className="icon-action sm danger"
                            onClick={() => onRemoveSource(src.id)}
                            aria-label={`Quitar fuente ${src.title}`}
                            title="Quitar fuente"
                          >
                            <Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <form className="stack-md" onSubmit={handleAddDirectCard}>
              <div className="editorial-note tone-success">
                <Feather size={16} strokeWidth={1.5} className="editorial-note-icon" aria-hidden="true" />
                <span>{docProfile.stage2.directBannerText}</span>
              </div>

              <div className="two-col-tight">
                <label className="clean-field">
                  <span className="field-label">Tipo de registro directo</span>
                  <select
                    className="app-select"
                    value={directKind}
                    onChange={(e) => setDirectKind(e.target.value as 'ejemplo' | 'vivencia' | 'intuicion')}
                  >
                    <option value="ejemplo">{docRoles.ejemplo_ilustrativo.label}</option>
                    <option value="vivencia">Testimonio, entrevista o dato de campo</option>
                    <option value="intuicion">Documento, sistema o caso observado</option>
                  </select>
                </label>

                <label className="clean-field">
                  <span className="field-label">¿En qué rol te servirá?</span>
                  <select
                    className="app-select"
                    value={directGroup}
                    onChange={(e) => setDirectGroup(e.target.value as FacetKind)}
                  >
                    <option value="ejemplo_ilustrativo">{docRoles.ejemplo_ilustrativo.label}</option>
                    <option value="juicio_propio">{docRoles.juicio_propio.label}</option>
                    <option value="confrontacion_autores">{docRoles.confrontacion_autores.label}</option>
                    <option value="digresion_reflexiva">{docRoles.digresion_reflexiva.label}</option>
                  </select>
                </label>
              </div>

              <label className="clean-field">
                <span className="field-label">Nombre corto de tu ficha</span>
                <input
                  className="app-input"
                  type="text"
                  placeholder={docProfile.stage2.directTitlePlaceholder}
                  value={directTitle}
                  onChange={(e) => setDirectTitle(e.target.value)}
                />
                <span className="field-helper" />
              </label>

              <label className="clean-field">
                <span className="field-label">Descripción (obligatorio)</span>
                <textarea
                  className="app-textarea"
                  rows={4}
                  required
                  aria-required="true"
                  placeholder={docProfile.stage2.directContentPlaceholder}
                  value={directContent}
                  onChange={(e) => setDirectContent(e.target.value)}
                />
                <span className="field-helper" />
              </label>

              <div>
                <button type="submit" className="btn-primary">
                  <Plus size={15} strokeWidth={1.5} aria-hidden="true" /> Guardar ficha directa
                </button>
              </div>
            </form>
          )}
        </div>

        <aside className="surface-well stack-md" aria-label="Colección de fichas guardadas">
          <div className="row-between">
            <h2 className="section-heading">
              Fichas guardadas <span className="mono-num muted-count">({cards.length})</span>
            </h2>
          </div>

          {cards.length > 2 && (
            <input
              className="app-input"
              type="search"
              aria-label="Filtrar fichas guardadas"
              placeholder="Filtrar fichas…"
              value={cardFilter}
              onChange={(e) => setCardFilter(e.target.value)}
            />
          )}

          {filteredCards.length === 0 ? (
            <EmptyState
              icon={<Layers size={20} strokeWidth={1.5} />}
              title={cards.length === 0 ? 'Aún no tienes fichas' : 'Sin coincidencias'}
              description={
                cards.length === 0
                  ? docProfile.stage2.directEmptyDesc
                  : 'Ninguna ficha coincide con tu búsqueda actual.'
              }
              actionLabel={cards.length === 0 ? docProfile.stage2.directCaptureLabel : 'Limpiar filtro'}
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
    <aside className="side-drawer" aria-label="Fichero y lecturas de apoyo">
      <h2 className="drawer-head-title">Fichero y lecturas</h2>
      <div className="seg-group stretch" role="tablist" aria-label="Panel izquierdo de redacción">
        <button
          type="button"
          role="tab"
          aria-selected={drawerTab === 'fichas'}
          className={drawerTab === 'fichas' ? 'seg-tab active' : 'seg-tab'}
          onClick={() => setDrawerTab('fichas')}
        >
          <Layers size={14} strokeWidth={1.5} aria-hidden="true" /> Fichas ({cards.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={drawerTab === 'fuentes'}
          className={drawerTab === 'fuentes' ? 'seg-tab active' : 'seg-tab'}
          onClick={() => setDrawerTab('fuentes')}
        >
          <BookOpen size={14} strokeWidth={1.5} aria-hidden="true" /> Lecturas ({sources.length})
        </button>
      </div>

      <div className="drawer-scroll">
        {drawerTab === 'fichas' ? (
          cards.length === 0 ? (
            <EmptyState
              icon={<Layers size={20} strokeWidth={1.5} />}
              title="Sin fichas todavía"
              description="Crea tus fichas en la Etapa II para arrastrarlas o insertarlas aquí."
            />
          ) : (
            <div className="stack-sm">
              <p className="muted-xs">Arrastra una ficha a un párrafo o pulsa «Insertar».</p>
              {cards.map((c) => renderFichaCard(c, true))}
            </div>
          )
        ) : sources.length === 0 ? (
          <EmptyState
            icon={<BookOpen size={20} strokeWidth={1.5} />}
            title="Sin lecturas guardadas"
            description="Guarda artículos o libros en la Etapa II para citarlos directamente desde aquí."
          />
        ) : (
          <div className="stack-sm">
            {sources.map((src) => {
              const isUsed = usedSet.has(src.id);
              return (
                <article key={src.id} className="item-entry">
                  <div className="row-between">
                    <span className="apa-badge">{formatShortSourceBadge(src)}</span>
                    <span className={isUsed ? 'role-tag tag-example' : 'role-tag'}>
                      {isUsed ? 'Citada' : 'Sin usar'}
                    </span>
                  </div>
                  <h3 className="item-entry-title">{src.title}</h3>
                  <div className="item-actions">
                    <button
                      type="button"
                      className="action-outline sm"
                      onClick={() => onOpenReader(src)}
                    >
                      <BookOpen size={14} strokeWidth={1.5} aria-hidden="true" /> Leer
                    </button>
                    {onQuickCite && (
                      <button
                        type="button"
                        className="action-outline sm tone-accent"
                        onClick={() => onQuickCite(src, 'narrativa')}
                      >
                        Citar APA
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
