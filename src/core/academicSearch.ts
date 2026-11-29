import { AcademicSource, AuthorName } from './types';

export type LanguageFilter = 'all' | 'es' | 'en';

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
  primary_location?: {
    landing_page_url?: string;
    pdf_url?: string;
    source?: { display_name?: string };
  };
  best_oa_location?: {
    landing_page_url?: string;
    pdf_url?: string;
    source?: { display_name?: string };
  };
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
  // Para nombres hispanos de 3+ palabras (ej. Noel Angulo Marcial -> given: Noel, family: Angulo Marcial)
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

export async function searchCuratedAcademicSources(
  query: string,
  lang: LanguageFilter = 'all',
  openAccessOnly = true
): Promise<AcademicSource[]> {
  const q = query.trim();
  if (!q) return [];

  const filters: string[] = ['has_abstract:true'];
  if (openAccessOnly) filters.push('is_oa:true');
  if (lang !== 'all') filters.push(`language:${lang}`);

  const params = new URLSearchParams({
    search: q,
    filter: filters.join(','),
    'per-page': '14',
  });

  try {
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

        const pdfUrl = w.best_oa_location?.pdf_url || w.primary_location?.pdf_url || undefined;
        const oaUrl =
          w.best_oa_location?.landing_page_url ||
          w.open_access?.oa_url ||
          w.primary_location?.landing_page_url ||
          w.doi ||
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
        };
      });
  } catch {
    // Respaldo limpio hacia Crossref en caso de indisponibilidad puntual
    const crParams = new URLSearchParams({
      query: q,
      rows: '10',
    });
    const res = await fetch(`https://api.crossref.org/works?${crParams.toString()}`);
    if (!res.ok) throw new Error('No fue posible conectar con los catálogos académicos.');
    const json = await res.json();
    const items = json?.message?.items ?? [];
    return items.map((item: Record<string, unknown>, idx: number): AcademicSource => {
      const rawAuthors = (item.author as Array<{ given?: string; family?: string }>) ?? [];
      const titleArr = (item.title as string[]) ?? ['Artículo académico'];
      const containerArr = (item['container-title'] as string[]) ?? ['Publicación arbitrada'];
      const issued = item.issued as { 'date-parts'?: number[][] } | undefined;
      const year = issued?.['date-parts']?.[0]?.[0] ?? null;
      const doi = typeof item.DOI === 'string' ? `https://doi.org/${item.DOI}` : undefined;
      const rawAbstract = typeof item.abstract === 'string'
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
      };
    });
  }
}
