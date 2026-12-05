import { getDocumentTypeSpec } from '../config/documentTypes.ts';
import {
  formatApaReference,
  getSortedBibliography,
  isBlockQuote,
  type FormattedReferenceParts,
} from './apa.ts';
import { hasActiveManualDraft } from './editorTools.ts';
import { resolveDocumentCover, type CoverMetaEntry } from './institutionalCover.ts';
import { normalizeProject } from './sampleProject.ts';
import type {
  DocumentKind,
  EssayFigure,
  EssayProject,
  EssayTable,
  UserProfile,
} from './types.ts';

export const ESSAI_FILE_EXTENSION = '.essai';
export const ESSAI_FORMAT_ID = 'essai';
export const ESSAI_SCHEMA_VERSION = 1;

export const GUEST_MAX_ESSAYS = 2;
export const AUTH_MAX_ESSAYS = 10;

/** Margen seguro bajo el límite duro de 1 MiB (1,048,576 bytes) por documento de Firestore. */
export const MAX_FIRESTORE_DOC_BYTES = 820_000;

export interface EssaiLayoutSpec {
  pageSize: 'letter';
  widthIn: number;
  heightIn: number;
  marginsIn: { top: number; right: number; bottom: number; left: number };
  headerOffsetIn: number;
  fontFamily: string;
  fontSizePt: number;
  lineHeight: number;
  indentIn: number;
  coverTopOffsetIn: number;
  coverTitleGapIn: number;
  figureMaxWidthIn: number;
  colors: {
    paper: string;
    ink: string;
    link: string;
    rule: string;
  };
}

/** Contrato visual único APA 7 US Letter compartido 1:1 por Web, PDF y Word (.docx). */
export const ESSAI_LAYOUT_SPEC: EssaiLayoutSpec = {
  pageSize: 'letter',
  widthIn: 8.5,
  heightIn: 11,
  marginsIn: { top: 1, right: 1, bottom: 1, left: 1 },
  headerOffsetIn: 0.5,
  fontFamily: 'Times New Roman',
  fontSizePt: 12,
  lineHeight: 2,
  indentIn: 0.5,
  coverTopOffsetIn: 1.5,
  coverTitleGapIn: 0.333,
  figureMaxWidthIn: 5.625, // 540px @ 96dpi (centrado dentro de 6.5in de ancho útil)
  colors: {
    paper: '#FFFFFF',
    ink: '#000000',
    link: '#1A4B84',
    rule: '#000000',
  },
};

export interface EssaiDocument {
  format: typeof ESSAI_FORMAT_ID;
  schemaVersion: typeof ESSAI_SCHEMA_VERSION;
  updatedAt: string;
  layout: EssaiLayoutSpec;
  project: EssayProject;
}

export interface RenderedParagraph {
  key: string;
  blockId: string;
  text: string;
  isBlockQuote: boolean;
  isHeading?: boolean;
  headingLevel?: 1 | 2;
}

