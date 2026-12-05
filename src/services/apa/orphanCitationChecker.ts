import { getDocumentTypeSpec } from '../../config/documentTypes.ts';
import { formatApaReference, formatShortSourceBadge } from '../../core/apa.ts';
import { hasActiveManualDraft } from '../../core/editorTools.ts';
import type { AcademicSource, AuthorName, EssayProject } from '../../core/types.ts';

export type DetectedCitationStyle = 'parentetica' | 'narrativa';

export interface DetectedInTextCitation {
  rawCitation: string;
  authorText: string;
  authorSurnames: string[];
  hasEtAl: boolean;
  yearText: string;
  year: number | null;
  locator?: string;
  style: DetectedCitationStyle;
  blockId: string;
  sectionTitle: string;
  excerpt: string;
  index: number;
}

export interface OrphanCitationOccurrence {
  blockId: string;
  sectionTitle: string;
  rawCitation: string;
  excerpt: string;
}

export interface MissingBibliographyCitation {
  id: string;
  rawCitation: string;
  authorText: string;
  yearText: string;
  year: number | null;
  style: DetectedCitationStyle;
  locator?: string;
  blockId: string;
  sectionTitle: string;
  excerpt: string;
  occurrences: OrphanCitationOccurrence[];
}

export interface UncitedReferenceItem {
  sourceId: string;
  source: AcademicSource;
  shortBadge: string;
  apaPreview: string;
}

export interface OrphanCitationReport {
  totalInTextCitations: number;
  matchedCitationsCount: number;
  activeReferencesCount: number;
  excludedReferencesCount: number;
  missingInBibliography: MissingBibliographyCitation[];
  uncitedReferences: UncitedReferenceItem[];
  isClean: boolean;
  summary: string;
}

const NON_AUTHOR_WORDS = new Set([
  'a',
  'al',
  'algun',
  'alguna',
  'algunas',
  'alguno',
  'algunos',
  'alli',
  'anexo',
  'ano',
  'anos',
  'ante',
  'aquel',
  'aquella',
  'aqui',
  'articulo',
  'asi',
  'aunque',
  'bajo',
  'cada',
  'capitulo',
  'cita',
  'como',
  'con',
  'conclusion',
  'conclusiones',
  'contra',
  'cuando',
  'cual',
  'cuales',
  'datos',
  'de',
  'decreto',
  'del',
  'desde',
  'despues',
  'diciembre',
  'donde',
  'dos',
  'durante',
  'edicion',
  'ejemplo',
  'el',
  'en',
  'encuesta',
  'enero',
  'ensayo',
  'entonces',
  'entre',
  'esa',
  'ese',
  'eso',
  'esta',
  'estas',
  'este',
  'estos',
  'estudio',
  'etapa',
  'febrero',
  'figura',
  'fuente',
  'grafica',
  'grafico',
  'hacia',
  'hasta',
  'hoy',
  'incluso',
  'informe',
  'introduccion',
  'invierno',
  'julio',
  'junio',
  'la',
  'las',
  'ley',
  'libro',
  'los',
  'luego',
  'marzo',
  'mas',
  'mayo',
  'mediante',
  'mexico',
  'mientras',
  'misma',
  'mismo',
  'modelo',
  'mucha',
  'muchas',
  'mucho',
  'muchos',
  'ni',
  'no',
  'nota',
  'noviembre',
  'octubre',
  'otono',
  'otra',
  'otras',
  'otro',
  'otros',
  'pagina',
  'para',
  'periodo',
  'pero',
  'por',
  'porque',
  'primavera',
  'propia',
  'propio',
  'publicada',
  'publicado',
  'pues',
  'quien',
  'quienes',
  'referencias',
  'reporte',
  'resultado',
  'resultados',
  'resumen',
  'seccion',
  'segun',
  'septiembre',
  'si',
  'siglo',
  'sin',
  'sino',
  'sistema',
  'sobre',
  'solo',
  'tabla',
  'tal',
  'tales',
  'tambien',
  'tampoco',
  'tanto',
  'tesis',
  'tesina',
  'texto',
  'toda',
  'todas',
  'todo',
  'todos',
  'total',
  'trabajo',
  'tras',
  'tres',
  'un',
  'una',
  'unas',
  'uno',
  'unos',
  'universidad',
  'varias',
  'varios',
  'verano',
  'version',
  'y',
  'ademas',
  'ahora',
  'espana',
  'colombia',
  'argentina',
  'chile',
  'peru',
  'agosto',
  'abril',
]);

