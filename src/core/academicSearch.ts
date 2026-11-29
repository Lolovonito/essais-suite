import type { AcademicSource, AuthorName } from './types.ts';

export type LanguageFilter = 'all' | 'es' | 'en';
export type CatalogMode = 'academico' | 'enciclopedia' | 'todo';

interface OpenAlexLocation {
  landing_page_url?: string;
  pdf_url?: string;
  is_oa?: boolean;
  source?: { display_name?: string };
}

interface OpenAlexWork {
  id: string;
  title?: string;
  display_name?: string;
  publication_year?: number;
  language?: string;
  type?: string;
  doi?: string;
  authorships?: Array<{
    author?: { display_name?: string };
  }>;
  primary_location?: OpenAlexLocation;
  best_oa_location?: OpenAlexLocation;
  locations?: OpenAlexLocation[];
  open_access?: {
    is_oa?: boolean;
    oa_url?: string;
  };
  biblio?: {
    volume?: string;
    issue?: string;
    first_page?: string;
    last_page?: string;
  };
  abstract_inverted_index?: Record<string, number[]>;
}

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
    const res = await fetch(`https://${wikiLang}.wikipedia.org/w/api.php?${params.toString()}`);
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

function parseFullName(fullName: string): AuthorName {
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
    family: parts.length >= 3 ? parts.slice(-2).join(' ') : parts[parts.length - 1],
  };
}

function rebuildAbstract(inverted?: Record<string, number[]>): string | undefined {
  if (!inverted) return undefined;
  const words: string[] = [];
  for (const [token, positions] of Object.entries(inverted)) {
    for (const pos of positions) {
      words[pos] = token;
    }
  }
  const text = words.filter(Boolean).join(' ').trim();
  return text || undefined;
}

async function searchOpenAlex(
  q: string,
  lang: LanguageFilter,
  openAccessOnly: boolean
): Promise<AcademicSource[]> {
  const filters: string[] = ['has_abstract:true'];
  if (openAccessOnly) filters.push('is_oa:true');
  if (lang !== 'all') filters.push(`language:${lang}`);

  const params = new URLSearchParams({
    search: q,
    filter: filters.join(','),
    'per-page': '10',
  });

  const res = await fetch(`https://api.openalex.org/works?${params.toString()}`, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`OpenAlex HTTP ${res.status}`);
  const data = (await res.json()) as { results?: OpenAlexWork[] };
  const works = data.results ?? [];

  return works
    .filter((w) => (w.title || w.display_name)?.trim())
    .map((w): AcademicSource => {
      const authors = (w.authorships ?? [])
        .map((a) => a.author?.display_name)
        .filter((n): n is string => Boolean(n))
        .slice(0, 12)
        .map(parseFullName);

      const venue =
        w.primary_location?.source?.display_name ||
        w.best_oa_location?.source?.display_name ||
        'Repositorio Académico Abierto';

      const pages =
        w.biblio?.first_page && w.biblio?.last_page
          ? `${w.biblio.first_page}-${w.biblio.last_page}`
          : w.biblio?.first_page || undefined;

      const allLocations: OpenAlexLocation[] = [
        ...(w.best_oa_location ? [w.best_oa_location] : []),
        ...(w.primary_location ? [w.primary_location] : []),
        ...(w.locations ?? []),
      ];

      const pdfCandidates = allLocations
        .map((l) => l.pdf_url)
        .filter((u): u is string => Boolean(u));
      // Prioriza PDFs en HTTPS para evitar bloqueo por Mixed Content dentro del visor
      const pdfUrl =
        pdfCandidates.find((u) => u.startsWith('https://')) || pdfCandidates[0] || undefined;

      const landingCandidates = [
        ...allLocations.map((l) => l.landing_page_url),
        w.open_access?.oa_url,
        w.doi,
      ].filter((u): u is string => Boolean(u));
      const oaUrl =
        landingCandidates.find((u) => u.startsWith('https://')) ||
        landingCandidates[0] ||
        undefined;

      return {
        id: `oa-${w.id.replace('https://openalex.org/', '')}`,
        title: (w.title || w.display_name || 'Sin título').replace(/\s+/g, ' ').trim(),
        authors: authors.length ? authors : [{ given: '', family: 'Autor institucional' }],
        year: w.publication_year ?? null,
        venue,
        volume: w.biblio?.volume || undefined,
        issue: w.biblio?.issue || undefined,
        pages,
        doi: w.doi || undefined,
        openAccessUrl: oaUrl,
        pdfUrl,
        abstract: rebuildAbstract(w.abstract_inverted_index),
        language: w.language || undefined,
        sourceType: w.type === 'book' ? 'book' : 'article',
        origin: 'indirecta',
      };
    });
}

