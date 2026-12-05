import { getDocumentProfile } from '../../config/documentProfiles.ts';
import { getDocumentTypeSpec } from '../../config/documentTypes.ts';
import { evaluateEssayDiagnostics } from '../../core/diagnostics.ts';
import type {
  AuthorshipMetrics,
  DiagnosticReport,
  DocumentKind,
  EssayProject,
  StageId,
} from '../../core/types.ts';
import { evaluateOriginalityGuard } from '../ai/academicAi.ts';
import {
  checkOrphanCitations,
  type OrphanCitationReport,
} from '../apa/orphanCitationChecker.ts';

export const ALL_STAGE_IDS: StageId[] = [1, 2, 3, 4, 5, 6, 7];

export const STAGE_ROMAN_NUMERALS: Record<StageId, string> = {
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
  5: 'V',
  6: 'VI',
  7: 'VII',
};

/** Tope de seguridad por tick de seguimiento para evitar contar horas si el equipo entra en suspensión. */
export const MAX_SINGLE_TICK_SECONDS = 300;

export interface StageTimeBreakdownItem {
  stage: StageId;
  roman: string;
  label: string;
  seconds: number;
  formatted: string;
  sharePercent: number;
}

export interface AuthorshipSummary {
  projectId: string;
  title: string;
  subtitle?: string;
  docType: DocumentKind;
  docTypeLabel: string;
  author: string;
  institution?: string;
  course?: string;
  instructor?: string;
  documentDate: string;
  generatedAt: string;
  startedAt: string;
  totalActiveSeconds: number;
  totalActiveFormatted: string;
  stageBreakdown: StageTimeBreakdownItem[];
  consultedSourcesCount: number;
  sourceConsultationsCount: number;
  registeredSourcesCount: number;
  cardsExtractedCount: number;
  revisionsCount: number;
  totalWords: number;
  quotedWords: number;
  ownVoicePercent: number;
  quotedPercent: number;
  originalityLevel: 'ok' | 'caution' | 'warning';
  similarityPercent: number;
  apaCitationStatus: {
    isClean: boolean;
    totalInTextCitations: number;
    matchedCitationsCount: number;
    missingInBibliographyCount: number;
    uncitedReferencesCount: number;
    summary: string;
  };
  folioCode: string;
}

export function createInitialAuthorshipMetrics(
  nowIso: string = new Date().toISOString()
): AuthorshipMetrics {
  return {
    stageSeconds: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 },
    consultedSourceIds: [],
    sourceConsultationsCount: 0,
    cardsCreatedCount: 0,
    revisionSessionsCount: 0,
    startedAt: nowIso,
    lastTrackedAt: nowIso,
  };
}

export function normalizeAuthorshipMetrics(
  raw?: Partial<AuthorshipMetrics> | null,
  project?: Partial<EssayProject>
): AuthorshipMetrics {
  const base = createInitialAuthorshipMetrics(raw?.startedAt || project?.updatedAt);
  const rawSeconds = raw?.stageSeconds;
  const stageSeconds: Record<StageId, number> = {
    1: Math.max(0, Math.round(Number(rawSeconds?.[1] ?? 0) || 0)),
    2: Math.max(0, Math.round(Number(rawSeconds?.[2] ?? 0) || 0)),
    3: Math.max(0, Math.round(Number(rawSeconds?.[3] ?? 0) || 0)),
    4: Math.max(0, Math.round(Number(rawSeconds?.[4] ?? 0) || 0)),
    5: Math.max(0, Math.round(Number(rawSeconds?.[5] ?? 0) || 0)),
    6: Math.max(0, Math.round(Number(rawSeconds?.[6] ?? 0) || 0)),
    7: Math.max(0, Math.round(Number(rawSeconds?.[7] ?? 0) || 0)),
  };

  const consultedSourceIds = Array.isArray(raw?.consultedSourceIds)
    ? Array.from(new Set(raw.consultedSourceIds.filter((x): x is string => typeof x === 'string' && x.length > 0)))
    : [];

  const currentCardCount = Array.isArray(project?.cards) ? project.cards.length : 0;

  return {
    stageSeconds,
    consultedSourceIds,
    sourceConsultationsCount: Math.max(
      consultedSourceIds.length,
      Math.round(Number(raw?.sourceConsultationsCount ?? 0) || 0)
    ),
    cardsCreatedCount: Math.max(
      currentCardCount,
      Math.round(Number(raw?.cardsCreatedCount ?? 0) || 0)
    ),
    revisionSessionsCount: Math.max(0, Math.round(Number(raw?.revisionSessionsCount ?? 0) || 0)),
    lastStageId: raw?.lastStageId,
    lastTrackedAt: raw?.lastTrackedAt ?? base.lastTrackedAt,
    startedAt: raw?.startedAt ?? base.startedAt,
  };
}

