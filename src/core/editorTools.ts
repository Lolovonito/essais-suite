import { countWords } from './apa.ts';
import { detectAiCliches } from '../services/auditor/clicheDetector.ts';
import type { ClicheMatch } from '../services/auditor/types.ts';
import type { EssayProject } from './types.ts';

export type EditorFormatAction =
  | 'bold'
  | 'italic'
  | 'strike'
  | 'h2'
  | 'h3'
  | 'ul'
  | 'ol'
  | 'quote'
  | 'clear'
  | 'uppercase'
  | 'lowercase'
  | 'sentencecase';

export interface EditorFormatResult {
  nextText: string;
  nextCursorStart: number;
  nextCursorEnd: number;
}

export interface ComposeBlockSlice {
  key: string;
  label: string;
  text: string;
}

export interface FindMatch {
  blockKey: string;
  blockLabel: string;
  start: number;
  end: number;
}

export interface DocumentStats {
  wordCount: number;
  charCount: number;
  charCountNoSpaces: number;
  sentenceCount: number;
  estimatedPages: number;
  readingMinutes: number;
}

export interface RepeatedWordInfo {
  word: string;
  count: number;
}

export interface LongSentenceInfo {
  snippet: string;
  words: number;
}

export interface WritingStyleReport extends DocumentStats {
  repeatedWords: RepeatedWordInfo[];
  longSentences: LongSentenceInfo[];
  cliches: ClicheMatch[];
}

const SPANISH_STOPWORDS = new Set([
  'para', 'como', 'pero', 'sobre', 'entre', 'desde', 'hasta', 'hacia', 'segun',
  'este', 'esta', 'esto', 'estos', 'estas', 'ese', 'esa', 'eso', 'esos', 'esas',
  'aquel', 'aquella', 'aquello', 'aquellos', 'aquellas', 'todo', 'toda', 'todos', 'todas',
  'otro', 'otra', 'otros', 'otras', 'mismo', 'misma', 'mismos', 'mismas',
  'mucho', 'mucha', 'muchos', 'muchas', 'poco', 'poca', 'pocos', 'pocas',
  'cuando', 'donde', 'quien', 'quienes', 'cual', 'cuales', 'cuyo', 'cuya',
  'porque', 'aunque', 'mientras', 'ademas', 'entonces', 'luego', 'tambien', 'tampoco',
  'siempre', 'nunca', 'solo', 'solamente', 'ahora', 'aqui', 'alli', 'cada',
  'tiene', 'tienen', 'puede', 'pueden', 'debe', 'deben', 'hacer', 'hace', 'hacen',
  'sido', 'siendo', 'estar', 'estan', 'estaba', 'fueron', 'habia', 'haber',
  'unos', 'unas', 'ante', 'bajo', 'cabe', 'contra', 'durante', 'mediante', 'tras',
  'sino', 'pues', 'algo', 'nada', 'nadie', 'algun', 'alguna', 'algunos', 'algunas',
  'ningun', 'ninguna', 'mas', 'menos', 'muy', 'bien', 'forma', 'parte', 'manera',
]);

function toggleInlineWrap(
  text: string,
  selStart: number,
  selEnd: number,
  marker: string,
  placeholder: string
): EditorFormatResult {
  const mLen = marker.length;
  const selected = text.slice(selStart, selEnd);

  if (selected.length >= mLen * 2 && selected.startsWith(marker) && selected.endsWith(marker)) {
    const inner = selected.slice(mLen, selected.length - mLen);
    const nextText = `${text.slice(0, selStart)}${inner}${text.slice(selEnd)}`;
    return { nextText, nextCursorStart: selStart, nextCursorEnd: selStart + inner.length };
  }

  const hasSurrounding =
    selStart >= mLen &&
    text.slice(selStart - mLen, selStart) === marker &&
    text.slice(selEnd, selEnd + mLen) === marker;

  if (hasSurrounding) {
    const nextText = `${text.slice(0, selStart - mLen)}${selected}${text.slice(selEnd + mLen)}`;
    const nextStart = selStart - mLen;
    return { nextText, nextCursorStart: nextStart, nextCursorEnd: nextStart + selected.length };
  }

  const content = selected || placeholder;
  const wrapped = `${marker}${content}${marker}`;
  const nextText = `${text.slice(0, selStart)}${wrapped}${text.slice(selEnd)}`;
  const innerStart = selStart + mLen;
  return { nextText, nextCursorStart: innerStart, nextCursorEnd: innerStart + content.length };
}

