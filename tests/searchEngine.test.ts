import assert from 'node:assert/strict';
import test from 'node:test';
import { createIndexedDbSearchCache } from '../src/services/search/cache.ts';
import {
  classifyQuery,
  dedupeAndRank,
  normalizeDoi,
  reconstructAbstract,
  searchAcademicSources,
  type AcademicSource,
} from '../src/services/search/searchEngine.ts';

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

test('queryRouter: clasifica correctamente DOI, URL y texto libre', () => {
  assert.deepEqual(classifyQuery('10.1037/a0034857'), {
    type: 'doi',
    value: '10.1037/a0034857',
  });

  assert.deepEqual(classifyQuery('  https://doi.org/10.1007/S00127-016-1179-6. '), {
    type: 'doi',
    value: '10.1007/s00127-016-1179-6',
  });

  assert.deepEqual(classifyQuery('doi:10.1590/S1413-81232020000100015'), {
    type: 'doi',
    value: '10.1590/s1413-81232020000100015',
  });

  assert.equal(normalizeDoi('http://dx.doi.org/10.1037%2Fa0034857'), '10.1037/a0034857');

  assert.deepEqual(classifyQuery('https://arxiv.org/pdf/2401.00001.pdf'), {
    type: 'url',
    value: 'https://arxiv.org/pdf/2401.00001.pdf',
  });

  assert.deepEqual(classifyQuery('  videojuegos   cooperativos   en adolescentes  '), {
    type: 'text',
    value: 'videojuegos cooperativos en adolescentes',
  });
});

test('OpenAlex reconstructAbstract: reconstruye el índice invertido en orden exacto', () => {
  const inverted = {
    Los: [0],
    videojuegos: [1, 6],
    cooperativos: [2],
    fortalecen: [3],
    'la empatía,': [4],
    'mientras los': [5],
    competitivos: [7],
    exigen: [8],
    'reglas.': [9],
  };

  assert.equal(
    reconstructAbstract(inverted),
    'Los videojuegos cooperativos fortalecen la empatía, mientras los videojuegos competitivos exigen reglas.'
  );
  assert.equal(reconstructAbstract(null), null);
  assert.equal(reconstructAbstract({}), null);
});

test('dedupeAndRank: fusiona duplicados entre OpenAlex y Crossref conservando mejor pdfUrl, abstract más largo y metadatos', () => {
  const openAlexRecord: AcademicSource = {
    id: 'oa-W123',
    doi: '10.1037/a0034857',
    title: 'The benefits of playing video games',
    authors: ['Isabela Granic'],
    year: 2014,
    venue: 'Repositorio Académico Abierto',
    abstract: 'Resumen corto en OpenAlex.',
    url: 'https://openalex.org/W123',
    pdfUrl: 'https://repository.example.org/granic-2014.pdf',
    provider: 'openalex',
    isOpenAccess: true,
    rawApaMetadata: {
      authorsStructured: [{ given: 'Isabela', family: 'Granic' }],
      sourceType: 'article',
      language: 'en',
    },
  };

  const crossrefRecord: AcademicSource = {
    id: 'cr-10-1037-a0034857',
    doi: 'https://doi.org/10.1037/A0034857',
    title: 'The benefits of playing video games',
    authors: ['Isabela Granic', 'Adam Lobel', 'Rutger Engels'],
    year: 2014,
    venue: 'American Psychologist',
    abstract:
      'Investigación exhaustiva sobre los beneficios cognitivos, motivacionales, emocionales y sociales de los videojuegos en jóvenes y adultos.',
    url: 'https://doi.org/10.1037/a0034857',
    pdfUrl: 'http://legacy.example.org/granic.pdf',
    provider: 'crossref',
    isOpenAccess: false,
    rawApaMetadata: {
      authorsStructured: [
        { given: 'Isabela', family: 'Granic' },
        { given: 'Adam', family: 'Lobel' },
        { given: 'Rutger', family: 'Engels' },
      ],
      volume: '69',
      issue: '1',
      pages: '66-78',
      publisher: 'American Psychological Association',
      sourceType: 'article',
    },
  };

  const closedAccessExtra: AcademicSource = {
    id: 'cr-other',
    doi: '10.9999/closed',
    title: 'Estudio cerrado posterior',
    authors: ['Autor Uno'],
    year: 2025,
    venue: 'Journal Cerrado',
    abstract: 'Resumen breve.',
    url: 'https://doi.org/10.9999/closed',
    pdfUrl: null,
    provider: 'crossref',
    isOpenAccess: false,
    rawApaMetadata: {
      authorsStructured: [{ given: 'Autor', family: 'Uno' }],
      sourceType: 'article',
    },
  };

  const ranked = dedupeAndRank([closedAccessExtra, crossrefRecord, openAlexRecord]);

  assert.equal(ranked.length, 2);
  // Open Access comes first
  assert.equal(ranked[0].doi, '10.1037/a0034857');
  assert.equal(ranked[0].isOpenAccess, true);
  // Best HTTPS pdfUrl preserved
  assert.equal(ranked[0].pdfUrl, 'https://repository.example.org/granic-2014.pdf');
  // Longest abstract preserved
  assert.ok(ranked[0].abstract?.includes('Investigación exhaustiva'));
  // Richer venue, authors and APA volume/issue/pages merged
  assert.equal(ranked[0].venue, 'American Psychologist');
  assert.equal(ranked[0].authors.length, 3);
  assert.equal(ranked[0].rawApaMetadata.volume, '69');
  assert.equal(ranked[0].rawApaMetadata.pages, '66-78');
  assert.equal(ranked[1].doi, '10.9999/closed');
});