const PRECEDING_NOUNS_BEFORE_DE = new Set([
  'analisis',
  'argumento',
  'articulo',
  'cita',
  'critica',
  'datos',
  'ejemplo',
  'enfoque',
  'ensayo',
  'estudio',
  'hallazgo',
  'hallazgos',
  'idea',
  'ideas',
  'informe',
  'investigacion',
  'libro',
  'modelo',
  'obra',
  'palabras',
  'perspectiva',
  'planteamiento',
  'postura',
  'propuesta',
  'reporte',
  'resultados',
  'teoria',
  'tesis',
  'tesina',
  'texto',
  'trabajo',
  'vision',
]);

const SURNAME_PARTICLES = new Set([
  'de',
  'del',
  'la',
  'las',
  'los',
  'da',
  'das',
  'do',
  'dos',
  'van',
  'von',
  'der',
  'den',
  'di',
  'du',
  'le',
  'san',
  'santa',
]);

const PARENTHETICAL_PREFIX_RE =
  /^(?:v[eé]ase\s+tambi[eé]n|v[eé]ase|ver|cfr?\.|por\s+ejemplo,?|ej\.,?|e\.g\.,?|i\.e\.,?|como\s+cita|citado\s+en|adaptado\s+de|tomado\s+de)\s+/i;

const YEAR_TOKEN_RE = /^(?:(19|20)\d{2}[a-z]?|s\.\s*f\.|n\.\s*d\.)$/i;

