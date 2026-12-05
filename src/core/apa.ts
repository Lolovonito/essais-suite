import type { AcademicSource, AuthorName, EssayProject } from './types.ts';

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function isBlockQuote(text: string): boolean {
  return countWords(text) >= 40;
}

function initials(given: string): string {
  return given
    .trim()
    .split(/[\s-]+/)
    .filter(Boolean)
    .map((part) => `${part[0].toUpperCase()}.`)
    .join(' ');
}

function formatSingleAuthorRef(a: AuthorName): string {
  const init = initials(a.given);
  return init ? `${a.family}, ${init}` : a.family;
}

export function formatAuthorsReference(authors: AuthorName[]): string {
  if (!authors.length) return 'Autor desconocido';
  if (authors.length === 1) return formatSingleAuthorRef(authors[0]);
  if (authors.length <= 20) {
    const head = authors.slice(0, -1).map(formatSingleAuthorRef).join(', ');
    return `${head} y ${formatSingleAuthorRef(authors[authors.length - 1])}`;
  }
  const first19 = authors.slice(0, 19).map(formatSingleAuthorRef).join(', ');
  return `${first19}, ... ${formatSingleAuthorRef(authors[authors.length - 1])}`;
}

export function formatAuthorsInText(authors: AuthorName[]): string {
  if (!authors.length) return 'Anónimo';
  if (authors.length === 1) return authors[0].family;
  if (authors.length === 2) return `${authors[0].family} y ${authors[1].family}`;
  return `${authors[0].family} et al.`;
}

export function formatShortSourceBadge(source: AcademicSource): string {
  const year = source.year ?? 's. f.';
  return `${formatAuthorsInText(source.authors)}, ${year}`;
}

export function formatNarrativeCitation(source: AcademicSource, locator?: string): string {
  const year = source.year ?? 's. f.';
  const loc = locator?.trim() ? `, ${locator.trim()}` : '';
  return `${formatAuthorsInText(source.authors)} (${year}${loc})`;
}

export function formatParentheticalCitation(source: AcademicSource, locator?: string): string {
  const year = source.year ?? 's. f.';
  const loc = locator?.trim() ? `, ${locator.trim()}` : '';
  return `(${formatAuthorsInText(source.authors)}, ${year}${loc})`;
}

export interface FormattedReferenceParts {
  id: string;
  authorsAndYear: string;
  title: string;
  italicTitle: boolean;
  venueItalic: string;
  venueRest: string;
  url?: string;
}

function endWithPeriod(text: string): string {
  const clean = text.trim();
  if (!clean) return '';
  return /[.?!]$/.test(clean) ? clean : `${clean}.`;
}

function normalizePageRange(pages: string): string {
  return pages.trim().replace(/(\d)\s*-\s*(\d)/g, '$1–$2');
}

export function formatApaReference(source: AcademicSource): FormattedReferenceParts {
  const authorsText = formatAuthorsReference(source.authors);
  const yearText = source.year ? `(${source.year}).` : '(s. f.).';
  const cleanDoi = source.doi
    ? source.doi.startsWith('http')
      ? source.doi
      : `https://doi.org/${source.doi.replace(/^doi:\s*/i, '')}`
    : undefined;
  const link = cleanDoi || source.openAccessUrl || source.pdfUrl;
  const formattedTitle = endWithPeriod(source.title);

  if (source.sourceType === 'encyclopedia') {
    return {
      id: source.id,
      authorsAndYear: `${authorsText} ${yearText}`,
      title: formattedTitle,
      italicTitle: false,
      venueItalic: 'En Wikipedia.',
      venueRest: '',
      url: link,
    };
  }

  if (source.sourceType === 'book') {
    return {
      id: source.id,
      authorsAndYear: `${authorsText} ${yearText}`,
      title: formattedTitle,
      italicTitle: true,
      venueItalic: '',
      venueRest: source.venue ? endWithPeriod(source.venue) : '',
      url: link,
    };
  }

  const vol = source.volume ? `, ${source.volume}` : '';
  const issue = source.issue ? `(${source.issue})` : '';
  const pages = source.pages ? `, ${normalizePageRange(source.pages)}` : '';

  return {
    id: source.id,
    authorsAndYear: `${authorsText} ${yearText}`,
    title: formattedTitle,
    italicTitle: false,
    venueItalic: `${source.venue}${vol}`,
    venueRest: `${issue}${pages}.`,
    url: link,
  };
}

export function collectUsedSourceIds(project: EssayProject): Set<string> {
  const used = new Set<string>();
  project.intro.citedSourceIds.forEach((id) => used.add(id));
  project.conclusion.citedSourceIds.forEach((id) => used.add(id));

  const cardMap = new Map(project.cards.map((c) => [c.id, c]));
  for (const facet of project.facets) {
    facet.citedSourceIds.forEach((id) => used.add(id));
    for (const cardId of facet.linkedCardIds) {
      const card = cardMap.get(cardId);
      if (card?.sourceId) used.add(card.sourceId);
    }
  }

  // Also detect inline textual mentions "(Apellido, Año)" or "Apellido (Año)" for safety
  const fullText =
    typeof project.manualDraft === 'string'
      ? project.manualDraft
      : [
          project.intro.content,
          ...project.facets.map((f) => f.content),
          project.conclusion.content,
        ].join(' ');

  for (const src of project.sources) {
    if (!src.authors.length) continue;
    const family = src.authors[0].family;
    const yr = src.year ? String(src.year) : 's. f.';
    if (fullText.includes(family) && fullText.includes(yr)) {
      used.add(src.id);
    }
  }
  return used;
}

export function getSortedBibliography(project: EssayProject): AcademicSource[] {
  const used = collectUsedSourceIds(project);
  const excluded = new Set(project.excludedBibliographySourceIds ?? []);
  return project.sources
    .filter((s) => used.has(s.id) && !excluded.has(s.id))
    .sort((a, b) => {
      const famA = (a.authors[0]?.family ?? a.title).toLowerCase();
      const famB = (b.authors[0]?.family ?? b.title).toLowerCase();
      if (famA !== famB) return famA.localeCompare(famB, 'es');
      return (a.year ?? 0) - (b.year ?? 0);
    });
}
