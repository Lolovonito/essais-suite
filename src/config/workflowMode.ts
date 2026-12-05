import { getDocumentProfile } from './documentProfiles.ts';
import type { DocumentKind, StageId, WorkflowMode } from '../core/types.ts';

export const GUIDED_STAGE_IDS: StageId[] = [1, 2, 3, 4, 5, 6, 7];
export const FAST_STAGE_IDS: StageId[] = [2, 6, 7];

export const FAST_STAGE_SHORT_LABELS: Record<2 | 6 | 7, string> = {
  2: 'Fuentes',
  6: 'Editor',
  7: 'Revisión y entrega APA 7',
};

export const FAST_STAGE_COMPACT_LABELS: Record<2 | 6 | 7, string> = {
  2: 'Fuentes',
  6: 'Editor',
  7: 'Entrega APA 7',
};

export function normalizeWorkflowMode(mode?: string | null): WorkflowMode {
  return mode === 'fast' ? 'fast' : 'guided';
}

export function getVisibleStageIds(mode?: WorkflowMode | null): StageId[] {
  return normalizeWorkflowMode(mode) === 'fast'
    ? [...FAST_STAGE_IDS]
    : [...GUIDED_STAGE_IDS];
}

export function getDefaultStageForWorkflowMode(mode?: WorkflowMode | null): StageId {
  return normalizeWorkflowMode(mode) === 'fast' ? 6 : 1;
}

/**
 * Mapea una etapa arbitraria hacia una etapa visible del modo activo sin eliminar ningún dato.
 */
export function resolveStageForWorkflowMode(
  stage: StageId,
  mode?: WorkflowMode | null
): StageId {
  const normalized = normalizeWorkflowMode(mode);
  if (normalized === 'guided') return stage;
  if (stage === 2 || stage === 6 || stage === 7) return stage;
  if (stage === 1) return 2;
  return 6;
}

export function getAdjacentStage(
  current: StageId,
  delta: -1 | 1,
  mode?: WorkflowMode | null
): StageId | null {
  const visible = getVisibleStageIds(mode);
  const idx = visible.indexOf(current);
  if (idx === -1) {
    const fallback = resolveStageForWorkflowMode(current, mode);
    const fbIdx = visible.indexOf(fallback);
    const target = fbIdx + delta;
    return target >= 0 && target < visible.length ? visible[target] : null;
  }
  const next = idx + delta;
  return next >= 0 && next < visible.length ? visible[next] : null;
}

export function getWorkflowStageNavLabel(
  stage: StageId,
  docType?: DocumentKind,
  mode?: WorkflowMode | null
): string {
  if (normalizeWorkflowMode(mode) === 'fast' && (stage === 2 || stage === 6 || stage === 7)) {
    return FAST_STAGE_COMPACT_LABELS[stage];
  }
  const profile = getDocumentProfile(docType);
  return profile.stepperLabels[stage] ?? `Etapa ${stage}`;
}
