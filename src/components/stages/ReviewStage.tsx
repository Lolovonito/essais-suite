import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Compass,
  Globe,
  Lock,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getDocumentProfile } from '../../config/documentProfiles.ts';
import { canUseProDocumentReview, type LicenseState } from '../../config/planConfig.ts';
import type {
  DiagnosticReport,
  DocumentVisibility,
  EssayProject,
  StageId,
  UserProfile,
} from '../../core/types.ts';
import { auditAdvisorComments } from '../../services/ai/academicAi.ts';
import {
  analyzeDocumentBySections,
  buildLocalDocumentReviewFallback,
} from '../../services/ai/documentReviewService.ts';
import { runVoiceAudit } from '../../services/auditor/voiceAuditor.ts';
import { recordRevisionEvent } from '../../services/metrics/authorshipTracker.ts';
import { defaultCommunityRepository } from '../../services/repositories/communityRepository.ts';
import { defaultReviewLinksService } from '../../services/review/reviewLinksService.ts';
import { AdvisorSharePanel } from '../AdvisorSharePanel.tsx';
import { AuthorshipProcessPanel } from '../AuthorshipProcessPanel.tsx';
import { DefenseSimulatorPanel } from '../DefenseSimulatorPanel.tsx';
import { DocumentReviewPanel } from '../DocumentReviewPanel.tsx';
import { ManuscriptPreview } from '../ManuscriptPreview.tsx';
import { OrphanCitationPanel } from '../OrphanCitationPanel.tsx';
import { VoiceAuditorPanel } from '../VoiceAuditorPanel.tsx';

interface ReviewStageProps {
  project: EssayProject;
  profile?: UserProfile;
  diagnostics: DiagnosticReport;
  license?: LicenseState;
  authUserId?: string | null;
  canUseAi?: boolean;
  isReadOnly?: boolean;
  voiceAuditSignal?: number;
  orphanCheckSignal?: number;
  onOpenAuth?: () => void;
  onOpenPlans?: () => void;
  onGoToStage: (stage: StageId, blockId?: string) => void;
  onChangeProject: (updater: (prev: EssayProject) => EssayProject) => void;
  onNotify: (msg: string, opts?: { tone?: 'info' | 'error' }) => void;
}

