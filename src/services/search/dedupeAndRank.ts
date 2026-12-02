import { normalizeDoi } from './queryRouter.ts';
import type { AcademicSource } from './types.ts';

const GENERIC_VENUES = new Set([
  'repositorio académico abierto',
  'publicación científica',
  'revista científica',
  'revista doaj acceso abierto',
  'sin revista',
  '',
]);

const GENERIC_AUTHORS = new Set([
  'autor institucional',
  'autor académico',
  'anónimo',
  '',
]);

export function normalizeTitleKey(title: string): string {
  return title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasRealAuthors(authors: string[]): boolean {
  return authors.some((a) => !GENERIC_AUTHORS.has(a.trim().toLowerCase()));
}

function isSpecificVenue(venue: string): boolean {
  return !GENERIC_VENUES.has(venue.trim().toLowerCase());
}

export function computeCompletenessScore(source: AcademicSource): number {
  let score = 0;

  if (source.pdfUrl) {
    score += source.pdfUrl.startsWith('https://') ? 32 : 26;
  }

  const absLen = source.abstract?.trim().length ?? 0;
  if (absLen >= 220) score += 25;
  else if (absLen >= 60) score += 16;
  else if (absLen > 0) score += 8;

  if (source.doi) score += 15;
  if (hasRealAuthors(source.authors)) score += 10;
  if (source.year !== null) score += 8;
  if (isSpecificVenue(source.venue)) score += 6;
  if (source.url) score += 6;

  if (source.rawApaMetadata.volume) score += 2;
  if (source.rawApaMetadata.issue) score += 1;
  if (source.rawApaMetadata.pages) score += 2;
  if (source.rawApaMetadata.sourceType !== 'encyclopedia') score += 5;

  return score;
}

function pickBetterUrl(a: string | null, b: string | null): string | null {
  if (!a) return b;
  if (!b) return a;
  if (a.startsWith('https://') && !b.startsWith('https://')) return a;
  if (b.startsWith('https://') && !a.startsWith('https://')) return b;
  return a;
}

function pickLongerText(a: string | null, b: string | null): string | null {
  const cleanA = a?.trim() ?? '';
  const cleanB = b?.trim() ?? '';
  if (!cleanA) return cleanB || null;
  if (!cleanB) return cleanA;
  return cleanB.length > cleanA.length ? cleanB : cleanA;
}

export function mergeAcademicSources(
  base: AcademicSource,
  incoming: AcademicSource
): AcademicSource {
  const baseScore = computeCompletenessScore(base);
  const incomingScore = computeCompletenessScore(incoming);

  const primary =
    incomingScore > baseScore &&
    (incoming.provider !== 'wikipedia' || base.provider === 'wikipedia')
      ? incoming
      : base;
  const secondary = primary === base ? incoming : base;

  const authors = hasRealAuthors(primary.authors)
    ? primary.authors.length >= secondary.authors.length || !hasRealAuthors(secondary.authors)
      ? primary.authors
      : secondary.authors
    : secondary.authors;

  const authorsStructured =
    primary.rawApaMetadata.authorsStructured.length >=
      secondary.rawApaMetadata.authorsStructured.length &&
    hasRealAuthors(primary.authors)
      ? primary.rawApaMetadata.authorsStructured
      : hasRealAuthors(secondary.authors)
        ? secondary.rawApaMetadata.authorsStructured
        : primary.rawApaMetadata.authorsStructured;

  const venue = isSpecificVenue(primary.venue)
    ? primary.venue
    : isSpecificVenue(secondary.venue)
      ? secondary.venue
      : primary.venue;

  return {
    id: primary.id,
    doi: primary.doi ?? secondary.doi,
    title: primary.title.length >= secondary.title.length ? primary.title : secondary.title,
    authors,
    year: primary.year ?? secondary.year,
    venue,
    abstract: pickLongerText(primary.abstract, secondary.abstract),
    url: pickBetterUrl(primary.url, secondary.url),
    pdfUrl: pickBetterUrl(primary.pdfUrl, secondary.pdfUrl),
    provider: primary.provider,
    isOpenAccess: base.isOpenAccess || incoming.isOpenAccess,
    rawApaMetadata: {
      authorsStructured,
      volume: primary.rawApaMetadata.volume ?? secondary.rawApaMetadata.volume,
      issue: primary.rawApaMetadata.issue ?? secondary.rawApaMetadata.issue,
      pages: primary.rawApaMetadata.pages ?? secondary.rawApaMetadata.pages,
      publisher: primary.rawApaMetadata.publisher ?? secondary.rawApaMetadata.publisher,
      sourceType:
        primary.rawApaMetadata.sourceType !== 'encyclopedia'
          ? primary.rawApaMetadata.sourceType
          : secondary.rawApaMetadata.sourceType,
      language: primary.rawApaMetadata.language ?? secondary.rawApaMetadata.language,
    },
  };
}

export function dedupeAndRank(sources: AcademicSource[]): AcademicSource[] {
  const merged: AcademicSource[] = [];
  const doiToIndex = new Map<string, number>();
  const titleYearToIndex = new Map<string, number>();

  for (const rawItem of sources) {
    const doi = rawItem.doi ? normalizeDoi(rawItem.doi) : null;
    const item: AcademicSource = doi === rawItem.doi ? rawItem : { ...rawItem, doi };
    const titleKey = normalizeTitleKey(item.title);
    const titleYearKey = titleKey ? `${titleKey}::${item.year ?? ''}` : '';

    let matchIdx: number | undefined;
    if (doi && doiToIndex.has(doi)) {
      matchIdx = doiToIndex.get(doi);
    } else if (titleYearKey && titleYearToIndex.has(titleYearKey)) {
      const candidateIdx = titleYearToIndex.get(titleYearKey)!;
      const candidate = merged[candidateIdx];
      // Merge when either record lacks a DOI, or when DOIs match
      if (!doi || !candidate.doi || doi === candidate.doi) {
        matchIdx = candidateIdx;
      }
    }

    if (matchIdx !== undefined) {
      const combined = mergeAcademicSources(merged[matchIdx], item);
      merged[matchIdx] = combined;
      if (combined.doi) doiToIndex.set(combined.doi, matchIdx);
      if (titleYearKey) titleYearToIndex.set(titleYearKey, matchIdx);
    } else {
      const idx = merged.length;
      merged.push(item);
      if (doi) doiToIndex.set(doi, idx);
      if (titleYearKey) titleYearToIndex.set(titleYearKey, idx);
    }
  }

  return merged.sort((a, b) => {
    if (a.isOpenAccess !== b.isOpenAccess) {
      return a.isOpenAccess ? -1 : 1;
    }
    const scoreDiff = computeCompletenessScore(b) - computeCompletenessScore(a);
    if (scoreDiff !== 0) return scoreDiff;
    return (b.year ?? 0) - (a.year ?? 0);
  });
}