async function searchDoaj(q: string): Promise<AcademicSource[]> {
  const res = await fetch(
    `https://doaj.org/api/search/articles/${encodeURIComponent(q)}?pageSize=6`,
    { headers: { Accept: 'application/json' } }
  );
  if (!res.ok) throw new Error(`DOAJ HTTP ${res.status}`);
  const data = (await res.json()) as {
    results?: Array<{
      id: string;
      bibjson?: {
        title?: string;
        year?: string;
        abstract?: string;
        author?: Array<{ name?: string }>;
        journal?: { title?: string; volume?: string; number?: string };
        link?: Array<{ url?: string; type?: string }>;
        identifier?: Array<{ type?: string; id?: string }>;
      };
    }>;
  };

  return (data.results ?? [])
    .filter((r) => r.bibjson?.title)
    .map((r): AcademicSource => {
      const b = r.bibjson!;
      const doiId = b.identifier?.find((i) => i.type?.toLowerCase() === 'doi')?.id;
      const fulltext = b.link?.find((l) => l.type === 'fulltext')?.url || b.link?.[0]?.url;
      return {
        id: `doaj-${r.id}`,
        title: b.title!.trim(),
        authors: (b.author ?? [])
          .map((a) => a.name)
          .filter((n): n is string => Boolean(n))
          .slice(0, 10)
          .map(parseFullName),
        year: b.year ? Number(b.year) || null : null,
        venue: b.journal?.title || 'Revista DOAJ Acceso Abierto',
        volume: b.journal?.volume,
        issue: b.journal?.number,
        doi: doiId ? `https://doi.org/${doiId}` : undefined,
        openAccessUrl: fulltext,
        pdfUrl: fulltext?.toLowerCase().endsWith('.pdf') ? fulltext : undefined,
        abstract: b.abstract,
        sourceType: 'article',
        origin: 'indirecta',
      };
    });
}

async function searchCrossref(q: string): Promise<AcademicSource[]> {
  const crParams = new URLSearchParams({ query: q, rows: '8' });
  const res = await fetch(`https://api.crossref.org/works?${crParams.toString()}`);
  if (!res.ok) throw new Error('No fue posible conectar con los catálogos académicos.');
  const json = await res.json();
  const items = (json?.message?.items as Array<Record<string, unknown>>) ?? [];
  return items.map((item, idx): AcademicSource => {
    const rawAuthors = (item.author as Array<{ given?: string; family?: string }>) ?? [];
    const titleArr = (item.title as string[]) ?? ['Artículo académico'];
    const containerArr = (item['container-title'] as string[]) ?? ['Publicación arbitrada'];
    const issued = item.issued as { 'date-parts'?: number[][] } | undefined;
    const year = issued?.['date-parts']?.[0]?.[0] ?? null;
    const doi = typeof item.DOI === 'string' ? `https://doi.org/${item.DOI}` : undefined;
    const rawAbstract =
      typeof item.abstract === 'string'
        ? item.abstract.replace(/<[^>]+>/g, '').trim()
        : undefined;

    return {
      id: `cr-${idx}-${Date.now()}`,
      title: titleArr[0] || 'Sin título',
      authors: rawAuthors.length
        ? rawAuthors.map((a) => ({ given: a.given || '', family: a.family || 'Autor' }))
        : [{ given: '', family: 'Autor académico' }],
      year,
      venue: containerArr[0] || 'Revista científica',
      volume: typeof item.volume === 'string' ? item.volume : undefined,
      issue: typeof item.issue === 'string' ? item.issue : undefined,
      pages: typeof item.page === 'string' ? item.page : undefined,
      doi,
      openAccessUrl: doi,
      abstract: rawAbstract,
      sourceType: item.type === 'book' ? 'book' : 'article',
      origin: 'indirecta',
    };
  });
}

