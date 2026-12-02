import { searchCrossref } from './adapters/crossref.ts';
import { searchDoaj } from './adapters/doaj.ts';
import { reconstructAbstract, searchOpenAlex } from './adapters/openalex.ts';
import { searchWikipedia } from './adapters/wikipedia.ts';
import { buildCacheKey, createIndexedDbSearchCache } from './cache.ts';
import { dedupeAndRank } from './dedupeAndRank.ts';
import { classifyQuery, normalizeDoi } from './queryRouter.ts';
import type {
  AcademicSource,
  AdapterError,
  AdapterRunOptions,
  ClassifiedQuery,
  SearchOptions,
  SearchProvider,
  SearchResponse,
} from './types.ts';

type AdapterFn = (
  input: string | ClassifiedQuery,
  options: AdapterRunOptions
) => Promise<AcademicSource[]>;

const ADAPTER_REGISTRY: Record<SearchProvider, AdapterFn> = {
  openalex: searchOpenAlex,
  crossref: searchCrossref,
  doaj: searchDoaj,
  wikipedia: searchWikipedia,
};

const defaultCache = createIndexedDbSearchCache();

function resolveProviders(
  classified: ClassifiedQuery,
  requested?: SearchProvider[]
): SearchProvider[] {
  if (requested && requested.length > 0) {
    return Array.from(new Set(requested));
  }
  if (classified.type === 'doi') {
    return ['crossref', 'openalex', 'doaj'];
  }
  if (classified.type === 'url') {
    try {
      const host = new URL(classified.value).hostname.toLowerCase();
      if (host.endsWith('wikipedia.org')) return ['wikipedia'];
    } catch {
      // Fallback to academic + encyclopedia providers
    }
  }
  return ['openalex', 'crossref', 'doaj', 'wikipedia'];
}

export async function searchAcademicSources(
  query: string,
  options: SearchOptions = {}
): Promise<SearchResponse> {
  const classified = classifyQuery(query);
  if (!classified.value) {
    return { results: [], errors: [], fromCache: false };
  }

  const providers = resolveProviders(classified, options.providers);
  const language = options.language ?? 'all';
  const openAccessOnly = Boolean(options.openAccessOnly);
  const cache = options.cache ?? defaultCache;
  const cacheKey = buildCacheKey(classified, providers, language, openAccessOnly);

  if (!options.skipCache) {
    const cached = await cache.get(cacheKey);
    if (cached) {
      return { results: cached, errors: [], fromCache: true };
    }
  }

  const adapterOptions: AdapterRunOptions = {
    language,
    limit: options.limit,
    openAccessOnly,
    timeoutMs: options.timeoutMs,
    fetchFn: options.fetchFn,
  };

  const settled = await Promise.allSettled(
    providers.map((provider) => ADAPTER_REGISTRY[provider](classified, adapterOptions))
  );

  const rawResults: AcademicSource[] = [];
  const errors: AdapterError[] = [];

  settled.forEach((outcome, index) => {
    const provider = providers[index];
    if (outcome.status === 'fulfilled') {
      rawResults.push(...outcome.value);
    } else {
      const message =
        outcome.reason instanceof Error
          ? outcome.reason.message
          : String(outcome.reason ?? 'Error desconocido');
      errors.push({ provider, message });
    }
  });

  const results = dedupeAndRank(rawResults);

  if (!options.skipCache && results.length > 0) {
    await cache.set(cacheKey, results);
  }

  return {
    results,
    errors,
    fromCache: false,
  };
}

export { classifyQuery, normalizeDoi, dedupeAndRank, reconstructAbstract };
export type {
  AcademicSource,
  AdapterError,
  AdapterRunOptions,
  AuthorRecord,
  ClassifiedQuery,
  QueryKind,
  RawApaMetadata,
  SearchCacheAdapter,
  SearchOptions,
  SearchProvider,
  SearchResponse,
} from './types.ts';