function stripFormattingMarks(fragment: string): string {
  return fragment
    .replace(/\*\*([\s\S]*?)\*\*/g, '$1')
    .replace(/~~([\s\S]*?)~~/g, '$1')
    .replace(/\*([^*\n]+?)\*/g, '$1')
    .replace(/^[ \t]*(?:#{1,6}\s+|>\s*|[-*]\s+|\d+\.\s+)/gm, '');
}

function toSentenceCase(input: string): string {
  const lower = input.toLowerCase();
  return lower.replace(/(^\s*|[.!?]\s+)([a-zñáéíóúü])/gi, (_, lead: string, ch: string) => {
    return `${lead}${ch.toUpperCase()}`;
  });
}

/**
 * Applies a rich-text/Markdown formatting or transformation action to the selected range
 * inside a plain-text prose block, returning the updated text and selection bounds.
 */
export function applyEditorFormatAction(
  text: string,
  selStart: number,
  selEnd: number,
  action: EditorFormatAction
): EditorFormatResult {
  const start = Math.max(0, Math.min(selStart, text.length));
  const end = Math.max(start, Math.min(selEnd, text.length));
  const selected = text.slice(start, end);

  if (action === 'bold') {
    return toggleInlineWrap(text, start, end, '**', 'texto destacado');
  }
  if (action === 'italic') {
    return toggleInlineWrap(text, start, end, '*', 'énfasis o título');
  }
  if (action === 'strike') {
    return toggleInlineWrap(text, start, end, '~~', 'texto tachado');
  }

  if (action === 'h2' || action === 'h3') {
    const marker = action === 'h2' ? '## ' : '### ';
    const placeholder = action === 'h2' ? 'Subtítulo de apartado' : 'Subapartado';
    const prefix = start > 0 && text[start - 1] !== '\n' ? '\n\n' : '';
    const cleanSel = selected.replace(/^#{1,6}\s+/, '');
    const body = `${prefix}${marker}${cleanSel || placeholder}`;
    const nextText = `${text.slice(0, start)}${body}${text.slice(end)}`;
    const contentStart = start + prefix.length + marker.length;
    const contentLen = (cleanSel || placeholder).length;
    return { nextText, nextCursorStart: contentStart, nextCursorEnd: contentStart + contentLen };
  }

  if (action === 'ul' || action === 'ol') {
    const lines = (selected || (action === 'ul' ? 'Primer punto' : 'Primer paso')).split('\n');
    const formatted = lines
      .map((line, i) => {
        const clean = line.replace(/^([-*]|\d+\.)\s*/, '');
        return action === 'ul' ? `- ${clean}` : `${i + 1}. ${clean}`;
      })
      .join('\n');
    const prefix = start > 0 && text[start - 1] !== '\n' ? '\n' : '';
    const body = `${prefix}${formatted}`;
    const nextText = `${text.slice(0, start)}${body}${text.slice(end)}`;
    const cursor = start + body.length;
    return { nextText, nextCursorStart: cursor, nextCursorEnd: cursor };
  }

  if (action === 'quote') {
    const replacement = selected ? `«${selected}»` : `${start > 0 && text[start - 1] !== '\n' ? '\n' : ''}> Cita en bloque o idea clave`;
    const nextText = `${text.slice(0, start)}${replacement}${text.slice(end)}`;
    const cursor = start + replacement.length;
    return { nextText, nextCursorStart: cursor, nextCursorEnd: cursor };
  }

  if (action === 'uppercase' || action === 'lowercase' || action === 'sentencecase') {
    if (!selected) {
      return { nextText: text, nextCursorStart: start, nextCursorEnd: end };
    }
    const transformed =
      action === 'uppercase'
        ? selected.toUpperCase()
        : action === 'lowercase'
          ? selected.toLowerCase()
          : toSentenceCase(selected);
    const nextText = `${text.slice(0, start)}${transformed}${text.slice(end)}`;
    return { nextText, nextCursorStart: start, nextCursorEnd: start + transformed.length };
  }

  // 'clear': limpia marcas en la selección o en la línea/párrafo activo
  if (selected) {
    const cleaned = stripFormattingMarks(selected);
    const nextText = `${text.slice(0, start)}${cleaned}${text.slice(end)}`;
    return { nextText, nextCursorStart: start, nextCursorEnd: start + cleaned.length };
  }

  const lineStart = text.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
  const lineEndRaw = text.indexOf('\n', start);
  const lineEnd = lineEndRaw === -1 ? text.length : lineEndRaw;
  const line = text.slice(lineStart, lineEnd);
  const cleanedLine = stripFormattingMarks(line);
  const nextText = `${text.slice(0, lineStart)}${cleanedLine}${text.slice(lineEnd)}`;
  const nextCursor = Math.min(lineStart + cleanedLine.length, start);
  return { nextText, nextCursorStart: nextCursor, nextCursorEnd: nextCursor };
}

/** Literal (non-regex) search across all manuscript blocks. */
export function findTextMatches(
  blocks: ComposeBlockSlice[],
  query: string,
  caseSensitive = false
): FindMatch[] {
  if (!query) return [];
  const needle = caseSensitive ? query : query.toLowerCase();
  const needleLen = query.length;
  const matches: FindMatch[] = [];

  for (const block of blocks) {
    const haystack = caseSensitive ? block.text : block.text.toLowerCase();
    let from = 0;
    while (from <= haystack.length - needleLen) {
      const idx = haystack.indexOf(needle, from);
      if (idx === -1) break;
      matches.push({
        blockKey: block.key,
        blockLabel: block.label,
        start: idx,
        end: idx + needleLen,
      });
      from = idx + Math.max(1, needleLen);
    }
  }

  return matches;
}

export function replaceMatchInText(
  text: string,
  start: number,
  end: number,
  replacement: string
): string {
  return `${text.slice(0, start)}${replacement}${text.slice(end)}`;
}

export function replaceAllInText(
  text: string,
  query: string,
  replacement: string,
  caseSensitive = false
): { nextText: string; count: number } {
  if (!query) return { nextText: text, count: 0 };
  const needle = caseSensitive ? query : query.toLowerCase();
  const haystack = caseSensitive ? text : text.toLowerCase();
  let from = 0;
  let count = 0;
  let out = '';

  while (from <= haystack.length - query.length) {
    const idx = haystack.indexOf(needle, from);
    if (idx === -1) break;
    out += text.slice(from, idx) + replacement;
    from = idx + query.length;
    count += 1;
  }

  if (count === 0) return { nextText: text, count: 0 };
  out += text.slice(from);
  return { nextText: out, count };
}

function splitProseSentences(raw: string): string[] {
  const protectedText = raw
    .replace(/\bet al\./gi, 'et al__DOT__')
    .replace(/\bs\.\s*f\./gi, 's__DOT__f__DOT__')
    .replace(/\bp\.\s*(\d)/gi, 'p__DOT__ $1')
    .replace(/\b(Dr|Dra|Prof|Sr|Sra|Ej)\./g, '$1__DOT__');

  return protectedText
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.replace(/__DOT__/g, '.').trim())
    .filter((s) => countWords(s) > 0);
}

/** Computes aggregate word, character, sentence, APA page, and reading-time stats. */
export function computeDocumentStats(allText: string): DocumentStats {
  const trimmed = allText.trim();
  if (!trimmed) {
    return {
      wordCount: 0,
      charCount: 0,
      charCountNoSpaces: 0,
      sentenceCount: 0,
      estimatedPages: 1,
      readingMinutes: 0,
    };
  }
  const wordCount = countWords(trimmed);
  const charCount = allText.length;
  const charCountNoSpaces = allText.replace(/\s+/g, '').length;
  const sentenceCount = splitProseSentences(trimmed).length;
  const estimatedPages = Math.max(1, Math.ceil(wordCount / 250));
  const readingMinutes = Math.max(1, Math.ceil(wordCount / 200));

  return {
    wordCount,
    charCount,
    charCountNoSpaces,
    sentenceCount,
    estimatedPages,
    readingMinutes,
  };
}

/**
 * Analyzes an active manuscript block for style alerts: AI clichés,
 * repeated content words (>=3 times), and overly long sentences (>35 words).
 */
export function analyzeActiveBlockStyle(
  blockId: string,
  blockLabel: string,
  text: string
): WritingStyleReport {
  const stats = computeDocumentStats(text);
  const cliches = detectAiCliches([{ blockId, blockLabel, content: text }]);

  const wordCounts = new Map<string, { display: string; count: number }>();
  const tokens = text.match(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{4,}/g) ?? [];
  for (const tok of tokens) {
    const normalized = tok.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (SPANISH_STOPWORDS.has(normalized)) continue;
    const entry = wordCounts.get(normalized);
    if (entry) {
      entry.count += 1;
    } else {
      wordCounts.set(normalized, { display: tok.toLowerCase(), count: 1 });
    }
  }

  const repeatedWords: RepeatedWordInfo[] = Array.from(wordCounts.values())
    .filter((entry) => entry.count >= 3)
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
    .map((entry) => ({ word: entry.display, count: entry.count }));

  const longSentences: LongSentenceInfo[] = [];
  for (const sentence of splitProseSentences(text)) {
    const words = countWords(sentence);
    if (words > 35) {
      const snippet = sentence.length > 92 ? `${sentence.slice(0, 89).trimEnd()}…` : sentence;
      longSentences.push({ snippet, words });
    }
  }

  return {
    ...stats,
    repeatedWords,
    longSentences: longSentences.slice(0, 4),
    cliches,
  };
}

/** Joins guided blocks (`intro`, `facets`, `conclusion`) into a single free-writing draft. */
export function joinGuidedBlocksToFreeText(
  intro: string,
  facets: ReadonlyArray<{ content: string }>,
  conclusion: string
): string {
  return [intro, ...facets.map((f) => f.content), conclusion]
    .map((part) => part.trim())
    .filter(Boolean)
    .join('\n\n');
}

/**
 * Syncs a continuous free-writing text back into structured guided blocks (`intro`, `facets`, `conclusion`)
 * while preserving every facet's metadata (id, title, kind, linked cards, and cited sources).
 */
export function syncFreeTextToBlocks<T extends { content: string }>(
  freeText: string,
  facets: readonly T[]
): { introContent: string; facets: T[]; conclusionContent: string } {
  const normalized = freeText.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return {
      introContent: '',
      facets: facets.map((f) => ({ ...f, content: '' })),
      conclusionContent: '',
    };
  }

  const paragraphs = normalized
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (facets.length === 0 || paragraphs.length <= 1) {
    return {
      introContent: normalized,
      facets: facets.map((f) => ({ ...f, content: '' })),
      conclusionContent: '',
    };
  }

  if (paragraphs.length === 2) {
    return {
      introContent: paragraphs[0],
      facets: facets.map((f, idx) => ({ ...f, content: idx === 0 ? paragraphs[1] : '' })),
      conclusionContent: '',
    };
  }

  const introContent = paragraphs[0];
  const conclusionContent = paragraphs[paragraphs.length - 1];
  const middle = paragraphs.slice(1, -1);

  const nextFacets = facets.map((f, idx) => {
    if (idx < facets.length - 1) {
      return { ...f, content: middle[idx] ?? '' };
    }
    const rest = middle.slice(idx);
    return { ...f, content: rest.join('\n\n') };
  });

  return {
    introContent,
    facets: nextFacets,
    conclusionContent,
  };
}

/**
 * Determina si el proyecto tiene un borrador activo del editor manual (Escritura libre).
 * Cuando es verdadero, `project.manualDraft` es la fuente de verdad primaria del manuscrito.
 */
export function hasActiveManualDraft(
  project: Pick<EssayProject, 'composeMode' | 'manualDraft'>
): boolean {
  return typeof project.manualDraft === 'string';
}

/**
 * Devuelve el texto plano efectivo del manuscrito usando la única fuente de verdad:
 * `manualDraft` cuando el editor manual está activo, o los bloques guiados concatenados.
 */
export function getEffectiveManuscriptText(
  project: Pick<EssayProject, 'composeMode' | 'manualDraft' | 'intro' | 'facets' | 'conclusion'>
): string {
  if (hasActiveManualDraft(project)) {
    return project.manualDraft ?? '';
  }
  return joinGuidedBlocksToFreeText(
    project.intro.content,
    project.facets,
    project.conclusion.content
  );
}

/**
 * Sincroniza de forma atómica el texto editado en el editor manual con `EssayProject`:
 * persiste `manualDraft` exacto + `composeMode: 'free'` y mantiene alineados los bloques
 * guiados (`intro`, `facets`, `conclusion`) preservando metadatos de cada faceta.
 */
export function applyManualDraftToProject(
  prev: EssayProject,
  nextManualText: string,
  options?: { citedSourceId?: string }
): EssayProject {
  const synced = syncFreeTextToBlocks(nextManualText, prev.facets);
  const citedSourceId = options?.citedSourceId;
  return {
    ...prev,
    composeMode: 'free',
    manualDraft: nextManualText,
    intro: {
      ...prev.intro,
      content: synced.introContent,
      citedSourceIds: citedSourceId
        ? Array.from(new Set([...prev.intro.citedSourceIds, citedSourceId]))
        : prev.intro.citedSourceIds,
    },
    facets: synced.facets,
    conclusion: {
      ...prev.conclusion,
      content: synced.conclusionContent,
    },
  };
}

/** Activa el modo de editor manual inicializando `manualDraft` desde los bloques actuales si no existía. */
export function enterManualDraftMode(prev: EssayProject): EssayProject {
  const initialDraft =
    typeof prev.manualDraft === 'string'
      ? prev.manualDraft
      : joinGuidedBlocksToFreeText(prev.intro.content, prev.facets, prev.conclusion.content);
  return {
    ...prev,
    composeMode: 'free',
    manualDraft: initialDraft,
  };
}

/** Regresa al modo guiado haciendo flush previo de `manualDraft` hacia los bloques estructurados. */
export function exitManualDraftMode(prev: EssayProject): EssayProject {
  if (typeof prev.manualDraft !== 'string') {
    return {
      ...prev,
      composeMode: 'guided',
      manualDraft: undefined,
    };
  }
  const synced = syncFreeTextToBlocks(prev.manualDraft, prev.facets);
  return {
    ...prev,
    composeMode: 'guided',
    manualDraft: undefined,
    intro: {
      ...prev.intro,
      content: synced.introContent,
    },
    facets: synced.facets,
    conclusion: {
      ...prev.conclusion,
      content: synced.conclusionContent,
    },
  };
}
