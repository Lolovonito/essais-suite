import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Feather,
  Gauge,
  Quote,
  ShieldCheck,
  Wand2,
} from 'lucide-react';
import { formatParentheticalCitation } from '../core/apa.ts';
import type { EssayProject, StageId } from '../core/types.ts';
import {
  evaluateOriginalityGuard,
  polishAcademicParagraph,
  suggestApaParaphrase,
} from '../services/ai/academicAi.ts';
import { extractAuditBlocks, runVoiceAudit } from '../services/auditor/voiceAuditor.ts';

interface VoiceAuditorPanelProps {
  project: EssayProject;
  onChangeProject?: (updater: (prev: EssayProject) => EssayProject) => void;
  onFocusBlock?: (blockId: string) => void;
  onGoToStage?: (stage: StageId, blockId?: string) => void;
  canUseAi?: boolean;
  isReadOnly?: boolean;
  compact?: boolean;
  defaultOpen?: boolean;
  openSignal?: number;
}

function updateBlockText(
  project: EssayProject,
  blockId: string,
  transform: (text: string) => string,
  citedSourceId?: string
): EssayProject {
  if (blockId === 'intro') {
    return {
      ...project,
      intro: { ...project.intro, content: transform(project.intro.content) },
    };
  }
  if (blockId === 'conclusion') {
    return {
      ...project,
      conclusion: { ...project.conclusion, content: transform(project.conclusion.content) },
    };
  }
  return {
    ...project,
    facets: project.facets.map((facet) => {
      if (facet.id !== blockId) return facet;
      const cited =
        citedSourceId && !facet.citedSourceIds.includes(citedSourceId)
          ? [...facet.citedSourceIds, citedSourceId]
          : facet.citedSourceIds;
      return {
        ...facet,
        content: transform(facet.content),
        citedSourceIds: cited,
      };
    }),
  };
}

function replaceFirstCaseInsensitive(text: string, needle: string, replacement: string): string {
  const lowerText = text.toLowerCase();
  const lowerNeedle = needle.toLowerCase();
  const idx = lowerText.indexOf(lowerNeedle);
  if (idx === -1) return text;
  const before = text.slice(0, idx);
  const after = text.slice(idx + needle.length);
  const joined = `${before}${replacement}${after}`;
  return joined.replace(/ {2,}/g, ' ').replace(/\s+([,.;:!?])/g, '$1').trimStart();
}

