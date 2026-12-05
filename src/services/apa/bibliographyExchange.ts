import type { AcademicSource, AuthorName } from '../../core/types.ts';

export type BibliographyFormat = 'bib' | 'ris';

export interface MergeSourcesResult {
  added: AcademicSource[];
  skippedDuplicates: number;
  merged: AcademicSource[];
}

const LATEX_ACCENT_MAP: Record<string, Record<string, string>> = {
  "'": {
    a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú', y: 'ý', n: 'ń', c: 'ć',
    A: 'Á', E: 'É', I: 'Í', O: 'Ó', U: 'Ú', Y: 'Ý', N: 'Ń', C: 'Ć',
  },
  '`': {
    a: 'à', e: 'è', i: 'ì', o: 'ò', u: 'ù',
    A: 'À', E: 'È', I: 'Ì', O: 'Ò', U: 'Ù',
  },
  '^': {
    a: 'â', e: 'ê', i: 'î', o: 'ô', u: 'û',
    A: 'Â', E: 'Ê', I: 'Î', O: 'Ô', U: 'Û',
  },
  '~': {
    n: 'ñ', a: 'ã', o: 'õ',
    N: 'Ñ', A: 'Ã', O: 'Õ',
  },
  '"': {
    a: 'ä', e: 'ë', i: 'ï', o: 'ö', u: 'ü', y: 'ÿ',
    A: 'Ä', E: 'Ë', I: 'Ï', O: 'Ö', U: 'Ü',
  },
  c: {
    c: 'ç', C: 'Ç',
  },
};

