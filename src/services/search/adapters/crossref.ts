import { classifyQuery, normalizeDoi } from '../queryRouter.ts';
import {
  DEFAULT_ADAPTER_TIMEOUT_MS,
  formatAuthorDisplay,
  stripHtmlTags,
  type AcademicSource,
  type AdapterRunOptions,
  type AuthorRecord,
  type ClassifiedQuery,
} from '../types.ts';

interface CrossrefAuthor {
  given?: string;
  family?: string;
  name?: string;
}

interface CrossrefLink {
  URL?: string;
  'content-type'?: string;
}

interface CrossrefLicense {
  URL?: string;
}

interface CrossrefItem {
  DOI?: string;
  URL?: string;
  type?: string;
  title?: string[];
  'container-title'?: string[];
  publisher?: string;
  author?: CrossrefAuthor[];
  issued?: { 'date-parts'?: number[][] };
  published?: { 'date-parts'?: number[][] };
  volume?: string;
  issue?: string;
  page?: string;
  abstract?: string;
  language?: string;
  link?: CrossrefLink[];
  license?: CrossrefLicense[];
}

function isOpenAccessLicense(licenses?: CrossrefLicense[]): boolean {
  if (!Array.isArray(licenses)) return false;
  return licenses.some((lic) => {
    const u = lic.URL?.toLowerCase() ?? '';
    return u.includes('creativecommons.org') || u.includes('/open-access');
  });
}

function mapCrossrefItem(item: CrossrefItem): AcademicSource | null {
  const title = (item.title?.[0] ?? '').replace(/\s+/g, ' ').trim();
  if (!title) return null;

  const doi = normalizeDoi(item.DOI ?? '');
  const structuredAuthors: AuthorRecord[] = (item.author ?? [])
    .slice(0, 20)
    .map((a) => ({
      given: (a.given ?? '').trim(),
      family: (a.family ?? a.name ?? '').trim() || 'Autor académico',
    }))
    .filter((a) => Boolean(a.family || a.given));

  const authors = structuredAuthors.map(formatAuthorDisplay);
  const dateParts = item.issued?.['date-parts']?.[0] ?? item.published?.['date-parts']?.[0];
  const year = typeof dateParts?.[0] === 'number' ? dateParts[0] : null;
  const venue =
    item['container-title']?.[0]?.trim() || item.publisher?.trim() || 'Publicación científica';

  const pdfLinks = (item.link ?? [])
    .filter((l) => {
      const ct = (l['content-type'] ?? '').toLowerCase();
      const u = (l.URL ?? '').toLowerCase();
      return ct.includes('pdf') || /\.pdf(\?|#|$)/i.test(u);
    })
    .map((l) => l.URL)
    .filter((u): u is string => Boolean(u));

  const pdfUrl = pdfLinks.find((u) => u.startsWith('https://')) || pdfLinks[0] || null;
  const url = item.URL?.trim() || (doi ? `https://doi.org/${doi}` : null);
  const cleanAbstract = item.abstract ? stripHtmlTags(item.abstract) : '';
  const isOpenAccess = Boolean(pdfUrl || isOpenAccessLicense(item.license));

  return {
    id: `cr-${(doi || title).replace(/[^a-z0-9]/gi, '-').slice(0, 64)}`,
    doi,
    title,
    authors: authors.length > 0 ? authors : ['Autor académico'],
    year,
    venue,
    abstract: cleanAbstract || null,
    url,
    pdfUrl,
    provider: 'crossref',
    isOpenAccess,
    rawApaMetadata: {
      authorsStructured:
        structuredAuthors.length > 0 ? structuredAuthors : [{ given: '', family: 'Autor académico' }],
      volume: item.volume || undefined,
      issue: item.issue || undefined,
      pages: item.page || undefined,
      publisher: item.publisher || undefined,
      sourceType: item.type === 'book' || item.type === 'monograph' ? 'book' : 'article',
      language: item.language || undefined,
    },
  };
}

export async function searchCrossref(
  input: string | ClassifiedQuery,
  options: AdapterRunOptions = {}
): Promise<AcademicSource[]> {
  const classified = typeof input === 'string' ? classifyQuery(input) : input;
  if (!classified.value) return [];

  const fetchImpl = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_ADAPTER_TIMEOUT_MS;

  if (classified.type === 'doi') {
    const endpoint = `https://api.crossref.org/works/${encodeURIComponent(classified.value)}`;
    const res = await fetchImpl(endpoint, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.status === 404) return [];
    if (!res.ok) throw new Error(`Crossref HTTP ${res.status}`);
    const json = (await res.json()) as { message?: CrossrefItem };
    const mapped = json.message ? mapCrossrefItem(json.message) : null;
    return mapped ? [mapped] : [];
  }

  const params = new URLSearchParams({
    query: classified.value,
    rows: String(options.limit ?? 8),
  });

  const res = await fetchImpl(`https://api.crossref.org/works?${params.toString()}`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`Crossref HTTP ${res.status}`);

  const json = (await res.json()) as { message?: { items?: CrossrefItem[] } };
  const items = json.message?.items ?? [];
  return items
    .map(mapCrossrefItem)
    .filter((item): item is AcademicSource => item !== null);
}
