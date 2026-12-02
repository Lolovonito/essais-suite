import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Feather, Gauge, Quote } from 'lucide-react';
import { formatParentheticalCitation } from '../core/apa.ts';
import type { EssayProject, StageId } from '../core/types.ts';
import { runVoiceAudit } from '../services/auditor/voiceAuditor.ts';

interface VoiceAuditorPanelProps {
  project: EssayProject;
  onChangeProject?: (updater: (prev: EssayProject) => EssayProject) => void;
  onFocusBlock?: (blockId: string) => void;
  onGoToStage?: (stage: StageId, blockId?: string) => void;
  compact?: boolean;
  defaultOpen?: boolean;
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
  compact = false,
  defaultOpen = true,
}) => {
  const [expanded, setExpanded] = useState(defaultOpen);
  const [activeTab, setActiveTab] = useState<'cliches' | 'ritmo' | 'originalidad'>('cliches');

  const report = useMemo(() => runVoiceAudit(project), [project]);
  const sourceMap = useMemo(
    () => new Map(project.sources.map((s) => [s.id, s])),
    [project.sources]
  );

  const possibleCopies = report.matches.filter((m) => m.status === 'possible_copy').length;
  const monotonousCount = report.burstiness.filter((b) => b.isMonotonous).length;
  const totalNotices = report.cliches.length + monotonousCount + possibleCopies;

  const handleApplyCliche = (blockId: string, matchedText: string, replacement: string) => {
    if (!onChangeProject) return;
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
    if (!onChangeProject) return;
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
        <div className="row-between">
          <span className="voice-meter-label">
            <Feather size={14} strokeWidth={1.5} aria-hidden="true" /> Equilibrio de voz
          </span>
          <strong className="mono-num">
            {report.ownProsePercent}% propia · {report.quotedPercent}% citas
          </strong>
        </div>
        <div
          className="meter-track"
          role="progressbar"
          aria-valuenow={report.ownProsePercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Proporción de redacción propia frente a citas textuales"
        >
          <div
            className="meter-fill"
            style={{ transform: `scaleX(${Math.max(0, Math.min(1, report.ownProsePercent / 100))})` }}
          />
        </div>
        {report.quotedPercent > 20 && (
          <div className="editorial-note tone-warning">
            <AlertTriangle size={15} strokeWidth={1.5} className="editorial-note-icon" aria-hidden="true" />
            <span>
              Superas 20% en citas textuales ({report.quotedPercent}%). Considera parafrasear algunas para reforzar tu voz propia.
            </span>
          </div>
        )}
      </div>

      <div className="seg-group stretch" role="tablist" aria-label="Categorías del auditor local">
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
          aria-selected={activeTab === 'originalidad'}
          className={activeTab === 'originalidad' ? 'seg-tab active' : 'seg-tab'}
          onClick={() => setActiveTab('originalidad')}
        >
          <Quote size={13} strokeWidth={1.5} aria-hidden="true" /> Citas ({report.matches.length})
        </button>
      </div>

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
                {onChangeProject && (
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

      {activeTab === 'originalidad' && (
        <div className="stack-xs">
          {report.matches.length === 0 ? (
            <div className="status-pill-ok" role="status">
              <CheckCircle2 size={15} strokeWidth={1.5} aria-hidden="true" /> No se detectaron bloques literales sin atribución frente a tus fuentes guardadas.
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
                    {onChangeProject && (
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
                    {(onFocusBlock || onGoToStage) && (
                      <button
                        type="button"
                        className="action-outline sm"
                        onClick={() => handleJumpParaphrase(match.blockId)}
                      >
                        Parafrasear
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );

  if (compact) {
    return body;
  }

  return (
    <section className="surface-well stack-md no-print" aria-label="Auditor local de voz y originalidad">
      <div className="row-between wrap-row">
        <div className="stack-xs">
          <h2 className="section-heading">Auditor de voz propia y originalidad (100% local)</h2>
          <p className="muted-sm">
            Detecta muletillas de IA, ritmo uniforme y coincidencias literales con tus fuentes sin salir de tu equipo.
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
