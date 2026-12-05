import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookPlus,
  CheckCircle2,
  Compass,
  EyeOff,
  FileWarning,
  RotateCcw,
} from 'lucide-react';
import type { AcademicSource, EssayProject, StageId } from '../core/types.ts';
import {
  buildQuickSourceFromOrphan,
  checkOrphanCitations,
  type MissingBibliographyCitation,
} from '../services/apa/orphanCitationChecker.ts';

interface OrphanCitationPanelProps {
  project: EssayProject;
  isReadOnly?: boolean;
  openSignal?: number;
  onGoToStage: (stage: StageId, blockId?: string) => void;
  onChangeProject: (updater: (prev: EssayProject) => EssayProject) => void;
  onNotify: (msg: string, opts?: { tone?: 'info' | 'error' }) => void;
}

export const OrphanCitationPanel: React.FC<OrphanCitationPanelProps> = ({
  project,
  isReadOnly = false,
  openSignal,
  onGoToStage,
  onChangeProject,
  onNotify,
}) => {
  const report = useMemo(() => checkOrphanCitations(project), [project]);
  const [expanded, setExpanded] = useState(!report.isClean);
  const lastOpenSignalRef = useRef<number>(openSignal ?? 0);

  useEffect(() => {
    if (openSignal && openSignal !== lastOpenSignalRef.current) {
      lastOpenSignalRef.current = openSignal;
      setExpanded(true);
      window.setTimeout(() => {
        document.getElementById('orphan-citation-panel')?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }, 60);
    }
  }, [openSignal]);
  const [addingFor, setAddingFor] = useState<MissingBibliographyCitation | null>(null);
  const [titleInput, setTitleInput] = useState('');
  const [givenInput, setGivenInput] = useState('');
  const [venueInput, setVenueInput] = useState('');
  const [sourceType, setSourceType] = useState<AcademicSource['sourceType']>('article');

  const excludedSources = useMemo(() => {
    const excludedSet = new Set(project.excludedBibliographySourceIds ?? []);
    return project.sources.filter((s) => excludedSet.has(s.id));
  }, [project.excludedBibliographySourceIds, project.sources]);

  const totalAlerts = report.missingInBibliography.length + report.uncitedReferences.length;

  const openQuickAddForm = (item: MissingBibliographyCitation) => {
    setAddingFor(item);
    setTitleInput('');
    setGivenInput('');
    setVenueInput('');
    setSourceType('article');
  };

  const handleSaveQuickReference = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addingFor || isReadOnly) return;
    if (!titleInput.trim()) {
      onNotify('Escribe el título de la obra para registrarla en APA 7.', { tone: 'error' });
      return;
    }

    const cleanAuthors = addingFor.authorText
      .replace(/\bet\s+al\.?$/i, '')
      .split(/\s*(?:&|\by\b|\band\b)\s*/i)
      .map((fam) => fam.trim())
      .filter(Boolean)
      .map((family, idx) => ({
        given: idx === 0 ? givenInput.trim() : '',
        family,
      }));

    const created = buildQuickSourceFromOrphan(addingFor, {
      title: titleInput,
      venue: venueInput || (sourceType === 'book' ? 'Editorial académica' : 'Revista académica'),
      sourceType,
      authors: cleanAuthors,
    });

    onChangeProject((prev) => ({
      ...prev,
      sources: [created, ...prev.sources],
    }));
    onNotify(`Referencia APA 7 agregada: ${addingFor.authorText} (${addingFor.yearText}).`);
    setAddingFor(null);
  };

  const handleExcludeSource = (sourceId: string, label: string) => {
    if (isReadOnly) return;
    onChangeProject((prev) => ({
      ...prev,
      excludedBibliographySourceIds: Array.from(
        new Set([...(prev.excludedBibliographySourceIds ?? []), sourceId])
      ),
    }));
    onNotify(`«${label}» excluida de la bibliografía APA 7.`);
  };

  const handleRestoreSource = (sourceId: string) => {
    if (isReadOnly) return;
    onChangeProject((prev) => ({
      ...prev,
      excludedBibliographySourceIds: (prev.excludedBibliographySourceIds ?? []).filter(
        (id) => id !== sourceId
      ),
    }));
    onNotify('Referencia restaurada en la bibliografía del proyecto.');
  };

  return (
    <section
      id="orphan-citation-panel"
      className="surface-well stack-md no-print"
      aria-label="Verificador automático de citas huérfanas APA 7"
    >
      <div className="row-between wrap-row">
        <div className="row-actions-compact">
          <FileWarning size={15} strokeWidth={1.6} aria-hidden="true" />
          <h2 className="section-heading">Verificador de citas APA 7</h2>
          <span
            className={
              report.isClean ? 'role-tag tag-example mono-num' : 'role-tag tag-curiosity mono-num'
            }
          >
            {report.isClean ? 'Sin huérfanas' : `${totalAlerts} aviso${totalAlerts === 1 ? '' : 's'}`}
          </span>
        </div>
        <button
          type="button"
          className="action-outline sm"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? 'Ocultar' : 'Revisar'}
        </button>
      </div>

      <p className="muted-xs">{report.summary}</p>

      {expanded && (
        <div className="stack-md">
          {report.isClean ? (
            <div className="status-pill-ok" role="status">
              <CheckCircle2 size={15} strokeWidth={1.6} aria-hidden="true" />
              <span>
                Todas las citas en texto y referencias guardadas coinciden correctamente en formato APA 7.
              </span>
            </div>
          ) : (
            <>
              {report.missingInBibliography.length > 0 && (
                <div className="stack-xs">
                  <div className="row-between wrap-row">
                    <span className="meta-label">
                      Citas en texto sin referencia ({report.missingInBibliography.length})
                    </span>
                    <span className="role-tag tag-error">Falta en bibliografía</span>
                  </div>

                  {report.missingInBibliography.map((item) => (
                    <article key={item.id} className="auditor-item">
                      <div className="row-between wrap-row">
                        <strong className="auditor-block-name mono-num">{item.rawCitation}</strong>
                        <span className="muted-xs">
                          {item.sectionTitle}
                          {item.occurrences.length > 1
                            ? ` (+${item.occurrences.length - 1} más)`
                            : ''}
                        </span>
                      </div>
                      <p className="auditor-snippet">{item.excerpt}</p>
                      <div className="row-actions-compact">
                        <button
                          type="button"
                          className="action-outline sm"
                          onClick={() => onGoToStage(6, item.blockId)}
                        >
                          <Compass size={13} strokeWidth={1.6} aria-hidden="true" /> Ir a la cita
                        </button>
                        {!isReadOnly && (
                          <button
                            type="button"
                            className="action-outline sm tone-accent"
                            onClick={() => openQuickAddForm(item)}
                          >
                            <BookPlus size={13} strokeWidth={1.6} aria-hidden="true" /> Agregar referencia
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {addingFor && !isReadOnly && (
                <form className="inset-form" onSubmit={handleSaveQuickReference}>
                  <div className="row-between wrap-row">
                    <strong className="auditor-block-name">
                      Registrar referencia para {addingFor.authorText} ({addingFor.yearText})
                    </strong>
                    <button
                      type="button"
                      className="action-quiet"
                      onClick={() => setAddingFor(null)}
                    >
                      Cancelar
                    </button>
                  </div>
                  <label className="clean-field">
                    <span className="field-label">Título de la obra</span>
                    <input
                      className="app-input"
                      type="text"
                      required
                      placeholder="Ej. Pensamiento crítico y lectura académica"
                      value={titleInput}
                      onChange={(e) => setTitleInput(e.target.value)}
                    />
                  </label>
                  <div className="two-col-tight">
                    <label className="clean-field">
                      <span className="field-label">Nombre(s) del primer autor</span>
                      <input
                        className="app-input"
                        type="text"
                        placeholder="Ej. María Elena"
                        value={givenInput}
                        onChange={(e) => setGivenInput(e.target.value)}
                      />
                    </label>
                    <label className="clean-field">
                      <span className="field-label">Tipo</span>
                      <select
                        className="app-select"
                        value={sourceType}
                        onChange={(e) =>
                          setSourceType(e.target.value as AcademicSource['sourceType'])
                        }
                      >
                        <option value="article">Artículo académico</option>
                        <option value="book">Libro</option>
                        <option value="encyclopedia">Enciclopedia</option>
                      </select>
                    </label>
                  </div>
                  <label className="clean-field">
                    <span className="field-label">
                      {sourceType === 'book' ? 'Editorial' : 'Revista o publicación'}
                    </span>
                    <input
                      className="app-input"
                      type="text"
                      placeholder={
                        sourceType === 'book'
                          ? 'Ej. Fondo de Cultura Económica'
                          : 'Ej. Revista Mexicana de Investigación Educativa'
                      }
                      value={venueInput}
                      onChange={(e) => setVenueInput(e.target.value)}
                    />
                  </label>
                  <div className="row-end">
                    <button type="submit" className="btn-primary sm">
                      Guardar en bibliografía APA 7
                    </button>
                  </div>
                </form>
              )}

              {report.uncitedReferences.length > 0 && (
                <div className="stack-xs">
                  <div className="row-between wrap-row">
                    <span className="meta-label">
                      Referencias no citadas en el cuerpo ({report.uncitedReferences.length})
                    </span>
                    <span className="role-tag tag-curiosity">Sin mención</span>
                  </div>

                  {report.uncitedReferences.map((ref) => (
                    <article key={ref.sourceId} className="auditor-item">
                      <div className="row-between wrap-row">
                        <strong className="auditor-block-name">{ref.shortBadge}</strong>
                        <span className="muted-xs">Etapa II · Fuentes</span>
                      </div>
                      <p className="muted-xs">{ref.apaPreview}</p>
                      <div className="row-actions-compact">
                        <button
                          type="button"
                          className="action-outline sm"
                          onClick={() => onGoToStage(6)}
                        >
                          <Compass size={13} strokeWidth={1.6} aria-hidden="true" /> Citar en borrador
                        </button>
                        {!isReadOnly && (
                          <button
                            type="button"
                            className="action-outline sm"
                            onClick={() => handleExcludeSource(ref.sourceId, ref.shortBadge)}
                          >
                            <EyeOff size={13} strokeWidth={1.6} aria-hidden="true" /> Excluir de la bibliografía
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </>
          )}

          {excludedSources.length > 0 && (
            <div className="editorial-note row-between wrap-row">
              <span className="muted-xs">
                <AlertTriangle size={13} strokeWidth={1.6} aria-hidden="true" />{' '}
                {excludedSources.length} referencia(s) excluida(s) manualmente de la bibliografía.
              </span>
              {!isReadOnly && (
                <div className="row-actions-compact">
                  {excludedSources.map((src) => (
                    <button
                      key={src.id}
                      type="button"
                      className="action-outline sm"
                      onClick={() => handleRestoreSource(src.id)}
                    >
                      <RotateCcw size={12} strokeWidth={1.6} aria-hidden="true" /> Restaurar{' '}
                      {src.authors[0]?.family ?? src.title.slice(0, 18)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
