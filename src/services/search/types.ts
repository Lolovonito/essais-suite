export type SearchProvider = 'openalex' | 'crossref' | 'doaj' | 'wikipedia';

export type QueryKind = 'doi' | 'url' | 'text';

export interface ClassifiedQuery {
  type: QueryKind;
  value: string;
}

export interface AuthorRecord {
  given: string;
  family: string;
}

export interface RawApaMetadata {
  authorsStructured: AuthorRecord[];
  volume?: string;
  issue?: string;
  pages?: string;
  publisher?: string;
  sourceType: 'article' | 'book' | 'encyclopedia';
  language?: string;
}

export interface AcademicSource {
  id: string;
  doi: string | null;
  title: string;
  authors: string[];
  year: number | null;
  venue: string;
  abstract: string | null;
  url: string | null;
  pdfUrl: string | null;
  provider: SearchProvider;
  isOpenAccess: boolean;
  rawApaMetadata: RawApaMetadata;
}

export interface AdapterError {
  provider: SearchProvider;
  message: string;
}

export interface AdapterRunOptions {
  language?: 'all' | 'es' | 'en';
  limit?: number;
  openAccessOnly?: boolean;
  timeoutMs?: number;
  fetchFn?: typeof fetch;
}

export interface SearchCacheAdapter {
  get(key: string): Promise<AcademicSource[] | null>;
  set(key: string, value: AcademicSource[]): Promise<void>;
}

export interface SearchOptions extends AdapterRunOptions {
  providers?: SearchProvider[];
  skipCache?: boolean;
  cache?: SearchCacheAdapter;
}

export interface SearchResponse {
  results: AcademicSource[];
  errors: AdapterError[];
  fromCache: boolean;
}

export const DEFAULT_ADAPTER_TIMEOUT_MS = 8000;

export function parseAuthorName(fullName: string): AuthorRecord {
  const clean = fullName.trim();
  if (!clean) return { given: '', family: 'Anónimo' };
  if (clean.includes(',')) {
    const [family, given] = clean.split(',').map((s) => s.trim());
    return { given: given || '', family: family || clean };
  }
  const parts = clean.split(/\s+/);
  if (parts.length === 1) return { given: '', family: parts[0] };
  if (parts.length === 2) return { given: parts[0], family: parts[1] };
  return {
    given: parts.slice(0, -2).join(' ') || parts[0],
    family: parts.slice(-2).join(' '),
  };
}

export function formatAuthorDisplay(author: AuthorRecord): string {
  const given = author.given.trim();
  const family = author.family.trim();
  if (!given) return family || 'Autor académico';
  return family ? `${given} ${family}` : given;
}

export function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