export const VoiceAuditorPanel: React.FC<VoiceAuditorPanelProps> = ({
  project,
  onChangeProject,
  onFocusBlock,
  onGoToStage,
  canUseAi = true,
  isReadOnly = false,
  compact = false,
  defaultOpen = true,
  openSignal,
}) => {
  const [expanded, setExpanded] = useState(defaultOpen);
  const sectionRef = useRef<HTMLElement | null>(null);
  const lastOpenSignalRef = useRef<number>(openSignal ?? 0);

  useEffect(() => {
    if (openSignal && openSignal !== lastOpenSignalRef.current) {
      lastOpenSignalRef.current = openSignal;
      setExpanded(true);
      window.setTimeout(() => {
        sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
    }
  }, [openSignal]);
  const [activeTab, setActiveTab] = useState<'originalidad' | 'cliches' | 'ritmo' | 'pulido'>('originalidad');

  const blocks = useMemo(() => extractAuditBlocks(project), [project]);
  const [selectedPolishBlockId, setSelectedPolishBlockId] = useState<string>(
    blocks.find((b) => b.content.trim())?.blockId ?? 'intro'
  );
  const [polishing, setPolishing] = useState(false);
  const [polishError, setPolishError] = useState<string | null>(null);
  const [polishDraft, setPolishDraft] = useState<{
    blockId: string;
    text: string;
    notes: string[];
  } | null>(null);
  const [paraphraseBusyId, setParaphraseBusyId] = useState<string | null>(null);
  const [paraphraseMap, setParaphraseMap] = useState<Record<string, string>>({});

  const report = useMemo(() => runVoiceAudit(project), [project]);
  const originality = useMemo(() => evaluateOriginalityGuard(project), [project]);
  const sourceMap = useMemo(
    () => new Map(project.sources.map((s) => [s.id, s])),
    [project.sources]
  );

  const possibleCopies = report.matches.filter((m) => m.status === 'possible_copy').length;
  const monotonousCount = report.burstiness.filter((b) => b.isMonotonous).length;
  const totalNotices = report.cliches.length + monotonousCount + possibleCopies;

  const canEdit = Boolean(onChangeProject) && !isReadOnly;

  const handleApplyCliche = (blockId: string, matchedText: string, replacement: string) => {
    if (!canEdit || !onChangeProject) return;
    onChangeProject((prev) =>
      updateBlockText(prev, blockId, (txt) =>
        replaceFirstCaseInsensitive(txt, matchedText, replacement)
      )
    );
  };

  const handleConvertToApaQuote = (
    blockId: string,
    matchedText: string,
    sourceId: string | undefined,
    fallbackLabel: string
  ) => {
    if (!canEdit || !onChangeProject) return;
    const src = sourceId ? sourceMap.get(sourceId) : undefined;
    const apaParen = src ? formatParentheticalCitation(src) : `(${fallbackLabel})`;
    onChangeProject((prev) =>
      updateBlockText(
        prev,
        blockId,
        (txt) =>
          replaceFirstCaseInsensitive(txt, matchedText, `«${matchedText}» ${apaParen}`),
        sourceId
      )
    );
  };

  const handleSuggestParaphrase = async (
    matchId: string,
    matchedText: string,
    sourceId: string | undefined,
    fallbackLabel: string
  ) => {
    if (!canUseAi || isReadOnly) return;
    const src = sourceId ? sourceMap.get(sourceId) : undefined;
    const apaCite = src ? formatParentheticalCitation(src) : `(${fallbackLabel})`;
    setParaphraseBusyId(matchId);
    try {
      const res = await suggestApaParaphrase(matchedText, apaCite);
      setParaphraseMap((prev) => ({ ...prev, [matchId]: res.paraphrase }));
    } catch (err) {
      setParaphraseMap((prev) => ({
        ...prev,
        [matchId]: err instanceof Error ? err.message : 'No fue posible generar sugerencia de paráfrasis.',
      }));
    } finally {
      setParaphraseBusyId(null);
    }
  };

  const handlePolishBlock = async () => {
    if (!canUseAi || isReadOnly) return;
    const target = blocks.find((b) => b.blockId === selectedPolishBlockId) ?? blocks[0];
    if (!target || !target.content.trim()) {
      setPolishError('Escribe texto en el apartado seleccionado antes de pulirlo.');
      return;
    }
    setPolishing(true);
    setPolishError(null);
    setPolishDraft(null);
    try {
      const res = await polishAcademicParagraph(target.content, {
        tone: project.advisorGuidelines?.tone,
      });
      setPolishDraft({
        blockId: target.blockId,
        text: res.polishedText,
        notes: res.notes,
      });
    } catch (err) {
      setPolishError(
        err instanceof Error ? err.message : 'No se pudo completar el pulido académico con IA.'
      );
    } finally {
      setPolishing(false);
    }
  };

  const handleJumpParaphrase = (blockId: string) => {
    if (onFocusBlock) {
      onFocusBlock(blockId);
      return;
    }
    if (onGoToStage) {
      onGoToStage(6, blockId);
    }
  };

  const body = (
    <div className="stack-md">
      <div className="voice-meter-box">
        <div className="row-between wrap-row">
          <span className="voice-meter-label">
            <ShieldCheck size={14} strokeWidth={1.5} aria-hidden="true" /> Guardia de originalidad
          </span>
          <span
            className={
              originality.level === 'warning'
                ? 'role-tag tag-error'
                : originality.level === 'caution'
                  ? 'role-tag tag-curiosity'
                  : 'role-tag tag-example'
            }
          >
            {originality.similarityPercent}% similitud / citas
          </span>
        </div>

        <div className="row-between muted-xs mono-num">
          <span>{report.ownProsePercent}% voz propia</span>
          <span>Meta &lt; 25%</span>
        </div>

        <div
          className="meter-track"
          role="progressbar"
          aria-valuenow={originality.similarityPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Indicador de similitud y citas literales"
        >
          <div
            className={`meter-fill ${
              originality.level === 'warning'
                ? 'tone-error'
                : originality.level === 'caution'
                  ? 'tone-warning'
                  : ''
            }`}
            style={{
              transform: `scaleX(${Math.max(0, Math.min(1, originality.similarityPercent / 100))})`,
            }}
          />
        </div>

        {originality.level !== 'ok' && (
          <div
            className={`editorial-note ${
              originality.level === 'warning' ? 'tone-error' : 'tone-warning'
            }`}
          >
            <AlertTriangle size={15} strokeWidth={1.5} className="editorial-note-icon" aria-hidden="true" />
            <span>{originality.summary}</span>
          </div>
        )}
      </div>

      <div className="seg-group stretch" role="tablist" aria-label="Categorías del auditor local e IA">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'originalidad'}
          className={activeTab === 'originalidad' ? 'seg-tab active' : 'seg-tab'}
          onClick={() => setActiveTab('originalidad')}
        >
          <Quote size={13} strokeWidth={1.5} aria-hidden="true" /> Citas ({report.matches.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'cliches'}
          className={activeTab === 'cliches' ? 'seg-tab active' : 'seg-tab'}
          onClick={() => setActiveTab('cliches')}
        >
          <AlertTriangle size={13} strokeWidth={1.5} aria-hidden="true" /> Clichés ({report.cliches.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'ritmo'}
          className={activeTab === 'ritmo' ? 'seg-tab active' : 'seg-tab'}
          onClick={() => setActiveTab('ritmo')}
        >
          <Gauge size={13} strokeWidth={1.5} aria-hidden="true" /> Ritmo ({monotonousCount})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'pulido'}
          className={activeTab === 'pulido' ? 'seg-tab active' : 'seg-tab'}
          onClick={() => setActiveTab('pulido')}
        >
          <Wand2 size={13} strokeWidth={1.5} aria-hidden="true" /> IA
        </button>
      </div>

      {activeTab === 'originalidad' && (
        <div className="stack-xs">
          {report.matches.length === 0 ? (
            <div className="status-pill-ok" role="status">
              <CheckCircle2 size={15} strokeWidth={1.5} aria-hidden="true" /> Sin bloques literales sin atribución frente a tus fuentes guardadas.
            </div>
          ) : (
            report.matches.map((match) => (
              <div key={match.id} className="auditor-item">
                <div className="row-between wrap-row">
                  <span
                    className={
                      match.status === 'valid_quote'
                        ? 'role-tag tag-example'
                        : 'role-tag tag-curiosity'
                    }
                  >
                    {match.status === 'valid_quote'
                      ? 'Cita textual válida'
                      : 'Posible copia literal'}
                  </span>
                  <span className="muted-xs">{match.blockLabel}</span>
                </div>
                <p className="auditor-snippet">«{match.matchedText}»</p>
                <span className="muted-xs">Coincidencia con: {match.sourceLabel}</span>
                {match.status === 'possible_copy' && (
                  <div className="row-actions-compact">
                    {canEdit && (
                      <button
                        type="button"
                        className="action-outline sm tone-accent"
                        onClick={() =>
                          handleConvertToApaQuote(
                            match.blockId,
                            match.matchedText,
                            match.sourceId,
                            match.sourceLabel
                          )
                        }
                      >
                        Convertir en cita APA
                      </button>
                    )}
                    {canUseAi && !isReadOnly && (
                      <button
                        type="button"
                        className="action-outline sm"
                        disabled={paraphraseBusyId === match.id}
                        onClick={() =>
                          handleSuggestParaphrase(
                            match.id,
                            match.matchedText,
                            match.sourceId,
                            match.sourceLabel
                          )
                        }
                      >
                        {paraphraseBusyId === match.id ? 'Sugiriendo…' : 'Sugerir paráfrasis'}
                      </button>
                    )}
                    {(onFocusBlock || onGoToStage) && (
                      <button
                        type="button"
                        className="action-outline sm"
                        onClick={() => handleJumpParaphrase(match.blockId)}
                      >
                        Editar
                      </button>
                    )}
                  </div>
                )}
                {paraphraseMap[match.id] && (
                  <div className="editorial-note">
                    <div className="stack-xs">
                      <span>{paraphraseMap[match.id]}</span>
                      {canEdit && (
                        <div>
                          <button
                            type="button"
                            className="action-outline sm tone-accent"
                            onClick={() => {
                              handleApplyCliche(
                                match.blockId,
                                match.matchedText,
                                paraphraseMap[match.id]
                              );
                              setParaphraseMap((prev) => {
                                const copy = { ...prev };
                                delete copy[match.id];
                                return copy;
                              });
                            }}
                          >
                            Aplicar paráfrasis
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'cliches' && (
        <div className="stack-xs">
          {report.cliches.length === 0 ? (
            <div className="status-pill-ok" role="status">
              <CheckCircle2 size={15} strokeWidth={1.5} aria-hidden="true" /> Sin muletillas genéricas detectadas en tu borrador.
            </div>
          ) : (
            report.cliches.map((match) => (
              <div key={match.id} className="auditor-item">
                <div className="row-between wrap-row">
                  <span className="role-tag tag-curiosity">{match.blockLabel}</span>
                  <span className="muted-xs">«{match.matchedText}»</span>
                </div>
                <p className="muted-sm">{match.suggestion}</p>
                {canEdit && (
                  <div className="row-actions-compact">
                    {match.replacement && (
                      <button
                        type="button"
                        className="action-outline sm tone-accent"
                        onClick={() =>
                          handleApplyCliche(match.blockId, match.matchedText, match.replacement)
                        }
                      >
                        Aplicar: {match.replacement}
                      </button>
                    )}
                    <button
                      type="button"
                      className="action-outline sm"
                      onClick={() => handleApplyCliche(match.blockId, match.matchedText, '')}
                    >
                      Eliminar
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'ritmo' && (
        <div className="stack-xs">
          {report.burstiness.length === 0 ? (
            <p className="muted-sm">Redacta al menos un párrafo para analizar el ritmo entre frases.</p>
          ) : (
            report.burstiness.map((item) => (
              <div key={item.blockId} className="auditor-item">
                <div className="row-between wrap-row">
                  <strong className="auditor-block-name">{item.blockLabel}</strong>
                  <span
                    className={
                      item.isMonotonous ? 'role-tag tag-curiosity' : 'role-tag tag-example'
                    }
                  >
                    {item.isMonotonous ? 'Ritmo uniforme' : 'Ritmo variado'}
                  </span>
                </div>
                <div className="row-actions-compact muted-xs mono-num">
                  <span>{item.sentenceCount} orac.</span>
                  <span>Prom. {item.meanSentenceLength} pal.</span>
                  <span>Desv. ±{item.stdDevSentenceLength}</span>
                </div>
                {item.advice && <p className="muted-sm">{item.advice}</p>}
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'pulido' && (
        <div className="stack-sm">
          <div className="auditor-item">
            <div className="row-between wrap-row">
              <strong className="auditor-block-name">Co-redactor de estilo académico</strong>
              <span className="role-tag tag-opinion">Premium</span>
            </div>
            <p className="muted-xs">
              Pule un párrafo preservando tus ideas y citas APA, eliminando muletillas y mejorando cohesión y ritmo natural.
            </p>

            {!canUseAi || isReadOnly ? (
              <div className="editorial-note tone-warning">
                <span>
                  {isReadOnly
                    ? 'Modo solo lectura por licencia vencida. Puedes exportar tus trabajos sin restricciones.'
                    : 'El pulido asistido por IA forma parte del Plan Premium.'}
                </span>
              </div>
            ) : (
              <>
                <label className="clean-field">
                  <span className="field-label">Apartado a pulir</span>
                  <select
                    className="app-select"
                    value={selectedPolishBlockId}
                    onChange={(e) => setSelectedPolishBlockId(e.target.value)}
                  >
                    {blocks.map((b) => (
                      <option key={b.blockId} value={b.blockId}>
                        {b.blockLabel}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="button"
                  className="btn-primary sm full-w"
                  disabled={polishing}
                  onClick={handlePolishBlock}
                >
                  <Feather size={14} strokeWidth={1.5} aria-hidden="true" />{' '}
                  {polishing ? 'Puliendo estilo…' : 'Pulir redacción con IA'}
                </button>
              </>
            )}

            {polishError && (
              <div className="editorial-note tone-warning" role="alert">
                <span>{polishError}</span>
              </div>
            )}

            {polishDraft && (
              <div className="stack-xs">
                <span className="meta-label">Propuesta de estilo académico:</span>
                <p className="auditor-snippet">{polishDraft.text}</p>
                {polishDraft.notes.length > 0 && (
                  <ul className="guide-list">
                    {polishDraft.notes.map((n) => (
                      <li key={n}>{n}</li>
                    ))}
                  </ul>
                )}
                <div className="row-actions-compact">
                  {canEdit && (
                    <button
                      type="button"
                      className="btn-primary sm"
                      onClick={() => {
                        onChangeProject?.((prev) =>
                          updateBlockText(prev, polishDraft.blockId, () => polishDraft.text)
                        );
                        setPolishDraft(null);
                      }}
                    >
                      Aplicar pulido
                    </button>
                  )}
                  <button
                    type="button"
                    className="action-outline sm"
                    onClick={() => setPolishDraft(null)}
                  >
                    Descartar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      <p className="muted-xs">
        Guía orientativa: la detección de clichés y el análisis de ritmo (burstiness) son
        referencias estilísticas de apoyo, no un veredicto definitivo de uso de IA o plagio.
      </p>
    </div>
  );

  if (compact) {
    return body;
  }

  return (
    <section
      ref={sectionRef}
      id="voice-auditor-panel"
      className="surface-well stack-md no-print"
      aria-label="Auditor de voz, estilo y originalidad"
    >
      <div className="row-between wrap-row">
        <div className="stack-xs">
          <h2 className="section-heading">Voz propia, originalidad (&lt;25%) y co-redactor</h2>
          <p className="muted-sm">
            Audita similitud local contra tus fuentes, mejora citas APA 7 y pule estilo académico conservando tus argumentos.
          </p>
        </div>
        <button
          type="button"
          className={
            !expanded && totalNotices > 0
              ? 'action-outline sm tone-warning'
              : 'action-outline sm'
          }
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded
            ? 'Ocultar auditor'
            : totalNotices === 1
              ? 'Revisar 1 aviso'
              : `Revisar avisos (${totalNotices})`}
        </button>
      </div>
      {expanded && body}
    </section>
  );
};
