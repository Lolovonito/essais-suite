import { classifyQuery } from '../queryRouter.ts';
import {
  DEFAULT_ADAPTER_TIMEOUT_MS,
  stripHtmlTags,
  type AcademicSource,
  type AdapterRunOptions,
  type ClassifiedQuery,
} from '../types.ts';

interface WikipediaSearchPage {
  id: number;
  key: string;
  title: string;
  excerpt?: string;
  description?: string | null;
}

interface WikipediaSummaryResponse {
  pageid?: number;
  title?: string;
  extract?: string;
  description?: string;
  content_urls?: {
    desktop?: { page?: string };
  };
}

function extractWikipediaUrlParts(rawUrl: string): { lang: string; slug: string } | null {
  try {
    const parsed = new URL(rawUrl);
    const hostMatch = parsed.hostname.match(/^([a-z]{2,3})\.wikipedia\.org$/i);
    const pathMatch = parsed.pathname.match(/^\/wiki\/(.+)$/);
    if (!hostMatch || !pathMatch) return null;
    return {
      lang: hostMatch[1].toLowerCase(),
      slug: decodeURIComponent(pathMatch[1]),
    };
  } catch {
    return null;
  }
}

export async function searchWikipedia(
  input: string | ClassifiedQuery,
  options: AdapterRunOptions = {}
): Promise<AcademicSource[]> {
  const classified = typeof input === 'string' ? classifyQuery(input) : input;
  if (!classified.value || classified.type === 'doi') return [];

  const fetchImpl = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_ADAPTER_TIMEOUT_MS;
  const defaultLang = options.language === 'en' ? 'en' : 'es';
  const currentYear = new Date().getFullYear();

  if (classified.type === 'url') {
    const wikiUrl = extractWikipediaUrlParts(classified.value);
    if (!wikiUrl) return [];

    const endpoint = `https://${wikiUrl.lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(wikiUrl.slug)}`;
    const res = await fetchImpl(endpoint, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.status === 404) return [];
    if (!res.ok) throw new Error(`Wikipedia HTTP ${res.status}`);

    const summary = (await res.json()) as WikipediaSummaryResponse;
    const title = summary.title?.trim();
    if (!title) return [];

    return [
      {
        id: `wiki-${wikiUrl.lang}-${summary.pageid ?? wikiUrl.slug}`,
        doi: null,
        title,
        authors: ['Colaboradores de Wikipedia'],
        year: currentYear,
        venue: 'Wikipedia, enciclopedia abierta',
        abstract: summary.extract?.trim() || summary.description?.trim() || null,
        url:
          summary.content_urls?.desktop?.page ||
          `https://${wikiUrl.lang}.wikipedia.org/wiki/${encodeURIComponent(wikiUrl.slug)}`,
        pdfUrl: null,
        provider: 'wikipedia',
        isOpenAccess: true,
        rawApaMetadata: {
          authorsStructured: [{ given: '', family: 'Colaboradores de Wikipedia' }],
          sourceType: 'encyclopedia',
          language: wikiUrl.lang,
        },
      },
    ];
  }

  const limit = Math.min(options.limit ?? 5, 10);
  const endpoint = `https://${defaultLang}.wikipedia.org/w/rest.php/v1/search/page?q=${encodeURIComponent(classified.value)}&limit=${limit}`;
  const res = await fetchImpl(endpoint, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`Wikipedia HTTP ${res.status}`);

  const data = (await res.json()) as { pages?: WikipediaSearchPage[] };
  return (data.pages ?? [])
    .filter((p) => Boolean(p.title?.trim()))
    .map((p): AcademicSource => {
      const cleanExcerpt = p.excerpt ? stripHtmlTags(p.excerpt) : '';
      const cleanDesc = p.description ? stripHtmlTags(p.description) : '';
      const abstract = cleanExcerpt || cleanDesc || null;

      return {
        id: `wiki-${defaultLang}-${p.id}`,
        doi: null,
        title: p.title.trim(),
        authors: ['Colaboradores de Wikipedia'],
        year: currentYear,
        venue: 'Wikipedia, enciclopedia abierta',
        abstract,
        url: `https://${defaultLang}.wikipedia.org/wiki/${encodeURIComponent(p.key || p.title)}`,
        pdfUrl: null,
        provider: 'wikipedia',
        isOpenAccess: true,
        rawApaMetadata: {
          authorsStructured: [{ given: '', family: 'Colaboradores de Wikipedia' }],
          sourceType: 'encyclopedia',
          language: defaultLang,
        },
      };
    });
}
