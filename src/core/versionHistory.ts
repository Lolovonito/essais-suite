import { countWords } from './apa.ts';
import { hasActiveManualDraft } from './editorTools.ts';
import type {
  EssayProject,
  EssayVersionEntry,
  EssayVersionSnapshot,
  FacetBlock,
} from './types.ts';

/** Tope de instantáneas por proyecto para mantener el `.essai` bajo el límite de 820 KB en Firestore. */
export const MAX_VERSION_HISTORY = 15;

export const RESTORE_BACKUP_LABEL = 'Respaldo antes de restaurar';

export function computeProjectWordCount(project: EssayProject): number {
  if (hasActiveManualDraft(project)) {
    return countWords(project.manualDraft ?? '');
  }
  return (
    countWords(project.intro.content) +
    project.facets.reduce((acc, f) => acc + countWords(f.content), 0) +
    countWords(project.conclusion.content)
  );
}

export function createProjectVersionSnapshot(project: EssayProject): EssayVersionSnapshot {
  const snapshot: EssayVersionSnapshot = {
    intro: project.intro.content,
    facets: project.facets.map((f) => ({
      id: f.id,
      title: f.title,
      content: f.content,
    })),
    conclusion: project.conclusion.content,
  };
  if (typeof project.manualDraft === 'string') {
    snapshot.manualDraft = project.manualDraft;
  }
  return snapshot;
}

export function createProjectVersionEntry(
  project: EssayProject,
  label = 'Guardado manual',
  now: Date = new Date()
): EssayVersionEntry {
  const rand = Math.random().toString(36).slice(2, 7);
  return {
    id: `ver-${now.getTime()}-${rand}`,
    savedAt: now.toISOString(),
    label: label.trim() || 'Guardado manual',
    wordCount: computeProjectWordCount(project),
    snapshot: createProjectVersionSnapshot(project),
  };
}

export function normalizeVersionHistory(raw: unknown): EssayVersionEntry[] {
  if (!Array.isArray(raw)) return [];
  const valid: EssayVersionEntry[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const entry = item as Partial<EssayVersionEntry>;
    const snap = entry.snapshot as Partial<EssayVersionSnapshot> | undefined;
    if (!snap || typeof snap !== 'object') continue;

    const facets = Array.isArray(snap.facets)
      ? snap.facets
          .filter((f): f is { id: string; title: string; content: string } =>
            Boolean(f && typeof f === 'object' && typeof f.id === 'string')
          )
          .map((f) => ({
            id: f.id,
            title: typeof f.title === 'string' ? f.title : '',
            content: typeof f.content === 'string' ? f.content : '',
          }))
      : [];

    const normalizedSnap: EssayVersionSnapshot = {
      intro: typeof snap.intro === 'string' ? snap.intro : '',
      facets,
      conclusion: typeof snap.conclusion === 'string' ? snap.conclusion : '',
      ...(typeof snap.manualDraft === 'string' ? { manualDraft: snap.manualDraft } : {}),
    };

    valid.push({
      id:
        typeof entry.id === 'string' && entry.id.trim()
          ? entry.id
          : `ver-${valid.length + 1}`,
      savedAt:
        typeof entry.savedAt === 'string' && entry.savedAt.trim()
          ? entry.savedAt
          : new Date().toISOString(),
      label:
        typeof entry.label === 'string' && entry.label.trim()
          ? entry.label.trim()
          : 'Guardado manual',
      wordCount:
        typeof entry.wordCount === 'number' && Number.isFinite(entry.wordCount)
          ? Math.max(0, Math.round(entry.wordCount))
          : 0,
      snapshot: normalizedSnap,
    });
  }

  return valid.slice(0, MAX_VERSION_HISTORY);
}

/**
 * Agrega una nueva instantánea al inicio del historial y garantiza el tope máximo de 15 versiones.
 */
export function appendVersionSnapshot(
  project: EssayProject,
  label = 'Guardado manual',
  now: Date = new Date()
): { project: EssayProject; entry: EssayVersionEntry } {
  const entry = createProjectVersionEntry(project, label, now);
  const existing = project.versionHistory ?? [];
  const nextHistory = [entry, ...existing].slice(0, MAX_VERSION_HISTORY);
  return {
    entry,
    project: {
      ...project,
      updatedAt: now.toISOString(),
      versionHistory: nextHistory,
    },
  };
}

/**
 * Restaura una versión previa guardando primero un respaldo automático del estado actual
 * ("Respaldo antes de restaurar") para que la persona nunca pierda texto y pueda ir atrás o adelante.
 */
export function restoreProjectVersion(
  project: EssayProject,
  versionId: string,
  now: Date = new Date()
): { project: EssayProject; restored: EssayVersionEntry; backup: EssayVersionEntry } | null {
  const history = project.versionHistory ?? [];
  const target = history.find((v) => v.id === versionId);
  if (!target) return null;

  const backup = createProjectVersionEntry(project, RESTORE_BACKUP_LABEL, now);
  const nextHistory = [backup, ...history].slice(0, MAX_VERSION_HISTORY);

  const existingById = new Map(project.facets.map((f) => [f.id, f]));
  const restoredFacets: FacetBlock[] =
    target.snapshot.facets.length > 0
      ? target.snapshot.facets.map((sf) => {
          const prev = existingById.get(sf.id);
          if (prev) {
            return {
              ...prev,
              title: sf.title,
              content: sf.content,
            };
          }
          return {
            id: sf.id,
            title: sf.title,
            kind: 'juicio_propio',
            planNote: '',
            content: sf.content,
            linkedCardIds: [],
            citedSourceIds: [],
            reconnectsToTheme: true,
          };
        })
      : project.facets.map((f) => ({ ...f, content: '' }));

  const hasManual = typeof target.snapshot.manualDraft === 'string';

  const nextProject: EssayProject = {
    ...project,
    updatedAt: now.toISOString(),
    composeMode: hasManual ? 'free' : 'guided',
    manualDraft: hasManual ? target.snapshot.manualDraft : undefined,
    intro: {
      ...project.intro,
      content: target.snapshot.intro,
    },
    facets: restoredFacets,
    conclusion: {
      ...project.conclusion,
      content: target.snapshot.conclusion,
    },
    versionHistory: nextHistory,
  };

  return {
    project: nextProject,
    restored: target,
    backup,
  };
}
