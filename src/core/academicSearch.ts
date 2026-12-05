import { classifyQuery, normalizeDoi, searchAcademicSources } from '../services/search/searchEngine.ts';
import type { AcademicSource as FederatedSource, QueryKind } from '../services/search/types.ts';
import type { AcademicSource } from './types.ts';

export type LanguageFilter = 'all' | 'es' | 'en';
export type CatalogMode = 'academico' | 'enciclopedia' | 'todo';

export type EmbedCapability = 'pdf_direct' | 'blocked_by_publisher' | 'try_embed';

const FRAME_BLOCKED_HOSTS = [
  'doi.org',
  'springer.com',
  'scielo.',
  'redalyc.org',
  'sciencedirect.com',
  'elsevier.com',
  'wiley.com',
  'apa.org',
  'tandfonline.com',
  'nature.com',
  'sagepub.com',
  'oup.com',
  'cambridge.org',
  'researchgate.net',
  'academia.edu',
  'jstor.org',
  'dialnet.unirioja.es',
  'ncbi.nlm.nih.gov',
  'frontiersin.org',
  'mdpi.com',
  'plos.org',
  'doaj.org',
  'ieee.org',
  'acm.org',
  'eric.ed.gov',
  'taylorfrancis.com',
];

export function isLikelyPdfUrl(url?: string): boolean {
  if (!url) return false;
  const lower = url.toLowerCase();
  return (
    /\.pdf(\?|#|$)/i.test(lower) ||
    lower.includes('/pdf/') ||
    lower.includes('/bitstream/') ||
    lower.includes('/bitstreams/') ||
    lower.includes('arxiv.org/pdf')
  );
}

export function analyzeEmbedCapability(url?: string, hasPdfHint = false): EmbedCapability {
  if (!url) return 'blocked_by_publisher';
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();

    // En páginas HTTPS, cualquier recurso HTTP es bloqueado por Mixed Content dentro de un iframe
    if (parsed.protocol === 'http:') {
      return 'blocked_by_publisher';
    }

    if (hasPdfHint || isLikelyPdfUrl(url)) {
      return 'pdf_direct';
    }

    if (FRAME_BLOCKED_HOSTS.some((blocked) => host === blocked || host.includes(blocked))) {
      return 'blocked_by_publisher';
    }

    return 'try_embed';
  } catch {
    return 'blocked_by_publisher';
  }
}

export function buildGoogleDocsPdfViewerUrl(url: string): string {
  return `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(url)}`;
}

export function buildGoogleDrivePdfViewerUrl(url: string): string {
  return `https://drive.google.com/viewerng/viewer?embedded=true&url=${encodeURIComponent(url)}`;
}

