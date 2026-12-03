import { normalizeProject } from './sampleProject.ts';
import type { EssayFigure, EssayProject } from './types.ts';

export const ESSAI_FILE_EXTENSION = '.essai';
export const ESSAI_FORMAT_ID = 'essai';
export const ESSAI_SCHEMA_VERSION = 1;

export const GUEST_MAX_ESSAYS = 2;
export const AUTH_MAX_ESSAYS = 10;

/** Margen seguro bajo el límite duro de 1 MiB (1,048,576 bytes) por documento de Firestore. */
export const MAX_FIRESTORE_DOC_BYTES = 820_000;

export interface EssaiDocument {
  format: typeof ESSAI_FORMAT_ID;
  schemaVersion: typeof ESSAI_SCHEMA_VERSION;
  updatedAt: string;
  project: EssayProject;
}

/** Elimina propiedades `undefined` de forma recursiva (Firestore rechaza `undefined`). */
export function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

/**
 * Optimiza figuras para almacenamiento compacto en `.essai` y Firestore:
 * si una figura ya tiene `svgMarkup` vectorial (Mermaid), omite el `pngDataUrl`
 * redundante porque se rasteriza al vuelo únicamente al exportar a `.docx`.
 */
export function compactProjectFiguresForStorage(project: EssayProject): EssayProject {
  if (!project.figures?.length) return project;
  const compactFigures: EssayFigure[] = project.figures.map((fig) => {
    if (fig.svgMarkup && fig.svgMarkup.trim().length > 0) {
      const rest = { ...fig };
      delete rest.pngDataUrl;
      return rest;
    }
    return fig;
  });
  return { ...project, figures: compactFigures };
}

export function serializeEssaiDocument(project: EssayProject): EssaiDocument {
  const normalized = compactProjectFiguresForStorage(normalizeProject(project));
  return stripUndefinedDeep<EssaiDocument>({
    format: ESSAI_FORMAT_ID,
    schemaVersion: ESSAI_SCHEMA_VERSION,
    updatedAt: normalized.updatedAt || new Date().toISOString(),
    project: normalized,
  });
}

export function parseEssaiDocument(rawText: string): EssayProject {
  const parsed = JSON.parse(rawText) as Record<string, unknown>;

  if (parsed && parsed.format === ESSAI_FORMAT_ID && parsed.project && typeof parsed.project === 'object') {
    return normalizeProject(parsed.project as Partial<EssayProject>);
  }

  // Retrocompatibilidad con archivos anteriores `.essais.json`
  if (parsed && parsed.meta && Array.isArray(parsed.facets)) {
    return normalizeProject(parsed as Partial<EssayProject>);
  }

  // Retrocompatibilidad con respaldos completos que contienen `projects[]`
  if (parsed && Array.isArray(parsed.projects) && parsed.projects.length > 0) {
    return normalizeProject(parsed.projects[0] as Partial<EssayProject>);
  }

  throw new Error('El archivo no corresponde al formato estándar .essai.');
}

export function estimateUtf8Bytes(value: unknown): number {
  const json = typeof value === 'string' ? value : JSON.stringify(value);
  return new TextEncoder().encode(json).length;
}

/**
 * Fusiona la biblioteca remota y local deduplicando por `id` (gana la versión más reciente
 * por `updatedAt`), ordenada por fecha descendente y respetando el límite permitido.
 */
export function mergeProjectLibraries(
  remote: EssayProject[],
  local: EssayProject[],
  maxEssays: number
): EssayProject[] {
  const byId = new Map<string, EssayProject>();

  for (const proj of [...local, ...remote]) {
    const normalized = normalizeProject(proj);
    const existing = byId.get(normalized.id);
    if (!existing) {
      byId.set(normalized.id, normalized);
      continue;
    }
    const existingTs = new Date(existing.updatedAt).getTime() || 0;
    const candidateTs = new Date(normalized.updatedAt).getTime() || 0;
    if (candidateTs >= existingTs) {
      byId.set(normalized.id, normalized);
    }
  }

  return Array.from(byId.values())
    .sort((a, b) => (new Date(b.updatedAt).getTime() || 0) - (new Date(a.updatedAt).getTime() || 0))
    .slice(0, maxEssays);
}