async function searchEncyclopedia(q: string, lang: LanguageFilter): Promise<AcademicSource[]> {
  const wikiLang = lang === 'en' ? 'en' : 'es';
  const params = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrsearch: q,
    gsrlimit: '5',
    prop: 'extracts|info',
    exintro: '1',
    explaintext: '1',
    inprop: 'url',
    format: 'json',
    origin: '*',
  });
  const res = await fetch(`https://${wikiLang}.wikipedia.org/w/api.php?${params.toString()}`);
  if (!res.ok) throw new Error(`Wikipedia HTTP ${res.status}`);
  const data = (await res.json()) as {
    query?: {
      pages?: Record<
        string,
        {
          pageid: number;
          title: string;
          extract?: string;
          fullurl?: string;
        }
      >;
    };
  };
  const pages = Object.values(data.query?.pages ?? {});
  return pages.map((p): AcademicSource => ({
    id: `wiki-${wikiLang}-${p.pageid}`,
    title: p.title,
    authors: [{ given: '', family: 'Colaboradores de Wikipedia' }],
    year: new Date().getFullYear(),
    venue: 'Wikipedia · Enciclopedia abierta (lectura exploratoria)',
    openAccessUrl: p.fullurl,
    abstract: p.extract?.trim(),
    language: wikiLang,
    sourceType: 'encyclopedia',
    origin: 'indirecta',
  }));
}

export async function lookupSourceByDoi(rawDoi: string): Promise<AcademicSource> {
  const cleanDoi = rawDoi
    .trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '');
  if (!cleanDoi) throw new Error('Escribe un DOI válido (ej. 10.1037/a0034857).');

  const res = await fetch(`https://api.crossref.org/works/${encodeURIComponent(cleanDoi)}`);
  if (!res.ok) throw new Error('No encontramos ninguna obra con ese DOI.');
  const json = await res.json();
  const item = json?.message as Record<string, unknown> | undefined;
  if (!item) throw new Error('Respuesta vacía de Crossref.');

  const rawAuthors = (item.author as Array<{ given?: string; family?: string }>) ?? [];
  const titleArr = (item.title as string[]) ?? ['Obra académica'];
  const containerArr = (item['container-title'] as string[]) ?? ['Publicación académica'];
  const issued = item.issued as { 'date-parts'?: number[][] } | undefined;
  const year = issued?.['date-parts']?.[0]?.[0] ?? null;
  const doiUrl = `https://doi.org/${cleanDoi}`;

  return {
    id: `doi-${cleanDoi.replace(/[^a-z0-9]/gi, '-')}`,
    title: titleArr[0] || 'Sin título',
    authors: rawAuthors.length
      ? rawAuthors.map((a) => ({ given: a.given || '', family: a.family || 'Autor' }))
      : [{ given: '', family: 'Autor académico' }],
    year,
    venue: containerArr[0] || 'Revista académica',
    volume: typeof item.volume === 'string' ? item.volume : undefined,
    issue: typeof item.issue === 'string' ? item.issue : undefined,
    pages: typeof item.page === 'string' ? item.page : undefined,
    doi: doiUrl,
    openAccessUrl: doiUrl,
    abstract:
      typeof item.abstract === 'string'
        ? item.abstract.replace(/<[^>]+>/g, '').trim()
        : undefined,
    sourceType: item.type === 'book' ? 'book' : 'article',
    origin: 'indirecta',
  };
}

function deduplicateSources(list: AcademicSource[]): AcademicSource[] {
  const seen = new Set<string>();
  const out: AcademicSource[] = [];
  for (const item of list) {
    const key = (item.doi || item.title).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 64);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

export async function searchCuratedAcademicSources(
  query: string,
  lang: LanguageFilter = 'all',
  openAccessOnly = true,
  catalogMode: CatalogMode = 'academico'
): Promise<AcademicSource[]> {
  const q = query.trim();
  if (!q) return [];

  if (catalogMode === 'enciclopedia') {
    return searchEncyclopedia(q, lang);
  }

  const tasks: Array<Promise<AcademicSource[]>> = [
    searchOpenAlex(q, lang, openAccessOnly),
    searchDoaj(q),
  ];
  if (catalogMode === 'todo') {
    tasks.push(searchEncyclopedia(q, lang));
  }

  const settled = await Promise.allSettled(tasks);
  const combined = settled
    .filter((r): r is PromiseFulfilledResult<AcademicSource[]> => r.status === 'fulfilled')
    .flatMap((r) => r.value);

  if (combined.length > 0) {
    return deduplicateSources(combined);
  }

  return searchCrossref(q);
}
