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

interface DoajRecord {
  id: string;
  bibjson?: {
    title?: string;
    year?: string | number;
    abstract?: string;
    author?: Array<{ name?: string }>;
    journal?: {
      title?: string;
      volume?: string;
      number?: string;
      publisher?: string;
      language?: string[];
    };
    link?: Array<{ url?: string; type?: string; content_type?: string }>;
    identifier?: Array<{ type?: string; id?: string }>;
  };
}

function mapDoajRecord(record: DoajRecord): AcademicSource | null {
  const b = record.bibjson;
  const title = (b?.title ?? '').replace(/\s+/g, ' ').trim();
  if (!title) return null;

  const rawDoi = b?.identifier?.find((i) => i.type?.toLowerCase() === 'doi')?.id ?? '';
  const doi = normalizeDoi(rawDoi);

  const structuredAuthors = (b?.author ?? [])
    .map((a) => a.name?.trim())
    .filter((n): n is string => Boolean(n))
    .slice(0, 20)
    .map(parseAuthorName);
  const authors = structuredAuthors.map(formatAuthorDisplay);

  const links = b?.link ?? [];
  const fulltext = links.find((l) => l.type === 'fulltext')?.url || links[0]?.url || null;
  const pdfCandidate =
    links.find(
      (l) =>
        l.content_type?.toLowerCase().includes('pdf') ||
        (l.url && /\.pdf(\?|#|$)/i.test(l.url))
    )?.url || null;

  const parsedYear = b?.year ? Number(b.year) : NaN;
  const year = Number.isFinite(parsedYear) && parsedYear > 0 ? parsedYear : null;
  const cleanAbstract = b?.abstract ? stripHtmlTags(b.abstract) : '';

  return {
    id: `doaj-${record.id}`,
    doi,
    title,
    authors: authors.length > 0 ? authors : ['Autor académico'],
    year,
    venue: b?.journal?.title?.trim() || 'Revista DOAJ Acceso Abierto',
    abstract: cleanAbstract || null,
    url: fulltext || (doi ? `https://doi.org/${doi}` : null),
    pdfUrl: pdfCandidate,
    provider: 'doaj',
    isOpenAccess: true,
    rawApaMetadata: {
      authorsStructured:
        structuredAuthors.length > 0
          ? structuredAuthors
          : [{ given: '', family: 'Autor académico' }],
      volume: b?.journal?.volume || undefined,
      issue: b?.journal?.number || undefined,
      publisher: b?.journal?.publisher || undefined,
      sourceType: 'article',
      language: b?.journal?.language?.[0] || undefined,
    },
  };
}

export async function searchDoaj(
  input: string | ClassifiedQuery,
  options: AdapterRunOptions = {}
): Promise<AcademicSource[]> {
  const classified = typeof input === 'string' ? classifyQuery(input) : input;
  if (!classified.value) return [];

  const fetchImpl = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_ADAPTER_TIMEOUT_MS;
  const queryTerm = classified.type === 'doi' ? `doi:${classified.value}` : classified.value;
  const pageSize = options.limit ?? 8;

  const endpoint = `https://doaj.org/api/search/articles/${encodeURIComponent(queryTerm)}?pageSize=${pageSize}`;
  const res = await fetchImpl(endpoint, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (res.status === 404) return [];
  if (!res.ok) throw new Error(`DOAJ HTTP ${res.status}`);

  const data = (await res.json()) as { results?: DoajRecord[] };
  return (data.results ?? [])
    .map(mapDoajRecord)
    .filter((item): item is AcademicSource => item !== null);
}