/**
 * Acumula segundos activos en la etapa indicada (I a VII) de manera ligera y determinista.
 */
export function recordStageTime(
  current: Partial<AuthorshipMetrics> | undefined | null,
  stage: StageId,
  deltaSeconds: number,
  options?: { nowIso?: string; maxTickSeconds?: number }
): AuthorshipMetrics {
  const base = normalizeAuthorshipMetrics(current);
  const limit = options?.maxTickSeconds ?? MAX_SINGLE_TICK_SECONDS;
  const clamped = Math.max(0, Math.min(limit, Math.round(deltaSeconds)));
  if (clamped <= 0) return base;

  return {
    ...base,
    stageSeconds: {
      ...base.stageSeconds,
      [stage]: (base.stageSeconds[stage] ?? 0) + clamped,
    },
    lastStageId: stage,
    lastTrackedAt: options?.nowIso ?? new Date().toISOString(),
  };
}

/**
 * Registra la consulta de una fuente en el visor de lectura (`SourceReader`).
 */
export function recordSourceConsultation(
  current: Partial<AuthorshipMetrics> | undefined | null,
  sourceId: string,
  nowIso: string = new Date().toISOString()
): AuthorshipMetrics {
  const base = normalizeAuthorshipMetrics(current);
  const cleanId = sourceId.trim();
  if (!cleanId) return base;

  const consultedSourceIds = base.consultedSourceIds.includes(cleanId)
    ? base.consultedSourceIds
    : [...base.consultedSourceIds, cleanId];

  return {
    ...base,
    consultedSourceIds,
    sourceConsultationsCount: base.sourceConsultationsCount + 1,
    lastTrackedAt: nowIso,
  };
}

/**
 * Registra la creación o extracción de una ficha/evidencia de estudio.
 */
export function recordCardCreated(
  current: Partial<AuthorshipMetrics> | undefined | null,
  nowIso: string = new Date().toISOString()
): AuthorshipMetrics {
  const base = normalizeAuthorshipMetrics(current);
  return {
    ...base,
    cardsCreatedCount: base.cardsCreatedCount + 1,
    lastTrackedAt: nowIso,
  };
}

/**
 * Registra un evento de revisión (chequeo de calidad, auditoría o resolución de observación).
 */
export function recordRevisionEvent(
  current: Partial<AuthorshipMetrics> | undefined | null,
  nowIso: string = new Date().toISOString()
): AuthorshipMetrics {
  const base = normalizeAuthorshipMetrics(current);
  return {
    ...base,
    revisionSessionsCount: base.revisionSessionsCount + 1,
    lastTrackedAt: nowIso,
  };
}