export function decodeLatexText(raw: string): string {
  let out = raw.replace(/\r\n?/g, '\n');

  // Common LaTeX commands like {\'\i}, \'{\i}, {\'a}, \'{a}, \'a, {\~n}, \"u, \c{c}
  out = out.replace(/\{\\(['`^~"])\s*\{\\i\}\}/g, (_, acc: string) => LATEX_ACCENT_MAP[acc]?.i ?? 'i');
  out = out.replace(/\\(['`^~"])\s*\{\\i\}/g, (_, acc: string) => LATEX_ACCENT_MAP[acc]?.i ?? 'i');
  out = out.replace(/\{\\(['`^~"])\s*\{?([A-Za-z])\}?\}/g, (m, acc: string, ch: string) => LATEX_ACCENT_MAP[acc]?.[ch] ?? m);
  out = out.replace(/\\(['`^~"])\s*\{([A-Za-z])\}/g, (m, acc: string, ch: string) => LATEX_ACCENT_MAP[acc]?.[ch] ?? m);
  out = out.replace(/\\(['`^~"])([A-Za-z])/g, (m, acc: string, ch: string) => LATEX_ACCENT_MAP[acc]?.[ch] ?? m);
  out = out.replace(/\{\\c\{([cC])\}\}/g, (_, ch: string) => LATEX_ACCENT_MAP.c[ch] ?? ch);
  out = out.replace(/\\c\{([cC])\}/g, (_, ch: string) => LATEX_ACCENT_MAP.c[ch] ?? ch);

  out = out
    .replace(/\\&/g, '&')
    .replace(/\\%/g, '%')
    .replace(/\\_/g, '_')
    .replace(/\\\$/g, '$')
    .replace(/\\#/g, '#')
    .replace(/---/g, '—')
    .replace(/--/g, '–')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  return out;
}

export function normalizeDoiKey(doi?: string | null): string {
  if (!doi) return '';
  return doi
    .trim()
    .replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '')
    .trim()
    .toLowerCase();
}

function normalizeTitleYearKey(title: string, year: number | null): string {
  const cleanTitle = title
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  return `${cleanTitle}|${year ?? 'sf'}`;
}

function formatDoiUrl(doi?: string): string | undefined {
  const norm = normalizeDoiKey(doi);
  return norm ? `https://doi.org/${norm}` : undefined;
}

function parseYear(raw?: string): number | null {
  if (!raw) return null;
  const m = raw.match(/\b((?:18|19|20)\d{2})\b/);
  return m ? Number(m[1]) : null;
}

function parseSingleAuthor(raw: string): AuthorName | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Institutional/corporate name preserved in outer braces like {Organización Mundial de la Salud}
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    const cleanCorp = decodeLatexText(trimmed);
    return cleanCorp ? { given: '', family: cleanCorp } : null;
  }

  const decoded = decodeLatexText(trimmed);
  if (!decoded) return null;

  if (decoded.includes(',')) {
    const [familyPart, ...rest] = decoded.split(',');
    const family = familyPart.trim();
    const given = rest.join(' ').trim();
    return family ? { given, family } : null;
  }

  const words = decoded.split(/\s+/).filter(Boolean);
  if (words.length === 1) {
    return { given: '', family: words[0] };
  }

  // Handle common Hispanic/European particles before last surname
  const particles = new Set(['de', 'del', 'la', 'las', 'los', 'van', 'von', 'da', 'do', 'di']);
  let familyStart = words.length - 1;
  while (familyStart > 1 && particles.has(words[familyStart - 1].toLowerCase())) {
    familyStart -= 1;
  }

  return {
    given: words.slice(0, familyStart).join(' '),
    family: words.slice(familyStart).join(' '),
  };
}

function splitBibTeXAuthors(raw: string): AuthorName[] {
  const chunks: string[] = [];
  let depth = 0;
  let current = '';

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '{') depth += 1;
    else if (ch === '}' && depth > 0) depth -= 1;

    if (depth === 0 && /^\s+and\s+/i.test(raw.slice(i))) {
      const match = raw.slice(i).match(/^\s+and\s+/i);
      if (match) {
        if (current.trim()) chunks.push(current.trim());
        current = '';
        i += match[0].length - 1;
        continue;
      }
    }
    current += ch;
  }
  if (current.trim()) chunks.push(current.trim());

  return chunks.map(parseSingleAuthor).filter((a): a is AuthorName => Boolean(a));
}

function mapBibTeXEntryType(
  entryType: string,
  venue: string
): AcademicSource['sourceType'] {
  const t = entryType.toLowerCase();
  if (/wikipedia|enciclopedia|encyclopedia/i.test(venue)) return 'encyclopedia';
  if (
    t === 'book' ||
    t === 'inbook' ||
    t === 'incollection' ||
    t === 'booklet' ||
    t === 'manual'
  ) {
    return 'book';
  }
  return 'article';
}

function mapRisEntryType(ty: string, venue: string): AcademicSource['sourceType'] {
  const t = ty.trim().toUpperCase();
  if (t === 'ENCYC' || /wikipedia|enciclopedia|encyclopedia/i.test(venue)) return 'encyclopedia';
  if (t === 'BOOK' || t === 'CHAP' || t === 'EDBOOK' || t === 'EBOOK') return 'book';
  return 'article';
}

function readBibTeXFieldValue(src: string, startIndex: number): { value: string; nextIndex: number } {
  let i = startIndex;
  while (i < src.length && /\s/.test(src[i])) i += 1;
  if (i >= src.length) return { value: '', nextIndex: i };

  const opener = src[i];
  if (opener === '{') {
    let depth = 1;
    i += 1;
    const start = i;
    while (i < src.length && depth > 0) {
      if (src[i] === '{' && src[i - 1] !== '\\') depth += 1;
      else if (src[i] === '}' && src[i - 1] !== '\\') depth -= 1;
      if (depth > 0) i += 1;
    }
    return { value: src.slice(start, i), nextIndex: Math.min(src.length, i + 1) };
  }

  if (opener === '"') {
    i += 1;
    const start = i;
    let depth = 0;
    while (i < src.length) {
      if (src[i] === '{' && src[i - 1] !== '\\') depth += 1;
      else if (src[i] === '}' && src[i - 1] !== '\\' && depth > 0) depth -= 1;
      else if (src[i] === '"' && depth === 0 && src[i - 1] !== '\\') break;
      i += 1;
    }
    return { value: src.slice(start, i), nextIndex: Math.min(src.length, i + 1) };
  }

  const start = i;
  while (i < src.length && src[i] !== ',' && src[i] !== '}' && src[i] !== ')') {
    i += 1;
  }
  return { value: src.slice(start, i).trim(), nextIndex: i };
}

/**
 * Parsea un archivo BibTeX (`.bib`) exportado desde Zotero, Mendeley o gestores académicos
 * y lo normaliza al esquema `AcademicSource`.
 */
export function parseBibTeX(rawText: string): AcademicSource[] {
  if (!rawText || !rawText.trim()) return [];
  const sources: AcademicSource[] = [];
  const text = rawText.replace(/\r\n?/g, '\n');
  let cursor = 0;
  let seq = 0;

  while (cursor < text.length) {
    const atPos = text.indexOf('@', cursor);
    if (atPos === -1) break;

    const headMatch = text.slice(atPos).match(/^@([a-zA-Z]+)\s*([{(])/);
    if (!headMatch) {
      cursor = atPos + 1;
      continue;
    }

    const entryType = headMatch[1].toLowerCase();
    const openChar = headMatch[2];
    const closeChar = openChar === '{' ? '}' : ')';
    let bodyStart = atPos + headMatch[0].length;

    // Skip @comment / @preamble / @string metadata blocks
    let depth = 1;
    let i = bodyStart;
    while (i < text.length && depth > 0) {
      const ch = text[i];
      if (ch === openChar && text[i - 1] !== '\\') depth += 1;
      else if (ch === closeChar && text[i - 1] !== '\\') depth -= 1;
      i += 1;
    }
    const rawBody = text.slice(bodyStart, Math.max(bodyStart, i - 1));
    cursor = i;

    if (entryType === 'comment' || entryType === 'preamble' || entryType === 'string') {
      continue;
    }

    const firstComma = rawBody.indexOf(',');
    if (firstComma === -1) continue;
    const citeKey = rawBody.slice(0, firstComma).trim();
    const fieldsRaw = rawBody.slice(firstComma + 1);

    const fields: Record<string, string> = {};
    let fIdx = 0;
    while (fIdx < fieldsRaw.length) {
      while (fIdx < fieldsRaw.length && /[\s,]/.test(fieldsRaw[fIdx])) fIdx += 1;
      if (fIdx >= fieldsRaw.length) break;

      const nameStart = fIdx;
      while (fIdx < fieldsRaw.length && /[a-zA-Z0-9_-]/.test(fieldsRaw[fIdx])) fIdx += 1;
      const fieldName = fieldsRaw.slice(nameStart, fIdx).trim().toLowerCase();
      while (fIdx < fieldsRaw.length && /\s/.test(fieldsRaw[fIdx])) fIdx += 1;
      if (!fieldName || fieldsRaw[fIdx] !== '=') {
        fIdx += 1;
        continue;
      }
      fIdx += 1; // skip '='
      const { value, nextIndex } = readBibTeXFieldValue(fieldsRaw, fIdx);
      fIdx = nextIndex;
      fields[fieldName] = value;
    }

    const title = decodeLatexText(fields.title ?? '');
    if (!title) continue;

    const authors = fields.author
      ? splitBibTeXAuthors(fields.author)
      : fields.editor
        ? splitBibTeXAuthors(fields.editor)
        : [];

    const venue = decodeLatexText(
      fields.journal ||
        fields.journaltitle ||
        fields.booktitle ||
        fields.publisher ||
        fields.school ||
        fields.institution ||
        ''
    );

    const year = parseYear(fields.year || fields.date);
    const volume = decodeLatexText(fields.volume ?? '') || undefined;
    const issue = decodeLatexText(fields.number || fields.issue || '') || undefined;
    const pages = decodeLatexText(fields.pages ?? '') || undefined;
    const doi = formatDoiUrl(decodeLatexText(fields.doi ?? ''));
    const url = decodeLatexText(fields.url ?? '') || undefined;
    const abstract = decodeLatexText(fields.abstract ?? '') || undefined;
    const language = decodeLatexText(fields.language || fields.langid || '') || undefined;
    const sourceType = mapBibTeXEntryType(entryType, venue);

    seq += 1;
    sources.push({
      id: `bib-${citeKey.replace(/[^a-zA-Z0-9_-]/g, '') || seq}-${Date.now()}-${seq}`,
      title,
      authors: authors.length > 0 ? authors : [{ given: '', family: 'Autor desconocido' }],
      year,
      venue: venue || (sourceType === 'book' ? 'Editorial académica' : 'Publicación académica'),
      volume,
      issue,
      pages,
      doi,
      openAccessUrl: url,
      abstract,
      language,
      sourceType,
      origin: 'indirecta',
    });
  }

  return sources;
}

/**
 * Parsea un archivo RIS (`.ris`) de Zotero, Mendeley, EndNote o bases de datos académicas
 * y lo normaliza al esquema `AcademicSource`.
 */
export function parseRIS(rawText: string): AcademicSource[] {
  if (!rawText || !rawText.trim()) return [];
  const lines = rawText.replace(/\r\n?/g, '\n').split('\n');
  const records: Array<Record<string, string[]>> = [];
  let current: Record<string, string[]> | null = null;
  let lastTag: string | null = null;

  for (const line of lines) {
    const tagMatch = line.match(/^([A-Z0-9]{2})\s*-\s?(.*)$/);
    if (tagMatch) {
      const tag = tagMatch[1].toUpperCase();
      const value = tagMatch[2].trim();

      if (tag === 'TY') {
        if (current) records.push(current);
        current = { TY: [value] };
        lastTag = 'TY';
        continue;
      }

      if (tag === 'ER') {
        if (current) {
          records.push(current);
          current = null;
        }
        lastTag = null;
        continue;
      }

      if (!current) {
        current = {};
      }
      if (!current[tag]) current[tag] = [];
      current[tag].push(value);
      lastTag = tag;
    } else if (current && lastTag && line.trim()) {
      const arr = current[lastTag];
      if (arr && arr.length > 0) {
        arr[arr.length - 1] = `${arr[arr.length - 1]} ${line.trim()}`.trim();
      }
    }
  }
  if (current && Object.keys(current).length > 0) {
    records.push(current);
  }

  const sources: AcademicSource[] = [];
  records.forEach((rec, idx) => {
    const title = (rec.TI?.[0] || rec.T1?.[0] || rec.CT?.[0] || '').trim();
    if (!title) return;

    const rawAuthors = [...(rec.AU ?? []), ...(rec.A1 ?? [])];
    const authors = rawAuthors
      .map(parseSingleAuthor)
      .filter((a): a is AuthorName => Boolean(a));

    const ty = rec.TY?.[0] ?? 'JOUR';
    const venue = (
      rec.JF?.[0] ||
      rec.JO?.[0] ||
      rec.T2?.[0] ||
      rec.BT?.[0] ||
      rec.PB?.[0] ||
      ''
    ).trim();

    const year = parseYear(rec.PY?.[0] || rec.Y1?.[0] || rec.DA?.[0]);
    const volume = rec.VL?.[0]?.trim() || undefined;
    const issue = rec.IS?.[0]?.trim() || undefined;
    const sp = rec.SP?.[0]?.trim() || '';
    const ep = rec.EP?.[0]?.trim() || '';
    const pages = sp && ep ? `${sp}-${ep}` : sp || undefined;
    const doi = formatDoiUrl(rec.DO?.[0] || rec.DI?.[0]);
    const openAccessUrl = rec.UR?.[0]?.trim() || rec.L2?.[0]?.trim() || undefined;
    const pdfUrl = rec.L1?.[0]?.trim() || undefined;
    const abstract = (rec.AB?.[0] || rec.N2?.[0] || '').trim() || undefined;
    const language = rec.LA?.[0]?.trim() || undefined;
    const sourceType = mapRisEntryType(ty, venue);

    sources.push({
      id: `ris-${Date.now()}-${idx + 1}`,
      title,
      authors: authors.length > 0 ? authors : [{ given: '', family: 'Autor desconocido' }],
      year,
      venue: venue || (sourceType === 'book' ? 'Editorial académica' : 'Publicación académica'),
      volume,
      issue,
      pages,
      doi,
      openAccessUrl,
      pdfUrl,
      abstract,
      language,
      sourceType,
      origin: 'indirecta',
    });
  });

  return sources;
}

/**
 * Detecta automáticamente el formato (`.bib` o `.ris`) y parsea las fuentes.
 */
export function detectAndParseBibliography(
  rawText: string,
  fileName?: string
): { format: BibliographyFormat; sources: AcademicSource[] } {
  const lowerName = (fileName ?? '').toLowerCase();
  if (lowerName.endsWith('.ris')) {
    return { format: 'ris', sources: parseRIS(rawText) };
  }
  if (lowerName.endsWith('.bib') || lowerName.endsWith('.bibtex')) {
    return { format: 'bib', sources: parseBibTeX(rawText) };
  }
  if (/^\s*TY\s*-/m.test(rawText)) {
    return { format: 'ris', sources: parseRIS(rawText) };
  }
  return { format: 'bib', sources: parseBibTeX(rawText) };
}

/**
 * Deduplica fuentes importadas por DOI o por título + año frente a las ya registradas
 * en el proyecto y entre sí.
 */
export function mergeImportedSources(
  existing: AcademicSource[],
  incoming: AcademicSource[]
): MergeSourcesResult {
  const seenDois = new Set<string>();
  const seenTitleYears = new Set<string>();

  for (const src of existing) {
    const d = normalizeDoiKey(src.doi);
    if (d) seenDois.add(d);
    seenTitleYears.add(normalizeTitleYearKey(src.title, src.year));
  }

  const added: AcademicSource[] = [];
  let skippedDuplicates = 0;

  for (const cand of incoming) {
    const d = normalizeDoiKey(cand.doi);
    const tyKey = normalizeTitleYearKey(cand.title, cand.year);
    const isDuplicate = (d && seenDois.has(d)) || seenTitleYears.has(tyKey);

    if (isDuplicate) {
      skippedDuplicates += 1;
      continue;
    }

    if (d) seenDois.add(d);
    seenTitleYears.add(tyKey);
    added.push(cand);
  }

  return {
    added,
    skippedDuplicates,
    merged: [...added, ...existing],
  };
}

function buildBibTeXKey(src: AcademicSource, usedKeys: Set<string>): string {
  const famRaw = (src.authors[0]?.family || 'anon')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '');
  const titleWord = (src.title.split(/\s+/).find((w) => w.length >= 4) || 'ref')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '');
  const base = `${famRaw || 'ref'}${src.year ?? 'nd'}${titleWord.slice(0, 12)}`;
  let key = base;
  let suffix = 2;
  while (usedKeys.has(key)) {
    key = `${base}${String.fromCharCode(95 + suffix)}`;
    suffix += 1;
  }
  usedKeys.add(key);
  return key;
}

function escapeBibTeXValue(value: string): string {
  return value.replace(/\r?\n+/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Serializa fuentes `AcademicSource[]` a formato BibTeX estándar (`.bib`)
 * compatible con Zotero y Mendeley.
 */
export function exportToBibTeX(sources: AcademicSource[]): string {
  const usedKeys = new Set<string>();

  return sources
    .map((src) => {
      const entryType =
        src.sourceType === 'book'
          ? 'book'
          : src.sourceType === 'encyclopedia'
            ? 'misc'
            : 'article';
      const key = buildBibTeXKey(src, usedKeys);
      const authorStr = src.authors
        .map((a) => (a.given.trim() ? `${a.family.trim()}, ${a.given.trim()}` : a.family.trim()))
        .filter(Boolean)
        .join(' and ');

      const lines: string[] = [`@${entryType}{${key},`];
      if (authorStr) lines.push(`  author = {${escapeBibTeXValue(authorStr)}},`);
      lines.push(`  title = {${escapeBibTeXValue(src.title)}},`);
      if (src.year) lines.push(`  year = {${src.year}},`);
      if (src.venue.trim()) {
        const venueField = src.sourceType === 'book' ? 'publisher' : src.sourceType === 'encyclopedia' ? 'howpublished' : 'journal';
        lines.push(`  ${venueField} = {${escapeBibTeXValue(src.venue)}},`);
      }
      if (src.volume?.trim()) lines.push(`  volume = {${escapeBibTeXValue(src.volume)}},`);
      if (src.issue?.trim()) lines.push(`  number = {${escapeBibTeXValue(src.issue)}},`);
      if (src.pages?.trim()) lines.push(`  pages = {${escapeBibTeXValue(src.pages)}},`);
      const cleanDoi = normalizeDoiKey(src.doi);
      if (cleanDoi) lines.push(`  doi = {${cleanDoi}},`);
      const url = src.openAccessUrl || src.pdfUrl;
      if (url?.trim()) lines.push(`  url = {${escapeBibTeXValue(url)}},`);
      if (src.abstract?.trim()) lines.push(`  abstract = {${escapeBibTeXValue(src.abstract)}},`);

      // Remove trailing comma on final field
      const last = lines[lines.length - 1];
      lines[lines.length - 1] = last.replace(/,$/, '');
      lines.push('}');
      return lines.join('\n');
    })
    .join('\n\n');
}

/**
 * Serializa fuentes `AcademicSource[]` a formato RIS estándar (`.ris`)
 * compatible con Zotero, Mendeley y EndNote.
 */
export function exportToRIS(sources: AcademicSource[]): string {
  return sources
    .map((src) => {
      const ty =
        src.sourceType === 'book'
          ? 'BOOK'
          : src.sourceType === 'encyclopedia'
            ? 'ENCYC'
            : 'JOUR';

      const lines: string[] = [`TY  - ${ty}`];
      lines.push(`TI  - ${src.title.replace(/\r?\n+/g, ' ').trim()}`);

      for (const a of src.authors) {
        const formatted = a.given.trim()
          ? `${a.family.trim()}, ${a.given.trim()}`
          : a.family.trim();
        if (formatted) lines.push(`AU  - ${formatted}`);
      }

      if (src.year) lines.push(`PY  - ${src.year}`);
      if (src.venue.trim()) {
        const venueTag = src.sourceType === 'book' ? 'PB' : 'JO';
        lines.push(`${venueTag}  - ${src.venue.trim()}`);
      }
      if (src.volume?.trim()) lines.push(`VL  - ${src.volume.trim()}`);
      if (src.issue?.trim()) lines.push(`IS  - ${src.issue.trim()}`);
      if (src.pages?.trim()) {
        const pageParts = src.pages.split(/[-–—]/).map((p) => p.trim()).filter(Boolean);
        if (pageParts[0]) lines.push(`SP  - ${pageParts[0]}`);
        if (pageParts[1]) lines.push(`EP  - ${pageParts[1]}`);
      }
      const cleanDoi = normalizeDoiKey(src.doi);
      if (cleanDoi) lines.push(`DO  - ${cleanDoi}`);
      const url = src.openAccessUrl || src.pdfUrl;
      if (url?.trim()) lines.push(`UR  - ${url.trim()}`);
      if (src.abstract?.trim()) {
        lines.push(`AB  - ${src.abstract.replace(/\r?\n+/g, ' ').trim()}`);
      }
      lines.push('ER  - ');
      return lines.join('\n');
    })
    .join('\n\n');
}

function slugifyFile(raw?: string): string {
  return (
    (raw ?? '')
      .toLowerCase()
      .replace(/[^a-z0-9áéíóúñ]+/gi, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'referencias-essais'
  );
}

export function downloadBibliographyFile(
  sources: AcademicSource[],
  format: BibliographyFormat,
  baseTitle?: string
): void {
  if (typeof document === 'undefined') return;
  const content = format === 'bib' ? exportToBibTeX(sources) : exportToRIS(sources);
  const mime =
    format === 'bib'
      ? 'application/x-bibtex;charset=utf-8'
      : 'application/x-research-info-systems;charset=utf-8';
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slugifyFile(baseTitle)}.${format}`;
  a.click();
  URL.revokeObjectURL(url);
}