test('dedupeAndRank: fusiona registros sin DOI por título normalizado y año', () => {
  const first: AcademicSource = {
    id: 'doaj-1',
    doi: null,
    title: 'Educación Crítica y Ensayo Escolar!',
    authors: ['María López'],
    year: 2022,
    venue: 'Revista Educativa',
    abstract: 'Versión corta.',
    url: 'https://doaj.org/article/1',
    pdfUrl: null,
    provider: 'doaj',
    isOpenAccess: true,
    rawApaMetadata: {
      authorsStructured: [{ given: 'María', family: 'López' }],
      sourceType: 'article',
    },
  };

  const second: AcademicSource = {
    id: 'oa-2',
    doi: null,
    title: 'educacion critica y ensayo escolar',
    authors: ['María López'],
    year: 2022,
    venue: 'Repositorio Académico Abierto',
    abstract: 'Resumen mucho más detallado proveniente de otro proveedor federado.',
    url: 'https://repo.edu/ensayo',
    pdfUrl: 'https://repo.edu/ensayo.pdf',
    provider: 'openalex',
    isOpenAccess: true,
    rawApaMetadata: {
      authorsStructured: [{ given: 'María', family: 'López' }],
      sourceType: 'article',
    },
  };

  const out = dedupeAndRank([first, second]);
  assert.equal(out.length, 1);
  assert.equal(out[0].pdfUrl, 'https://repo.edu/ensayo.pdf');
  assert.equal(out[0].venue, 'Revista Educativa');
  assert.ok(out[0].abstract?.includes('mucho más detallado'));
});

test('searchAcademicSources: resiste fallos/timeouts parciales y usa caché IndexedDB/TTL de 24h', async () => {
  let fetchCalls = 0;

  const mockFetch: typeof fetch = async (input, init) => {
    fetchCalls += 1;
    assert.ok(init?.signal instanceof AbortSignal, 'Adapter must pass AbortSignal.timeout');
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;

    if (url.startsWith('https://api.openalex.org/')) {
      return jsonResponse({
        results: [
          {
            id: 'https://openalex.org/W900',
            title: 'El ensayo como herramienta del pensamiento',
            publication_year: 2020,
            doi: 'https://doi.org/10.1234/ensayo.2020',
            authorships: [{ author: { display_name: 'Liliana Weinberg' } }],
            open_access: { is_oa: true, oa_url: 'https://unam.mx/ensayo' },
            best_oa_location: {
              pdf_url: 'https://unam.mx/ensayo.pdf',
              source: { display_name: 'Revista de Humanidades' },
              is_oa: true,
            },
            abstract_inverted_index: { El: [0], ensayo: [1], dialoga: [2], 'siempre.': [3] },
          },
        ],
      });
    }

    if (url.startsWith('https://api.crossref.org/')) {
      return jsonResponse({
        message: {
          items: [
            {
              DOI: '10.1234/ensayo.2020',
              title: ['El ensayo como herramienta del pensamiento'],
              'container-title': ['Revista de Humanidades'],
              author: [{ given: 'Liliana', family: 'Weinberg' }],
              issued: { 'date-parts': [[2020]] },
              volume: '12',
              page: '10-25',
              abstract:
                '<jats:p>Análisis detallado del ensayo literario y académico como forma viva de exploración crítica.</jats:p>',
            },
          ],
        },
      });
    }

    if (url.startsWith('https://doaj.org/')) {
      return jsonResponse({ error: 'Service unavailable' }, 503);
    }

    if (url.includes('wikipedia.org/')) {
      const timeoutErr = new Error('The operation timed out');
      timeoutErr.name = 'TimeoutError';
      throw timeoutErr;
    }

    throw new Error(`Unexpected URL: ${url}`);
  };

  let fakeNow = 1_700_000_000_000;
  const cache = createIndexedDbSearchCache({
    ttlMs: 24 * 60 * 60 * 1000,
    now: () => fakeNow,
  });

  const first = await searchAcademicSources('pensamiento crítico ensayo', {
    language: 'es',
    fetchFn: mockFetch,
    cache,
  });

  assert.equal(first.fromCache, false);
  assert.equal(first.errors.length, 2);
  assert.deepEqual(
    first.errors.map((e) => e.provider).sort(),
    ['doaj', 'wikipedia']
  );
  assert.equal(first.results.length, 1);
  assert.equal(first.results[0].pdfUrl, 'https://unam.mx/ensayo.pdf');
  assert.equal(first.results[0].rawApaMetadata.volume, '12');
  assert.ok(first.results[0].abstract?.includes('Análisis detallado'));
  assert.equal(fetchCalls, 4);

  // Second identical query within 24h hits cache without touching fetch
  const second = await searchAcademicSources('  Pensamiento   crítico ensayo ', {
    language: 'es',
    fetchFn: mockFetch,
    cache,
  });
  assert.equal(second.fromCache, true);
  assert.equal(second.results.length, 1);
  assert.equal(fetchCalls, 4);

  // Advance clock past 24h TTL -> cache expires and re-fetches
  fakeNow += 24 * 60 * 60 * 1000 + 1;
  const third = await searchAcademicSources('pensamiento crítico ensayo', {
    language: 'es',
    fetchFn: mockFetch,
    cache,
  });
  assert.equal(third.fromCache, false);
  assert.equal(fetchCalls, 8);
});