/** Detects URLs that typically respond with `Content-Disposition: attachment` (forced download). */
export function isLikelyDownloadPdfUrl(url?: string): boolean {
  if (!url) return false;
  const lower = url.toLowerCase();
  return (
    /\/article\/download\/[^/?#]+/.test(lower) ||
    lower.includes('/download/') ||
    lower.includes('/bitstream/') ||
    lower.includes('/bitstreams/') ||
    /[?&]download=/.test(lower) ||
    lower.includes('attachment') ||
    lower.includes('action=download') ||
    lower.includes('pdf.php')
  );
}

/**
 * Rewrites OJS `/article/download/<id>/<galley>` links (numeric or slug like `pdf`)
 * to `/article/view/<id>/<galley>` so opening in a tab or side window uses OJS's inline web PDF viewer.
 */
export function toWebReadablePdfUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const ojsDownload = url.match(
    /^(https?:\/\/[^?#]+)\/article\/download\/([^/?#]+\/[^/?#]+(?:\/[^/?#]+)?)(.*)$/i
  );
  if (ojsDownload) {
    return `${ojsDownload[1]}/article/view/${ojsDownload[2]}${ojsDownload[3]}`;
  }
  return url;
}

/**
 * Resolves OJS 2/3-segment galley view links (`/article/view/<id>/<galley>`) and arXiv abstract links
 * (`/abs/<id>`) to raw PDF endpoints (`/article/download/<id>/<galley>`, `/pdf/<id>.pdf`)
 * so server-side PDF viewers receive `application/pdf` bytes instead of an HTML wrapper.
 */
export function toRawPdfBytesUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const ojsGalleyView = url.match(
    /^(https?:\/\/[^?#]+)\/article\/view\/([^/?#]+\/[^/?#]+(?:\/[^/?#]+)?)(.*)$/i
  );
  if (ojsGalleyView) {
    return `${ojsGalleyView[1]}/article/download/${ojsGalleyView[2]}${ojsGalleyView[3]}`;
  }
  const arxivAbs = url.match(/^https?:\/\/arxiv\.org\/abs\/([^?#]+?)(?:\.pdf)?([?#].*)?$/i);
  if (arxivAbs) {
    return `https://arxiv.org/pdf/${arxivAbs[1]}.pdf${arxivAbs[2] ?? ''}`;
  }
  return url;
}

export function buildPdfJsWebViewerUrl(url: string): string {
  return `https://mozilla.github.io/pdf.js/web/viewer.html?file=${encodeURIComponent(url)}`;
}

export async function fetchWikipediaFullArticle(
  title: string,
  lang = 'es'
): Promise<string | null> {
  const wikiLang = lang === 'en' ? 'en' : 'es';
  const params = new URLSearchParams({
    action: 'query',
    prop: 'extracts',
    explaintext: '1',
    redirects: '1',
    titles: title,
    format: 'json',
    origin: '*',
  });
  try {
    const res = await fetch(`https://${wikiLang}.wikipedia.org/w/api.php?${params.toString()}`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      query?: { pages?: Record<string, { extract?: string }> };
    };
    const firstPage = Object.values(data.query?.pages ?? {})[0];
    return firstPage?.extract?.trim() || null;
  } catch {
    return null;
  }
}

function toUiAcademicSource(src: FederatedSource): AcademicSource {
  return {
    id: src.id,
    title: src.title,
    authors: src.rawApaMetadata.authorsStructured,
    year: src.year,
    venue: src.venue,
    volume: src.rawApaMetadata.volume,
    issue: src.rawApaMetadata.issue,
    pages: src.rawApaMetadata.pages,
    doi: src.doi ? `https://doi.org/${src.doi}` : undefined,
    openAccessUrl: src.url ?? undefined,
    pdfUrl: src.pdfUrl ?? undefined,
    abstract: src.abstract ?? undefined,
    language: src.rawApaMetadata.language,
    sourceType: src.rawApaMetadata.sourceType,
    origin: 'indirecta',
  };
}

export async function lookupSourceByDoi(rawDoi: string): Promise<AcademicSource> {
  const cleanDoi = normalizeDoi(rawDoi);
  if (!cleanDoi) {
    throw new Error('Escribe un DOI válido (ej. 10.1037/a0034857).');
  }

  const { results } = await searchAcademicSources(cleanDoi, {
    providers: ['crossref', 'openalex', 'doaj'],
  });
  if (results.length === 0) {
    throw new Error('No encontramos ninguna obra con ese DOI.');
  }

  return toUiAcademicSource(results[0]);
}

export interface CuratedSearchMeta {
  results: AcademicSource[];
  fromCache: boolean;
  partialErrors: string[];
  queryType: QueryKind;
}

export async function searchCuratedWithMeta(
  query: string,
  lang: LanguageFilter = 'all',
  openAccessOnly = true,
  catalogMode: CatalogMode = 'academico'
): Promise<CuratedSearchMeta> {
  const q = query.trim();
  const classified = classifyQuery(q);
  if (!q) {
    return { results: [], fromCache: false, partialErrors: [], queryType: classified.type };
  }

  const providers =
    catalogMode === 'enciclopedia'
      ? (['wikipedia'] as const)
      : catalogMode === 'todo'
        ? (['openalex', 'doaj', 'crossref', 'wikipedia'] as const)
        : (['openalex', 'doaj', 'crossref'] as const);

  const { results, errors, fromCache } = await searchAcademicSources(q, {
    language: lang,
    openAccessOnly: classified.type === 'doi' ? false : openAccessOnly,
    providers: [...providers],
  });

  if (results.length === 0 && errors.length === providers.length) {
    throw new Error('No fue posible conectar con los catálogos académicos.');
  }

  return {
    results: results.map(toUiAcademicSource),
    fromCache,
    partialErrors: errors.map((item) => item.provider),
    queryType: classified.type,
  };
}

export async function searchCuratedAcademicSources(
  query: string,
  lang: LanguageFilter = 'all',
  openAccessOnly = true,
  catalogMode: CatalogMode = 'academico'
): Promise<AcademicSource[]> {
  const { results } = await searchCuratedWithMeta(query, lang, openAccessOnly, catalogMode);
  return results;
}