export const ReviewStage: React.FC<ReviewStageProps> = ({
  project,
  profile,
  diagnostics,
  license,
  authUserId = null,
  canUseAi = true,
  isReadOnly = false,
  voiceAuditSignal,
  orphanCheckSignal,
  onOpenAuth,
  onOpenPlans,
  onGoToStage,
  onChangeProject,
  onNotify,
}) => {
  const [speaking, setSpeaking] = useState(false);
  const [speechRate, setSpeechRate] = useState(1);
  const [showAdvisorAudit, setShowAdvisorAudit] = useState(
    () => (project.advisorFeedback ?? []).length > 0
  );
  const prevFeedbackLenRef = React.useRef((project.advisorFeedback ?? []).length);

  useEffect(() => {
    const len = (project.advisorFeedback ?? []).length;
    if (len > prevFeedbackLenRef.current) {
      setShowAdvisorAudit(true);
    }
    prevFeedbackLenRef.current = len;
  }, [project.advisorFeedback]);
  const [advisorComments, setAdvisorComments] = useState('');
  const [auditingAdvisor, setAuditingAdvisor] = useState(false);
  const [advisorNotice, setAdvisorNotice] = useState<string | null>(null);
  const [tagsInput, setTagsInput] = useState((project.tags ?? []).join(', '));
  const [publishing, setPublishing] = useState(false);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const docProfile = getDocumentProfile(project.meta.documentType);
  const canUseProReview = license ? canUseProDocumentReview(license) : canUseAi;
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const manuscriptTextForReview = useMemo(() => {
    const parts = [
      project.meta.title ? `# ${project.meta.title}` : '',
      project.intro.content ? `## Introducción\n${project.intro.content}` : '',
      ...project.facets.map((f) =>
        f.content.trim() ? `## ${f.title}\n${f.content}` : ''
      ),
      project.conclusion.content ? `## Conclusión\n${project.conclusion.content}` : '',
    ]
      .filter(Boolean)
      .join('\n\n')
      .trim();
    return parts || project.importedDocument?.extractedText || '';
  }, [
    project.meta.title,
    project.intro.content,
    project.facets,
    project.conclusion.content,
    project.importedDocument?.extractedText,
  ]);

  const handleToggleSectionCorrection = (
    sectionId: string,
    correctionId: string,
    resolved: boolean
  ) => {
    onChangeProject((prev) => {
      if (!prev.documentReview) return prev;
      return {
        ...prev,
        documentReview: {
          ...prev.documentReview,
          detectedSections: prev.documentReview.detectedSections.map((sec) =>
            sec.id === sectionId
              ? {
                  ...sec,
                  corrections: sec.corrections.map((corr) =>
                    corr.id === correctionId ? { ...corr, resolved } : corr
                  ),
                }
              : sec
          ),
        },
      };
    });
  };

  const handleRunSectionReview = async () => {
    if (!manuscriptTextForReview) {
      onNotify('Redacta o importa texto antes de analizar correcciones por apartado.', {
        tone: 'error',
      });
      return;
    }
    setReviewLoading(true);
    setReviewError(null);
    try {
      const report = await analyzeDocumentBySections(
        {
          docType: project.meta.documentType ?? 'ensayo',
          extractedText: manuscriptTextForReview,
          sourceFileName:
            project.importedDocument?.sourceFileName ||
            project.meta.title ||
            docProfile.untitledLabel,
          advisorGuidelines: project.advisorGuidelines,
        },
        { license }
      );
      onChangeProject((prev) => ({
        ...prev,
        documentReview: report,
      }));
      onNotify('Correcciones por apartado actualizadas.');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo completar el análisis por apartado.';
      setReviewError(msg);
      onNotify(msg, { tone: 'error' });
    } finally {
      setReviewLoading(false);
    }
  };

  const handleApplyLocalSectionReview = () => {
    const fallback = buildLocalDocumentReviewFallback(
      {
        docType: project.meta.documentType ?? 'ensayo',
        extractedText: manuscriptTextForReview,
        sourceFileName:
          project.importedDocument?.sourceFileName ||
          project.meta.title ||
          docProfile.untitledLabel,
        advisorGuidelines: project.advisorGuidelines,
      },
      'Revisión estructural generada en modo local sin conexión al proveedor de IA.'
    );
    setReviewError(null);
    onChangeProject((prev) => ({
      ...prev,
      documentReview: fallback,
    }));
    onNotify('Revisión estructural local aplicada.');
  };

  const fullText = useMemo(
    () =>
      [
        project.meta.title,
        project.intro.content,
        ...project.facets.map((f) => f.content),
        project.conclusion.content,
      ]
        .filter(Boolean)
        .join('. ')
        .trim(),
    [project.meta.title, project.intro.content, project.facets, project.conclusion.content]
  );

  // Always cancel ongoing speech synthesis when leaving Stage VII
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const startSpeaking = (rate: number) => {
    if (!ttsSupported || !fullText) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(fullText);
    utter.lang = 'es-MX';
    utter.rate = rate;
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
    onChangeProject((p) => ({
      ...p,
      reviewChecks: { ...p.reviewChecks, readAloud: true },
      authorshipMetrics: recordRevisionEvent(p.authorshipMetrics),
    }));
  };

  const toggleReadAloud = () => {
    if (!ttsSupported) {
      onNotify('Tu navegador no admite lectura en voz alta.', { tone: 'error' });
      return;
    }
    if (!fullText) {
      onNotify(docProfile.stage7.listenEmptyNotice);
      return;
    }
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    startSpeaking(speechRate);
  };

  const handleRateChange = (nextRate: number) => {
    setSpeechRate(nextRate);
    if (speaking) {
      startSpeaking(nextRate);
    }
  };

  const voiceAudit = useMemo(() => runVoiceAudit(project), [project]);
  const totalAuditNotices =
    voiceAudit.cliches.length +
    voiceAudit.burstiness.filter((b) => b.isMonotonous).length +
    voiceAudit.matches.filter((m) => m.status === 'possible_copy').length;
  const uncheckedCount =
    Number(!project.reviewChecks.readAloud) +
    Number(!project.reviewChecks.spellingChecked) +
    Number(!project.reviewChecks.clearVoice);
  const structuralIssues = diagnostics.items.filter((i) => i.severity !== 'logro');
  const allReady = structuralIssues.length === 0 && uncheckedCount === 0 && totalAuditNotices === 0;

  return (
    <div className="review-2col">
      <div className="review-rail no-print">
        <section className="surface-well stack-md" aria-label="Control de calidad final">
          <div className="stack-sm">
            <h2 className="section-heading">Revisión final antes de entregar</h2>
            <div className="row-between wrap-row">
              <div className="seg-group" role="tablist" aria-label="Velocidad de lectura">
                {[0.9, 1, 1.15].map((r) => (
                  <button
                    key={r}
                    type="button"
                    role="tab"
                    aria-selected={speechRate === r}
                    className={speechRate === r ? 'seg-tab active mono-num' : 'seg-tab mono-num'}
                    onClick={() => handleRateChange(r)}
                  >
                    {r}x
                  </button>
                ))}
              </div>
              <button
                type="button"
                className={speaking ? 'action-outline sm tone-accent' : 'action-outline sm'}
                disabled={!ttsSupported || !fullText}
                title={
                  !ttsSupported
                    ? 'Lectura en voz alta no disponible en este navegador'
                    : !fullText
                      ? 'Redacta texto en la Etapa VI para escucharlo'
                      : undefined
                }
                onClick={toggleReadAloud}
              >
                {speaking ? (
                  <VolumeX size={15} strokeWidth={1.5} aria-hidden="true" />
                ) : (
                  <Volume2 size={15} strokeWidth={1.5} aria-hidden="true" />
                )}
                {speaking ? 'Detener' : docProfile.stage7.listenBtnLabel}
              </button>
            </div>
          </div>

          <div className="review-grid">
            <label className={`check-tile ${project.reviewChecks.readAloud ? 'done' : ''}`}>
              <input
                type="checkbox"
                checked={project.reviewChecks.readAloud}
                onChange={(e) =>
                  onChangeProject((p) => ({
                    ...p,
                    reviewChecks: { ...p.reviewChecks, readAloud: e.target.checked },
                    authorshipMetrics: recordRevisionEvent(p.authorshipMetrics),
                  }))
                }
              />
              <div>
                <strong>{docProfile.stage7.checks.readAloudTitle}</strong>
                <span>{docProfile.stage7.checks.readAloudDesc}</span>
              </div>
            </label>

            <label className={`check-tile ${project.reviewChecks.spellingChecked ? 'done' : ''}`}>
              <input
                type="checkbox"
                checked={project.reviewChecks.spellingChecked}
                onChange={(e) =>
                  onChangeProject((p) => ({
                    ...p,
                    reviewChecks: { ...p.reviewChecks, spellingChecked: e.target.checked },
                    authorshipMetrics: recordRevisionEvent(p.authorshipMetrics),
                  }))
                }
              />
              <div>
                <strong>{docProfile.stage7.checks.spellingTitle}</strong>
                <span>{docProfile.stage7.checks.spellingDesc}</span>
              </div>
            </label>

            <label className={`check-tile ${project.reviewChecks.clearVoice ? 'done' : ''}`}>
              <input
                type="checkbox"
                checked={project.reviewChecks.clearVoice}
                onChange={(e) =>
                  onChangeProject((p) => ({
                    ...p,
                    reviewChecks: { ...p.reviewChecks, clearVoice: e.target.checked },
                    authorshipMetrics: recordRevisionEvent(p.authorshipMetrics),
                  }))
                }
              />
              <div>
                <strong>
                  {docProfile.stage7.checks.clearVoiceTitle} (
                  <span className="mono-num">{diagnostics.ownVoicePercent}%</span>)
                </strong>
                <span>{docProfile.stage7.checks.clearVoiceDesc}</span>
              </div>
            </label>
          </div>

          {allReady ? (
            <div className="status-pill-ok" role="status">
              <CheckCircle2 size={15} strokeWidth={1.6} aria-hidden="true" /> {docProfile.stage7.readyMessage}
            </div>
          ) : (
            <div className="stack-xs">
              <div className="status-pill-pending" role="status">
                <AlertTriangle size={15} strokeWidth={1.6} aria-hidden="true" />
                <span>
                  {[
                    uncheckedCount > 0
                      ? `${uncheckedCount} ${uncheckedCount === 1 ? 'casilla pendiente' : 'casillas pendientes'}`
                      : null,
                    totalAuditNotices > 0
                      ? `${totalAuditNotices} ${totalAuditNotices === 1 ? 'aviso del auditor' : 'avisos del auditor'}`
                      : null,
                    structuralIssues.length > 0
                      ? `${structuralIssues.length} ${structuralIssues.length === 1 ? 'ajuste estructural' : 'ajustes estructurales'}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </div>
              {structuralIssues.length > 0 && (
                <div className="chip-row">
                  {structuralIssues.slice(0, 3).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="action-outline sm"
                      onClick={() => onGoToStage(item.stage, item.blockId)}
                    >
                      <Compass size={14} strokeWidth={1.5} aria-hidden="true" /> {item.title}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        <OrphanCitationPanel
          project={project}
          isReadOnly={isReadOnly}
          openSignal={orphanCheckSignal}
          onGoToStage={onGoToStage}
          onChangeProject={onChangeProject}
          onNotify={onNotify}
        />

        <AuthorshipProcessPanel
          project={project}
          diagnostics={diagnostics}
          onNotify={onNotify}
        />

        <AdvisorSharePanel
          project={project}
          authUserId={authUserId}
          isReadOnly={isReadOnly}
          onOpenAuth={onOpenAuth}
          onChangeProject={onChangeProject}
          onNotify={onNotify}
        />

        <DefenseSimulatorPanel
          project={project}
          license={license}
          canUseAi={canUseAi}
          isReadOnly={isReadOnly}
          onOpenPlans={onOpenPlans}
          onGoToStage={onGoToStage}
          onChangeProject={onChangeProject}
          onNotify={onNotify}
        />

        <VoiceAuditorPanel
          project={project}
          onChangeProject={onChangeProject}
          onGoToStage={onGoToStage}
          canUseAi={canUseAi}
          isReadOnly={isReadOnly}
          defaultOpen={false}
          openSignal={voiceAuditSignal}
        />

        {(project.documentReview || project.importedDocument) && (
          project.documentReview || !canUseProReview || reviewLoading || reviewError ? (
            <DocumentReviewPanel
              review={project.documentReview ?? null}
              locked={!canUseProReview && !project.documentReview}
              loading={reviewLoading}
              error={reviewError}
              isReadOnly={isReadOnly}
              onToggleCorrection={handleToggleSectionCorrection}
              onReanalyze={canUseProReview && !isReadOnly ? handleRunSectionReview : undefined}
              onUseLocalFallback={!isReadOnly ? handleApplyLocalSectionReview : undefined}
              onGoToPlans={onOpenPlans}
            />
          ) : (
            <section className="surface-well stack-sm" aria-label="Correcciones por apartado">
              <div className="row-between wrap-row">
                <div className="row-actions-compact">
                  <Sparkles size={15} strokeWidth={1.6} aria-hidden="true" />
                  <h2 className="section-heading">Correcciones por apartado</h2>
                  <span className="doc-pro-badge">Pro</span>
                </div>
                <button
                  type="button"
                  className="btn-primary sm"
                  disabled={isReadOnly || reviewLoading}
                  onClick={handleRunSectionReview}
                >
                  Analizar borrador
                </button>
              </div>
              <p className="muted-xs">
                Genera un dictamen apartado por apartado para este documento importado.
              </p>
            </section>
          )
        )}

        <section className="surface-well stack-md" aria-label="Correcciones y observaciones del asesor">
          <div className="row-between wrap-row">
            <div className="row-actions-compact">
              <ClipboardList size={15} strokeWidth={1.6} aria-hidden="true" />
              <h2 className="section-heading">Observaciones del asesor</h2>
              <span className="role-tag tag-opinion">Premium</span>
            </div>
            <button
              type="button"
              className="action-outline sm"
              aria-expanded={showAdvisorAudit}
              onClick={() => setShowAdvisorAudit((v) => !v)}
            >
              {showAdvisorAudit
                ? 'Ocultar'
                : `Checklist (${(project.advisorFeedback ?? []).length})`}
            </button>
          </div>

          {showAdvisorAudit && (
            <div className="stack-sm">
              <p className="muted-xs">
                Pega comentarios de tu revisor o contrasta tu borrador contra la rúbrica de Etapa I para generar ajustes puntuales por párrafo.
              </p>

              {!canUseAi || isReadOnly ? (
                <div className="editorial-note tone-warning">
                  <span>
                    {isReadOnly
                      ? 'Modo solo lectura por licencia vencida.'
                      : 'La auditoría asistida de observaciones está disponible en el Plan Premium.'}
                  </span>
                </div>
              ) : (
                <>
                  <label className="clean-field">
                    <span className="field-label">Comentarios del docente (opcional)</span>
                    <textarea
                      className="app-textarea"
                      rows={3}
                      placeholder="Ej. Precisar la tesis en introducción; reforzar el segundo argumento con fuente reciente…"
                      value={advisorComments}
                      onChange={(e) => setAdvisorComments(e.target.value)}
                    />
                  </label>
                  <button
                    type="button"
                    className="btn-primary sm full-w"
                    disabled={auditingAdvisor}
                    onClick={async () => {
                      setAuditingAdvisor(true);
                      setAdvisorNotice(null);
                      try {
                        const res = await auditAdvisorComments(project, advisorComments);
                        onChangeProject((prev) => {
                          const preservedExternal = (prev.advisorFeedback ?? []).filter(
                            (item) =>
                              item.source === 'review_link' ||
                              item.source === 'defense_simulator'
                          );
                          const audited = res.items.map((item) => ({
                            ...item,
                            source: 'ai_audit' as const,
                          }));
                          return {
                            ...prev,
                            advisorFeedback: [...preservedExternal, ...audited],
                            authorshipMetrics: recordRevisionEvent(prev.authorshipMetrics),
                          };
                        });
                        if (res.notice) setAdvisorNotice(res.notice);
                        onNotify(`Checklist actualizado con ${res.items.length} punto(s).`);
                      } catch (err) {
                        onNotify(
                          err instanceof Error ? err.message : 'No pudimos auditar las observaciones.',
                          { tone: 'error' }
                        );
                      } finally {
                        setAuditingAdvisor(false);
                      }
                    }}
                  >
                    <Sparkles size={14} strokeWidth={1.5} aria-hidden="true" />{' '}
                    {auditingAdvisor ? 'Analizando borrador…' : 'Generar checklist de mejoras'}
                  </button>
                </>
              )}

              {advisorNotice && (
                <div className="editorial-note" role="status">
                  <span>{advisorNotice}</span>
                </div>
              )}

              {(project.advisorFeedback ?? []).length > 0 && (
                <div className="stack-xs">
                  {(project.advisorFeedback ?? []).map((item) => (
                    <div key={item.id} className="auditor-item">
                      <div className="row-between wrap-row">
                        <label className="row-actions-compact">
                          <input
                            type="checkbox"
                            disabled={isReadOnly}
                            checked={item.resolved}
                            onChange={(e) => {
                              const nextResolved = e.target.checked;
                              onChangeProject((prev) => ({
                                ...prev,
                                advisorFeedback: (prev.advisorFeedback ?? []).map((f) =>
                                  f.id === item.id ? { ...f, resolved: nextResolved } : f
                                ),
                                authorshipMetrics: recordRevisionEvent(prev.authorshipMetrics),
                              }));
                              if (
                                item.source === 'review_link' &&
                                item.reviewCommentId &&
                                project.reviewLink?.token
                              ) {
                                void defaultReviewLinksService.setReviewCommentResolved(
                                  project.reviewLink.token,
                                  item.reviewCommentId,
                                  nextResolved,
                                  { storageMode: project.reviewLink.storageMode }
                                );
                              }
                            }}
                          />
                          <strong className="auditor-block-name">{item.paragraphRef}</strong>
                          {item.source === 'review_link' && (
                            <span className="role-tag tag-example">Asesor</span>
                          )}
                          {item.source === 'defense_simulator' && (
                            <span className="role-tag tag-curiosity">Sinodales</span>
                          )}
                        </label>
                        {item.blockId && (
                          <button
                            type="button"
                            className="action-outline sm"
                            onClick={() => onGoToStage(6, item.blockId)}
                          >
                            Ir al párrafo
                          </button>
                        )}
                      </div>
                      <p className="muted-sm">{item.observation}</p>
                      <p className="muted-xs">
                        <strong>Sugerencia:</strong> {item.suggestion}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        <section className="surface-well stack-sm" aria-label="Visibilidad y biblioteca pública">
          <div className="row-between wrap-row">
            <h2 className="section-heading">Visibilidad</h2>
            <div className="seg-group" role="tablist" aria-label="Visibilidad del documento">
              <button
                type="button"
                role="tab"
                disabled={isReadOnly || publishing}
                aria-selected={(project.visibility ?? 'private') === 'private'}
                className={(project.visibility ?? 'private') === 'private' ? 'seg-tab active' : 'seg-tab'}
                onClick={async () => {
                  setPublishing(true);
                  try {
                    await defaultCommunityRepository.unpublishDocument(project.id);
                    onChangeProject((prev) => ({
                      ...prev,
                      visibility: 'private' as DocumentVisibility,
                    }));
                    onNotify('Documento establecido como privado.');
                  } finally {
                    setPublishing(false);
                  }
                }}
              >
                <Lock size={12} strokeWidth={1.6} aria-hidden="true" /> Privado
              </button>
              <button
                type="button"
                role="tab"
                disabled={isReadOnly || publishing}
                aria-selected={project.visibility === 'public'}
                className={project.visibility === 'public' ? 'seg-tab active' : 'seg-tab'}
                onClick={async () => {
                  setPublishing(true);
                  try {
                    const parsedTags = tagsInput
                      .split(',')
                      .map((t) => t.trim())
                      .filter(Boolean);
                    const now = new Date().toISOString();
                    const updated: EssayProject = {
                      ...project,
                      visibility: 'public',
                      authorDisplayName: project.authorDisplayName || project.meta.author,
                      tags: parsedTags,
                      publishedAt: project.publishedAt || now,
                    };
                    await defaultCommunityRepository.publishDocument(updated, {
                      authorDisplayName: updated.authorDisplayName,
                      tags: parsedTags,
                    });
                    onChangeProject(() => updated);
                    onNotify('Publicado en Explorar / Biblioteca Pública (solo lectura).');
                  } finally {
                    setPublishing(false);
                  }
                }}
              >
                <Globe size={12} strokeWidth={1.6} aria-hidden="true" /> Público
              </button>
            </div>
          </div>

          <p className="muted-xs">
            Privado por defecto. Al marcarlo público se comparte en modo solo lectura con su cita APA 7 en la Biblioteca Pública.
          </p>

          <label className="clean-field">
            <span className="field-label">Autor público (opcional)</span>
            <input
              className="app-input"
              type="text"
              disabled={isReadOnly}
              placeholder={project.meta.author || 'Ej. Sofía Ramírez'}
              value={project.authorDisplayName ?? ''}
              onChange={(e) =>
                onChangeProject((prev) => ({ ...prev, authorDisplayName: e.target.value }))
              }
            />
          </label>

          <label className="clean-field">
            <span className="field-label">Etiquetas (separadas por coma)</span>
            <input
              className="app-input"
              type="text"
              disabled={isReadOnly}
              placeholder="educación, lectura, tecnología"
              value={tagsInput}
              onChange={(e) => {
                setTagsInput(e.target.value);
                const parsed = e.target.value
                  .split(',')
                  .map((t) => t.trim())
                  .filter(Boolean);
                onChangeProject((prev) => ({ ...prev, tags: parsed }));
              }}
            />
          </label>
        </section>
      </div>

      <div className="review-manuscript">
        <ManuscriptPreview
          project={project}
          profile={profile}
          isReadOnly={isReadOnly}
          onGoToStage={onGoToStage}
          onChangeProject={onChangeProject}
          onNotify={onNotify}
        />
      </div>
    </div>
  );
};