export interface EssaiRenderModel {
  layout: EssaiLayoutSpec;
  documentType: DocumentKind;
  documentLabel: string;
  fullTitle: string;
  coverLines: string[];
  coverHeaderLines: string[];
  coverDocumentLabel?: string;
  coverMetaEntries: CoverMetaEntry[];
  coverDateLine?: string;
  coverLogoDataUrl?: string;
  coverLogoWidth?: number;
  coverLogoHeight?: number;
  usesInstitutionalCover?: boolean;
  abstractHeading?: string;
  abstractText?: string;
  blockOrder: string[];
  paragraphs: RenderedParagraph[];
  figures: EssayFigure[];
  tables: EssayTable[];
  useApaBibliography: boolean;
  references: FormattedReferenceParts[];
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
    layout: {
      ...ESSAI_LAYOUT_SPEC,
      marginsIn: { ...ESSAI_LAYOUT_SPEC.marginsIn },
      colors: { ...ESSAI_LAYOUT_SPEC.colors },
    },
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

/**
 * Construye el modelo determinista de maquetación directamente desde un `.essai`.
 * Es la única fuente de verdad usada por Vista Previa Web, PDF y Word (.docx) para
 * garantizar paridad exacta en portada, párrafos, citas, figuras, tablas y referencias.
 */
export function buildEssaiRenderModel(
  doc: EssaiDocument,
  options?: { institutionalProfile?: UserProfile | null }
): EssaiRenderModel {
  const project = doc.project;
  const docType: DocumentKind = project.meta.documentType ?? 'ensayo';
  const docSpec = getDocumentTypeSpec(docType);
  const { exportProfile } = docSpec;

  const layout: EssaiLayoutSpec = {
    ...ESSAI_LAYOUT_SPEC,
    ...(doc.layout ?? {}),
    marginsIn: { ...ESSAI_LAYOUT_SPEC.marginsIn, ...(doc.layout?.marginsIn ?? {}) },
    colors: { ...ESSAI_LAYOUT_SPEC.colors, ...(doc.layout?.colors ?? {}) },
  };

  const baseTitle = project.meta.title.trim() || `Mi ${docSpec.label.toLowerCase()}`;
  const sub = project.meta.subtitle.trim();
  const fullTitle = sub
    ? /[?!.]$/.test(baseTitle)
      ? `${baseTitle} ${sub}`
      : `${baseTitle}: ${sub}`
    : baseTitle;

  const resolvedCover = resolveDocumentCover(project, options?.institutionalProfile);
  const coverLines = resolvedCover.coverLines;

  let abstractText: string | undefined;
  if (exportProfile.includeAbstractBlock) {
    const abstractParts = [
      project.etapa3.refinedProblem.trim() || project.etapa1.initialProblem.trim(),
      project.etapa3.personalPosture.trim(),
      project.etapa3.reflectionAfterResearch.trim(),
    ].filter(Boolean);
    if (abstractParts.length > 0) {
      abstractText = abstractParts.join(' ');
    }
  }

  let blockOrder: string[] = [];
  const paragraphs: RenderedParagraph[] = [];

  if (hasActiveManualDraft(project)) {
    blockOrder = ['manual'];
    const manualLines = (project.manualDraft ?? '')
      .replace(/\r\n/g, '\n')
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean);

    manualLines.forEach((rawLine, idx) => {
      const h3Match = rawLine.match(/^###\s+(.+)$/);
      if (h3Match) {
        paragraphs.push({
          key: `manual-h3-${idx}`,
          blockId: 'manual',
          text: h3Match[1].trim(),
          isBlockQuote: false,
          isHeading: true,
          headingLevel: 2,
        });
        return;
      }
      const h2Match = rawLine.match(/^#{1,2}\s+(.+)$/);
      if (h2Match) {
        paragraphs.push({
          key: `manual-h2-${idx}`,
          blockId: 'manual',
          text: h2Match[1].trim(),
          isBlockQuote: false,
          isHeading: true,
          headingLevel: 1,
        });
        return;
      }
      const isMarkdownQuote = /^>\s+/.test(rawLine);
      const para = isMarkdownQuote ? rawLine.replace(/^>\s+/, '').trim() : rawLine;
      if (!para) return;
      const startsQuoted = para.startsWith('«') || para.startsWith('"') || para.startsWith('“');
      const blockQuote = isMarkdownQuote || (startsQuoted && isBlockQuote(para));
      paragraphs.push({
        key: `manual-${idx}`,
        blockId: 'manual',
        text: !isMarkdownQuote && blockQuote ? para.replace(/^[«"“]|[»"”]$/g, '') : para,
        isBlockQuote: blockQuote,
      });
    });
  } else {
    const rawBlocks: Array<{ prefix: string; blockId: string; heading?: string; content: string }> = [
      {
        prefix: 'intro',
        blockId: 'intro',
        heading: exportProfile.useSectionHeadings ? exportProfile.introHeading : undefined,
        content: project.intro.content,
      },
      ...project.facets.map((f, idx) => ({
        prefix: f.id,
        blockId: f.id,
        heading: exportProfile.useSectionHeadings
          ? f.title.trim() || `Apartado ${idx + 1}`
          : undefined,
        content: f.content,
      })),
      {
        prefix: 'conc',
        blockId: 'conclusion',
        heading: exportProfile.useSectionHeadings ? exportProfile.conclusionHeading : undefined,
        content: project.conclusion.content,
      },
    ];
    blockOrder = rawBlocks.map((b) => b.blockId);

    for (const block of rawBlocks) {
      const parts = block.content
        .split(/\n+/)
        .map((p) => p.trim())
        .filter(Boolean);

      if (parts.length > 0 && block.heading) {
        paragraphs.push({
          key: `${block.prefix}-heading`,
          blockId: block.blockId,
          text: block.heading,
          isBlockQuote: false,
          isHeading: true,
          headingLevel: 1,
        });
      }

      parts.forEach((para, idx) => {
        const startsQuoted = para.startsWith('«') || para.startsWith('"') || para.startsWith('“');
        const blockQuote = startsQuoted && isBlockQuote(para);
        paragraphs.push({
          key: `${block.prefix}-${idx}`,
          blockId: block.blockId,
          text: blockQuote ? para.replace(/^[«"“]|[»"”]$/g, '') : para,
          isBlockQuote: blockQuote,
        });
      });
    }
  }

  const bibliography = project.meta.useApaBibliography ? getSortedBibliography(project) : [];
  const references = bibliography.map(formatApaReference);

  return {
    layout,
    documentType: docType,
    documentLabel: docSpec.cardTitle,
    fullTitle,
    coverLines,
    coverHeaderLines: resolvedCover.headerLines,
    coverDocumentLabel: resolvedCover.documentTypeLabel,
    coverMetaEntries: resolvedCover.metaEntries,
    coverDateLine: resolvedCover.dateLine,
    coverLogoDataUrl: resolvedCover.logoDataUrl,
    coverLogoWidth: resolvedCover.logoWidth,
    coverLogoHeight: resolvedCover.logoHeight,
    usesInstitutionalCover: resolvedCover.enabled,
    abstractHeading: abstractText ? exportProfile.abstractHeading : undefined,
    abstractText,
    blockOrder,
    paragraphs,
    figures: project.figures ?? [],
    tables: project.tables ?? [],
    useApaBibliography: project.meta.useApaBibliography,
    references,
  };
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
