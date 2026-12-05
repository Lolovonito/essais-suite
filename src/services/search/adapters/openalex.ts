import { classifyQuery, normalizeDoi } from '../queryRouter.ts';
import {
  DEFAULT_ADAPTER_TIMEOUT_MS,
  formatAuthorDisplay,
  parseAuthorName,
  stripHtmlTags,
  type AcademicSource,
  type AdapterRunOptions,
  type ClassifiedQuery,
} from '../types.ts';

interface OpenAlexLocation {
  landing_page_url?: string | null;
  pdf_url?: string | null;
  is_oa?: boolean;
  source?: { display_name?: string | null } | null;
}

interface OpenAlexWork {
  id?: string;
  title?: string | null;
  display_name?: string | null;
  publication_year?: number | null;
  language?: string | null;
  type?: string | null;
  doi?: string | null;
  authorships?: Array<{
    author?: { display_name?: string | null } | null;
  }>;
  primary_location?: OpenAlexLocation | null;
  best_oa_location?: OpenAlexLocation | null;
  locations?: OpenAlexLocation[] | null;
  open_access?: {
    is_oa?: boolean;
    oa_url?: string | null;
  } | null;
  biblio?: {
    volume?: string | null;
    issue?: string | null;
    first_page?: string | null;
    last_page?: string | null;
  } | null;
  abstract_inverted_index?: Record<string, number[]> | null;
}

export function reconstructAbstract(
  invertedIndex?: Record<string, number[]> | null
): string | null {
  if (!invertedIndex || typeof invertedIndex !== 'object') return null;

  const words: string[] = [];
  for (const [token, positions] of Object.entries(invertedIndex)) {
    if (!Array.isArray(positions)) continue;
    for (const pos of positions) {
      if (typeof pos === 'number' && Number.isInteger(pos) && pos >= 0) {
        words[pos] = token;
      }
    }
  }

  const joined = words.filter((w) => typeof w === 'string' && w.length > 0).join(' ');
  const clean = stripHtmlTags(joined);
  return clean || null;
}

function mapOpenAlexWork(work: OpenAlexWork): AcademicSource | null {
  const title = (work.title || work.display_name || '').replace(/\s+/g, ' ').trim();
  if (!title) return null;

  const structuredAuthors = (work.authorships ?? [])
    .map((a) => a.author?.display_name?.trim())
    .filter((name): name is string => Boolean(name))
    .slice(0, 20)
    .map(parseAuthorName);

  const authors = structuredAuthors.map(formatAuthorDisplay);
  const doi = normalizeDoi(work.doi ?? '');

  const allLocations: OpenAlexLocation[] = [
    ...(work.best_oa_location ? [work.best_oa_location] : []),
    ...(work.primary_location ? [work.primary_location] : []),
    ...(work.locations ?? []),
  ];

  const pdfCandidates = allLocations
    .map((l) => l.pdf_url)
    .filter((u): u is string => Boolean(u && u.trim()));
  const pdfUrl =
    pdfCandidates.find((u) => u.startsWith('https://') && !/\/article\/view\//i.test(u)) ||
    pdfCandidates.find((u) => u.startsWith('https://')) ||
    pdfCandidates[0] ||
    null;

  const urlCandidates = [
    work.open_access?.oa_url,
    ...allLocations.map((l) => l.landing_page_url),
    doi ? `https://doi.org/${doi}` : null,
  ].filter((u): u is string => Boolean(u && u.trim()));
  const url = urlCandidates.find((u) => u.startsWith('https://')) || urlCandidates[0] || null;

  const venue =
    work.primary_location?.source?.display_name?.trim() ||
    work.best_oa_location?.source?.display_name?.trim() ||
    'Repositorio Académico Abierto';

  const pages =
    work.biblio?.first_page && work.biblio?.last_page
      ? `${work.biblio.first_page}-${work.biblio.last_page}`
      : work.biblio?.first_page || undefined;

  const isOpenAccess = Boolean(
    work.open_access?.is_oa || work.open_access?.oa_url || pdfUrl || allLocations.some((l) => l.is_oa)
  );

  const rawId = (work.id || doi || title).replace('https://openalex.org/', '');

  return {
    id: `oa-${rawId}`,
    doi,
    title,
    authors: authors.length > 0 ? authors : ['Autor institucional'],
    year: typeof work.publication_year === 'number' ? work.publication_year : null,
    venue,
    abstract: reconstructAbstract(work.abstract_inverted_index),
    url,
    pdfUrl,
    provider: 'openalex',
    isOpenAccess,
    rawApaMetadata: {
      authorsStructured:
        structuredAuthors.length > 0
          ? structuredAuthors
          : [{ given: '', family: 'Autor institucional' }],
      volume: work.biblio?.volume || undefined,
      issue: work.biblio?.issue || undefined,
      pages,
      sourceType: work.type === 'book' ? 'book' : 'article',
      language: work.language || undefined,
    },
  };
}

export async function searchOpenAlex(
  input: string | ClassifiedQuery,
  options: AdapterRunOptions = {}
): Promise<AcademicSource[]> {
  const classified = typeof input === 'string' ? classifyQuery(input) : input;
  if (!classified.value) return [];

  const fetchImpl = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_ADAPTER_TIMEOUT_MS;

  if (classified.type === 'doi') {
    const endpoint = `https://api.openalex.org/works/https://doi.org/${encodeURIComponent(classified.value)}`;
    const res = await fetchImpl(endpoint, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.status === 404) return [];
    if (!res.ok) throw new Error(`OpenAlex HTTP ${res.status}`);
    const work = (await res.json()) as OpenAlexWork;
    const mapped = mapOpenAlexWork(work);
    return mapped ? [mapped] : [];
  }

  const filters: string[] = [];
  if (options.openAccessOnly) filters.push('is_oa:true');
  if (options.language && options.language !== 'all') {
    filters.push(`language:${options.language}`);
  }

  const params = new URLSearchParams({
    search: classified.value,
    'per-page': String(options.limit ?? 10),
  });
  if (filters.length > 0) {
    params.set('filter', filters.join(','));
  }

  const res = await fetchImpl(`https://api.openalex.org/works?${params.toString()}`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`OpenAlex HTTP ${res.status}`);

  const data = (await res.json()) as { results?: OpenAlexWork[] };
  return (data.results ?? [])
    .map(mapOpenAlexWork)
    .filter((item): item is AcademicSource => item !== null);
}