export function formatDurationHuman(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  if (safe === 0) return '0 min';
  if (safe < 60) return '< 1 min';
  const totalMinutes = Math.round(safe / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} min`;
  if (minutes === 0) return `${hours} h`;
  return `${hours} h ${minutes} min`;
}

function buildDeterministicFolio(projectId: string, totalWords: number, totalSeconds: number): string {
  const raw = `${projectId}:${totalWords}:${totalSeconds}`;
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const code = (hash >>> 0).toString(36).toUpperCase().padStart(7, '0').slice(0, 7);
  return `ESS-${code}`;
}

/**
 * Genera el resumen estructurado del proceso de autoría para mostrar en Etapa VII
 * y alimentar el Certificado PDF exportable.
 */
export function buildAuthorshipSummary(
  project: EssayProject,
  options?: {
    diagnostics?: DiagnosticReport;
    orphanReport?: OrphanCitationReport;
    generatedAt?: string;
  }
): AuthorshipSummary {
  const docType: DocumentKind = project.meta.documentType ?? 'ensayo';
  const docSpec = getDocumentTypeSpec(docType);
  const docProfile = getDocumentProfile(docType);
  const metrics = normalizeAuthorshipMetrics(project.authorshipMetrics, project);
  const diagnostics = options?.diagnostics ?? evaluateEssayDiagnostics(project);
  const originality = evaluateOriginalityGuard(project);
  const orphanReport = options?.orphanReport ?? checkOrphanCitations(project);

  const totalActiveSeconds = ALL_STAGE_IDS.reduce(
    (acc, stageId) => acc + (metrics.stageSeconds[stageId] ?? 0),
    0
  );

  const stageBreakdown: StageTimeBreakdownItem[] = ALL_STAGE_IDS.map((stage) => {
    const seconds = metrics.stageSeconds[stage] ?? 0;
    const sharePercent =
      totalActiveSeconds > 0 ? Math.round((seconds / totalActiveSeconds) * 100) : 0;
    return {
      stage,
      roman: STAGE_ROMAN_NUMERALS[stage],
      label: docProfile.stepperLabels[stage] ?? `Etapa ${stage}`,
      seconds,
      formatted: formatDurationHuman(seconds),
      sharePercent,
    };
  });

  const ownVoicePercent = diagnostics.ownVoicePercent;
  const quotedPercent = Math.max(0, 100 - ownVoicePercent);
  const generatedAt = options?.generatedAt ?? new Date().toISOString();

  return {
    projectId: project.id,
    title: project.meta.title.trim() || docProfile.untitledLabel,
    subtitle: project.meta.subtitle.trim() || undefined,
    docType,
    docTypeLabel: docSpec.cardTitle,
    author: project.meta.author.trim() || 'Estudiante / Autor',
    institution: project.meta.institution.trim() || undefined,
    course: project.meta.course.trim() || undefined,
    instructor: project.meta.instructor.trim() || undefined,
    documentDate:
      project.meta.date.trim() ||
      new Date(generatedAt).toLocaleDateString('es-MX', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }),
    generatedAt,
    startedAt: metrics.startedAt,
    totalActiveSeconds,
    totalActiveFormatted: formatDurationHuman(totalActiveSeconds),
    stageBreakdown,
    consultedSourcesCount: metrics.consultedSourceIds.length,
    sourceConsultationsCount: metrics.sourceConsultationsCount,
    registeredSourcesCount: project.sources.length,
    cardsExtractedCount: Math.max(metrics.cardsCreatedCount, project.cards.length),
    revisionsCount: metrics.revisionSessionsCount,
    totalWords: diagnostics.totalWords,
    quotedWords: diagnostics.quotedWords,
    ownVoicePercent,
    quotedPercent,
    originalityLevel: originality.level,
    similarityPercent: originality.similarityPercent,
    apaCitationStatus: {
      isClean: orphanReport.isClean,
      totalInTextCitations: orphanReport.totalInTextCitations,
      matchedCitationsCount: orphanReport.matchedCitationsCount,
      missingInBibliographyCount: orphanReport.missingInBibliography.length,
      uncitedReferencesCount: orphanReport.uncitedReferences.length,
      summary: orphanReport.summary,
    },
    folioCode: buildDeterministicFolio(project.id, diagnostics.totalWords, totalActiveSeconds),
  };
}