export function normalizeCompareText(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripLeadingParticles(normalized: string): string {
  return normalized
    .replace(/^(?:de\s+la|de\s+los|de\s+las|del|de|van\s+der|van|von|la|las|los)\s+/i, '')
    .trim();
}

function parseYearNumber(yearText: string): number | null {
  const m = yearText.match(/\b((?:19|20)\d{2})\b/);
  return m ? Number(m[1]) : null;
}

function extractSurnamesFromAuthorText(rawAuthor: string): {
  surnames: string[];
  hasEtAl: boolean;
} {
  const hasEtAl = /\bet\s+al\.?$/i.test(rawAuthor.trim());
  const cleaned = rawAuthor
    .replace(/\bet\s+al\.?$/i, '')
    .replace(/,\s*$/g, '')
    .trim();

  const parts = cleaned
    .split(/\s*(?:&|\by\b|\band\b|,)\s*/i)
    .map((p) => p.trim())
    .filter((p) => p.length >= 2 && /[A-Za-zÁÉÍÓÚÑÜáéíóúñü]/.test(p));

  return {
    surnames: parts.length > 0 ? parts : cleaned ? [cleaned] : [],
    hasEtAl,
  };
}

function buildExcerpt(text: string, start: number, end: number): string {
  const left = Math.max(0, start - 48);
  const right = Math.min(text.length, end + 48);
  const prefix = left > 0 ? '…' : '';
  const suffix = right < text.length ? '…' : '';
  return `${prefix}${text.slice(left, right).replace(/\s+/g, ' ').trim()}${suffix}`;
}

function isCapitalizedToken(token: string): boolean {
  return /^[A-ZÁÉÍÓÚÑÜ]/.test(token);
}

function isStopWord(token: string): boolean {
  return NON_AUTHOR_WORDS.has(normalizeCompareText(token));
}

/**
 * Extrae citas parentéticas `(Autor, 2024)` / `(Autor & Autor, 2023, p. 12)`
 * y citas narrativas `Autor (2024)` / `Autor et al. (2020)` de un bloque de texto.
 */
export function extractInTextCitationsFromBlock(
  text: string,
  blockId: string,
  sectionTitle: string
): DetectedInTextCitation[] {
  if (!text || !text.trim()) return [];
  const results: DetectedInTextCitation[] = [];
  const coveredRanges: Array<[number, number]> = [];

  // 1) Parenthetical citations: (...) possibly containing multiple citations separated by `;`
  const parenRe = /\(([^()]{4,240})\)/g;
  let match: RegExpExecArray | null;
  while ((match = parenRe.exec(text)) !== null) {
    const inside = match[1].trim();
    const startIdx = match.index;
    const endIdx = startIdx + match[0].length;
    const segments = inside.split(';').map((s) => s.trim()).filter(Boolean);
    let foundInParen = false;

    for (const seg of segments) {
      const stripped = seg.replace(PARENTHETICAL_PREFIX_RE, '').trim();
      const citeMatch = stripped.match(
        /^([^,]{2,120}?),\s*((?:19|20)\d{2}[a-z]?|s\.\s*f\.|n\.\s*d\.)(?:\s*,\s*(.+))?$/i
      );
      if (!citeMatch) continue;

      const authorText = citeMatch[1].trim().replace(/\s+/g, ' ');
      const yearText = citeMatch[2].trim().replace(/\s+/g, ' ');
      const locator = citeMatch[3]?.trim() || undefined;

      if (!YEAR_TOKEN_RE.test(yearText)) continue;
      if (/^\d/.test(authorText)) continue;
      if (!/[A-ZÁÉÍÓÚÑÜ]/.test(authorText)) continue;

      const firstTokenNorm = normalizeCompareText(authorText.split(/\s+/)[0] ?? '');
      if (
        authorText.split(/\s+/).length === 1 &&
        NON_AUTHOR_WORDS.has(firstTokenNorm)
      ) {
        continue;
      }

      const { surnames, hasEtAl } = extractSurnamesFromAuthorText(authorText);
      if (surnames.length === 0) continue;

      foundInParen = true;
      const rawCitation =
        segments.length > 1
          ? `(${authorText}, ${yearText}${locator ? `, ${locator}` : ''})`
          : match[0];

      results.push({
        rawCitation,
        authorText,
        authorSurnames: surnames,
        hasEtAl,
        yearText,
        year: parseYearNumber(yearText),
        locator,
        style: 'parentetica',
        blockId,
        sectionTitle,
        excerpt: buildExcerpt(text, startIdx, endIdx),
        index: startIdx,
      });
    }

    if (foundInParen) {
      coveredRanges.push([startIdx, endIdx]);
    }
  }

  // 2) Narrative citations: `Autor (2024)`, `Autor y Autor (2023)`, `Autor et al. (2014, p. 12)`
  const narrativeYearRe =
    /\(\s*((?:19|20)\d{2}[a-z]?|s\.\s*f\.|n\.\s*d\.)(?:\s*,\s*((?:p{1,2}\.|párr\.?|par\.?|cap\.?|sec\.?|pp?)\s*[^()]{1,30}))?\s*\)/gi;

  while ((match = narrativeYearRe.exec(text)) !== null) {
    const parenStart = match.index;
    const parenEnd = parenStart + match[0].length;
    if (coveredRanges.some(([a, b]) => parenStart >= a && parenEnd <= b)) {
      continue;
    }

    const yearText = match[1].trim().replace(/\s+/g, ' ');
    const locator = match[2]?.trim() || undefined;

    // Look backward up to 110 chars within the current clause
    const lookbackStart = Math.max(0, parenStart - 110);
    const beforeRaw = text.slice(lookbackStart, parenStart);
    if (!/\s$/.test(beforeRaw) && beforeRaw.length > 0 && !/[A-Za-zÁÉÍÓÚÑÜáéíóúñü.]$/.test(beforeRaw)) {
      continue;
    }

    // Stop at strong clause boundaries (keep periods only when part of `et al.`)
    const beforeTrimmed = beforeRaw.replace(/\s+$/, '');
    if (!beforeTrimmed) continue;

    // Tokenize backward by whitespace
    const clause = beforeTrimmed.replace(/^.*[;:\n?!()«»"“”]/, '').trim();
    if (!clause) continue;

    const tokens = clause.split(/\s+/);
    let idx = tokens.length - 1;
    const collected: string[] = [];

    // Check optional trailing `et al.` / `et al`
    let hasEtAl = false;
    if (
      idx >= 1 &&
      /^al\.?$/i.test(tokens[idx]) &&
      /^et$/i.test(tokens[idx - 1])
    ) {
      collected.unshift(tokens[idx - 1], tokens[idx]);
      hasEtAl = true;
      idx -= 2;
    }

    // Must immediately precede with a capitalized surname/organization token (not ending with sentence period)
    if (idx < 0) continue;
    const cleanWord = (w: string) => w.replace(/^[,]+|[,]+$/g, '');
    const lastAuthorToken = cleanWord(tokens[idx]);
    if (
      !lastAuthorToken ||
      /[.]$/.test(lastAuthorToken) ||
      !isCapitalizedToken(lastAuthorToken) ||
      isStopWord(lastAuthorToken)
    ) {
      continue;
    }

    collected.unshift(lastAuthorToken);
    idx -= 1;

    // Walk backward collecting compound surnames, particles, or `&` / `y` / `and` co-authors
    let authorsFound = 1;
    while (idx >= 0 && collected.length < 8) {
      const rawTok = tokens[idx];
      // Sentence-ending period on previous token breaks the author phrase
      if (/[.]$/.test(rawTok) && !/^[A-Z]\.$/.test(rawTok)) break;
      const tok = cleanWord(rawTok);
      if (!tok) break;
      const normTok = normalizeCompareText(tok);

      // Co-author conjunction `&`, `y`, `e`, `and`
      if (
        !hasEtAl &&
        authorsFound < 3 &&
        (tok === '&' || normTok === 'y' || normTok === 'e' || normTok === 'and')
      ) {
        // Peek previous token to ensure it is a valid capitalized surname
        if (idx - 1 >= 0) {
          const prevRaw = tokens[idx - 1];
          const prevTok = cleanWord(prevRaw);
          if (
            prevTok &&
            !/[.]$/.test(prevRaw) &&
            isCapitalizedToken(prevTok) &&
            !isStopWord(prevTok)
          ) {
            collected.unshift(prevTok, tok);
            authorsFound += 1;
            idx -= 2;
            continue;
          }
        }
        break;
      }

      // Surname particle (`de`, `del`, `la`, `van`, `von`) — only if NOT preceded by a noun like `estudio de`
      if (SURNAME_PARTICLES.has(normTok)) {
        const prevWord = idx - 1 >= 0 ? normalizeCompareText(cleanWord(tokens[idx - 1])) : '';
        if (PRECEDING_NOUNS_BEFORE_DE.has(prevWord)) {
          break;
        }
        // Check if particle is part of "De la Cruz" / "Del Río" / "Van Dijk"
        if (normTok === 'la' || normTok === 'las' || normTok === 'los') {
          if (prevWord === 'de') {
            const beforeDe = idx - 2 >= 0 ? normalizeCompareText(cleanWord(tokens[idx - 2])) : '';
            if (PRECEDING_NOUNS_BEFORE_DE.has(beforeDe)) break;
            collected.unshift(cleanWord(tokens[idx - 1]), tok);
            idx -= 2;
            continue;
          }
          break;
        }
        if (isCapitalizedToken(tok) || normTok === 'van' || normTok === 'von' || normTok === 'del') {
          collected.unshift(tok);
          idx -= 1;
          continue;
        }
        break;
      }

      // Second surname / compound family name (e.g. `García Márquez`), stop on comma or stopword
      if (/,$/g.test(rawTok)) break;
      if (isCapitalizedToken(tok) && !isStopWord(tok) && authorsFound === 1 && !hasEtAl) {
        // Only merge at most 2 consecutive capitalized surname tokens (e.g., García Márquez)
        const existingNonParticle = collected.filter(
          (c) => !SURNAME_PARTICLES.has(normalizeCompareText(c))
        ).length;
        if (existingNonParticle < 2) {
          collected.unshift(tok);
          idx -= 1;
          continue;
        }
      }

      break;
    }

    const authorText = collected.join(' ').trim();
    if (!authorText || isStopWord(authorText)) continue;

    const { surnames } = extractSurnamesFromAuthorText(authorText);
    if (surnames.length === 0) continue;

    const rawCitation = `${authorText} ${match[0]}`;
    const citationStart = Math.max(0, parenStart - authorText.length - 1);

    results.push({
      rawCitation,
      authorText,
      authorSurnames: surnames,
      hasEtAl,
      yearText,
      year: parseYearNumber(yearText),
      locator,
      style: 'narrativa',
      blockId,
      sectionTitle,
      excerpt: buildExcerpt(text, citationStart, parenEnd),
      index: citationStart,
    });
  }

  return results.sort((a, b) => a.index - b.index);
}

function surnameMatches(citationSurname: string, sourceFamily: string): boolean {
  const cNorm = normalizeCompareText(citationSurname);
  const sNorm = normalizeCompareText(sourceFamily);
  if (!cNorm || !sNorm) return false;
  if (cNorm === sNorm) return true;

  const cStripped = stripLeadingParticles(cNorm);
  const sStripped = stripLeadingParticles(sNorm);
  if (cStripped && sStripped && cStripped === sStripped) return true;

  // Match compound Hispanic surnames: "García" ↔ "García Márquez"
  const cFirst = cStripped.split(' ')[0];
  const sFirst = sStripped.split(' ')[0];
  if (cFirst && sFirst && cFirst.length >= 3 && (cStripped === sFirst || sStripped === cFirst)) {
    return true;
  }

  return false;
}

export function doesCitationMatchSource(
  citation: Pick<DetectedInTextCitation, 'authorSurnames' | 'authorText' | 'hasEtAl' | 'year'>,
  source: AcademicSource
): boolean {
  const yearMatches =
    (citation.year === null && source.year === null) ||
    (citation.year !== null && source.year !== null && citation.year === source.year);

  if (!yearMatches) return false;

  if (!source.authors || source.authors.length === 0) {
    const titleNorm = normalizeCompareText(source.title);
    const authorNorm = normalizeCompareText(citation.authorText);
    return Boolean(authorNorm.length >= 3 && titleNorm.includes(authorNorm));
  }

  const firstAuthor = source.authors[0]?.family ?? '';
  const citFirst = citation.authorSurnames[0] ?? citation.authorText;

  // Check primary surname match (or full authorText against compound family name like "De la Cruz")
  const primaryMatch =
    surnameMatches(citFirst, firstAuthor) ||
    surnameMatches(citation.authorText.replace(/\bet\s+al\.?$/i, ''), firstAuthor);

  if (!primaryMatch) return false;

  // If citation explicitly lists 2 authors (`Pérez & Lara`), verify second surname also matches a co-author
  if (citation.authorSurnames.length >= 2 && !citation.hasEtAl) {
    if (source.authors.length < 2) {
      // Could still be a two-word single family name like "García Márquez"
      return surnameMatches(citation.authorText, firstAuthor);
    }
    const secondCit = citation.authorSurnames[1];
    return source.authors.slice(1).some((a) => surnameMatches(secondCit, a.family));
  }

  return true;
}

export function getDocumentSectionsForCitationCheck(
  project: EssayProject
): Array<{ blockId: string; sectionTitle: string; content: string }> {
  if (hasActiveManualDraft(project)) {
    return [
      {
        blockId: 'manual',
        sectionTitle: 'Editor manual',
        content: project.manualDraft ?? '',
      },
    ];
  }
  const spec = getDocumentTypeSpec(project.meta.documentType);
  const sections: Array<{ blockId: string; sectionTitle: string; content: string }> = [
    {
      blockId: 'intro',
      sectionTitle: spec.introLabel,
      content: project.intro.content,
    },
    ...project.facets.map((facet, idx) => ({
      blockId: facet.id,
      sectionTitle: facet.title.trim() || `Apartado ${idx + 1}`,
      content: facet.content,
    })),
    {
      blockId: 'conclusion',
      sectionTitle: spec.conclusionLabel,
      content: project.conclusion.content,
    },
  ];
  return sections;
}

/**
 * Analiza todas las secciones del documento activo y las cruza localmente contra
 * las referencias APA 7 registradas para detectar:
 * 1. Citas en texto sin referencia (`missingInBibliography`)
 * 2. Referencias guardadas que nunca fueron citadas (`uncitedReferences`)
 */
export function checkOrphanCitations(project: EssayProject): OrphanCitationReport {
  const excludedSet = new Set(project.excludedBibliographySourceIds ?? []);
  const activeSources = project.sources.filter((s) => !excludedSet.has(s.id));
  const sections = getDocumentSectionsForCitationCheck(project);

  const detected: DetectedInTextCitation[] = [];
  for (const sec of sections) {
    detected.push(...extractInTextCitationsFromBlock(sec.content, sec.blockId, sec.sectionTitle));
  }

  const matchedSourceIds = new Set<string>();
  const missingMap = new Map<string, MissingBibliographyCitation>();
  let matchedCitationsCount = 0;

  for (const cite of detected) {
    const matchedSources = activeSources.filter((src) => doesCitationMatchSource(cite, src));
    if (matchedSources.length > 0) {
      matchedCitationsCount += 1;
      for (const s of matchedSources) {
        matchedSourceIds.add(s.id);
      }
      continue;
    }

    const dedupeKey = `${normalizeCompareText(cite.authorText)}|${cite.year ?? 'sf'}`;
    const occ: OrphanCitationOccurrence = {
      blockId: cite.blockId,
      sectionTitle: cite.sectionTitle,
      rawCitation: cite.rawCitation,
      excerpt: cite.excerpt,
    };

    const existing = missingMap.get(dedupeKey);
    if (existing) {
      existing.occurrences.push(occ);
    } else {
      missingMap.set(dedupeKey, {
        id: `orphan-${dedupeKey.replace(/[^a-z0-9]+/g, '-')}`,
        rawCitation: cite.rawCitation,
        authorText: cite.authorText,
        yearText: cite.yearText,
        year: cite.year,
        style: cite.style,
        locator: cite.locator,
        blockId: cite.blockId,
        sectionTitle: cite.sectionTitle,
        excerpt: cite.excerpt,
        occurrences: [occ],
      });
    }
  }

  const uncitedReferences: UncitedReferenceItem[] = activeSources
    .filter((src) => !matchedSourceIds.has(src.id))
    .map((src) => {
      const refParts = formatApaReference(src);
      return {
        sourceId: src.id,
        source: src,
        shortBadge: formatShortSourceBadge(src),
        apaPreview: `${refParts.authorsAndYear} ${refParts.title} ${refParts.venueItalic}${refParts.venueRest}`.trim(),
      };
    });

  const missingInBibliography = Array.from(missingMap.values());
  const isClean = missingInBibliography.length === 0 && uncitedReferences.length === 0;

  let summary: string;
  if (isClean) {
    summary =
      detected.length === 0 && activeSources.length === 0
        ? 'Sin citas en texto ni referencias pendientes por conciliar.'
        : `Correspondencia APA 7 completa: ${matchedCitationsCount} cita(s) verificada(s) contra ${activeSources.length} referencia(s).`;
  } else {
    const parts: string[] = [];
    if (missingInBibliography.length > 0) {
      parts.push(
        `${missingInBibliography.length} ${
          missingInBibliography.length === 1 ? 'cita sin referencia' : 'citas sin referencia'
        }`
      );
    }
    if (uncitedReferences.length > 0) {
      parts.push(
        `${uncitedReferences.length} ${
          uncitedReferences.length === 1 ? 'referencia no citada' : 'referencias no citadas'
        }`
      );
    }
    summary = `Se detectaron ${parts.join(' y ')} en la conciliación APA 7.`;
  }

  return {
    totalInTextCitations: detected.length,
    matchedCitationsCount,
    activeReferencesCount: activeSources.length,
    excludedReferencesCount: project.sources.length - activeSources.length,
    missingInBibliography,
    uncitedReferences,
    isClean,
    summary,
  };
}

/**
 * Construye una referencia `AcademicSource` prellenada a partir de una cita huérfana
 * detectada en el texto para agilizar la acción rápida «Agregar referencia».
 */
export function buildQuickSourceFromOrphan(
  item: Pick<MissingBibliographyCitation, 'authorText' | 'year'>,
  overrides: {
    title: string;
    venue?: string;
    sourceType?: AcademicSource['sourceType'];
    authors?: AuthorName[];
    doi?: string;
  }
): AcademicSource {
  const parsed = extractSurnamesFromAuthorText(item.authorText);
  const defaultAuthors: AuthorName[] =
    overrides.authors && overrides.authors.length > 0
      ? overrides.authors
      : parsed.surnames.map((family) => ({ given: '', family }));

  return {
    id: `manual-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    title: overrides.title.trim() || `Obra de ${item.authorText}`,
    authors: defaultAuthors.length > 0 ? defaultAuthors : [{ given: '', family: item.authorText }],
    year: item.year,
    venue: overrides.venue?.trim() || 'Referencia registrada desde Stage VII',
    doi: overrides.doi?.trim() || undefined,
    sourceType: overrides.sourceType ?? 'article',
    origin: 'indirecta',
  };
}
