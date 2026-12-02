import { formatShortSourceBadge } from '../../core/apa.ts';
import type { AcademicSource, StudioCard } from '../../core/types.ts';
import type { AuditBlock, PlagiarismMatch } from './types.ts';

interface TokenSpan {
  norm: string;
  start: number;
  end: number;
}

interface SourceCorpusEntry {
  sourceId?: string;
  cardId?: string;
  sourceLabel: string;
  authorFamily?: string;
  year?: string;
  ngramSet: Set<string>;
}

const MIN_NGRAM = 5;
const MAX_NGRAM = 7;

function tokenizeWithOffsets(text: string): TokenSpan[] {
  const tokens: TokenSpan[] = [];
  const rx = /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9]+/g;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(text)) !== null) {
    const norm = m[0]
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    if (norm) {
      tokens.push({
        norm,
        start: m.index,
        end: m.index + m[0].length,
      });
    }
  }
  return tokens;
}

function buildNgrams(tokens: TokenSpan[], n: number): Set<string> {
  const set = new Set<string>();
  if (tokens.length < n) return set;
  for (let i = 0; i <= tokens.length - n; i++) {
    const key = tokens
      .slice(i, i + n)
      .map((t) => t.norm)
      .join(' ');
    set.add(key);
  }
  return set;
}

function isRangeQuoted(text: string, start: number, end: number): boolean {
  const openChars = new Set(['«', '"', '“']);
  const closeChars = new Set(['»', '"', '”']);
  let insideGuillemets = false;
  let insideCurly = false;
  let straightCount = 0;

  for (let i = 0; i < start; i++) {
    const ch = text[i];
    if (ch === '«') insideGuillemets = true;
    else if (ch === '»') insideGuillemets = false;
    else if (ch === '“') insideCurly = true;
    else if (ch === '”') insideCurly = false;
    else if (ch === '"') straightCount += 1;
  }

  if (insideGuillemets || insideCurly || straightCount % 2 === 1) {
    return true;
  }

  const before = text.slice(Math.max(0, start - 3), start);
  const after = text.slice(end, Math.min(text.length, end + 3));
  const hasOpenBefore = Array.from(before).some((c) => openChars.has(c));
  const hasCloseAfter = Array.from(after).some((c) => closeChars.has(c));
  return hasOpenBefore && hasCloseAfter;
}

function hasApaCitationNear(
  text: string,
  start: number,
  end: number,
  authorFamily?: string,
  year?: string
): boolean {
  const windowText = text.slice(Math.max(0, start - 160), Math.min(text.length, end + 160));

  if (authorFamily && year) {
    const normWin = windowText.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const normFam = authorFamily.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (normWin.includes(normFam) && normWin.includes(year)) {
      return true;
    }
  }

  // Fallback general APA pattern: "(Apellido, 2020)" or "Apellido (2020)" or "(..., s. f.)"
  const apaPattern =
    /(?:\([A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÜÑáéíóúüñ-]+(?:\s+et\s+al\.)?(?:\s+y\s+[A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÜÑáéíóúüñ-]+)?,\s*(?:\d{4}|s\.\s*f\.)[^)]*\)|[A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÜÑáéíóúüñ-]+(?:\s+et\s+al\.)?\s*\((?:\d{4}|s\.\s*f\.)[^)]*\))/;
  return apaPattern.test(windowText);
}

function buildReferenceCorpus(
  sources: AcademicSource[],
  cards: StudioCard[]
): SourceCorpusEntry[] {
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const corpus: SourceCorpusEntry[] = [];

  for (const src of sources) {
    if (!src.abstract?.trim()) continue;
    const tokens = tokenizeWithOffsets(src.abstract);
    const ngramSet = new Set<string>();
    for (let n = MIN_NGRAM; n <= MAX_NGRAM; n++) {
      buildNgrams(tokens, n).forEach((g) => ngramSet.add(g));
    }
    if (ngramSet.size > 0) {
      corpus.push({
        sourceId: src.id,
        sourceLabel: formatShortSourceBadge(src),
        authorFamily: src.authors[0]?.family,
        year: src.year ? String(src.year) : 's. f.',
        ngramSet,
      });
    }
  }

  for (const card of cards) {
    if (card.kind === 'semilla_propia') continue;
    const rawRefText = card.originalExcerpt?.trim() || card.content.trim();
    if (!rawRefText) continue;
    const tokens = tokenizeWithOffsets(rawRefText);
    const ngramSet = new Set<string>();
    for (let n = MIN_NGRAM; n <= MAX_NGRAM; n++) {
      buildNgrams(tokens, n).forEach((g) => ngramSet.add(g));
    }
    if (ngramSet.size > 0) {
      const src = card.sourceId ? sourceMap.get(card.sourceId) : undefined;
      corpus.push({
        sourceId: src?.id ?? card.sourceId,
        cardId: card.id,
        sourceLabel: src ? formatShortSourceBadge(src) : card.title,
        authorFamily: src?.authors[0]?.family,
        year: src?.year ? String(src.year) : 's. f.',
        ngramSet,
      });
    }
  }

  return corpus;
}

export function checkPlagiarismAndCitations(
  blocks: AuditBlock[],
  sources: AcademicSource[],
  cards: StudioCard[]
): PlagiarismMatch[] {
  const corpus = buildReferenceCorpus(sources, cards);
  if (corpus.length === 0) return [];

  const matches: PlagiarismMatch[] = [];

  for (const block of blocks) {
    if (!block.content.trim()) continue;
    const tokens = tokenizeWithOffsets(block.content);
    if (tokens.length < MIN_NGRAM) continue;

    // Track intervals matched in this block to merge overlapping hits into one span
    const rawHits: Array<{
      tokenStart: number;
      tokenEnd: number;
      ngramSize: number;
      entry: SourceCorpusEntry;
    }> = [];

    for (let i = 0; i <= tokens.length - MIN_NGRAM; i++) {
      let matchedHit: { n: number; entry: SourceCorpusEntry } | null = null;
      for (let n = Math.min(MAX_NGRAM, tokens.length - i); n >= MIN_NGRAM; n--) {
        const phrase = tokens
          .slice(i, i + n)
          .map((t) => t.norm)
          .join(' ');
        const foundEntry = corpus.find((entry) => entry.ngramSet.has(phrase));
        if (foundEntry) {
          matchedHit = { n, entry: foundEntry };
          break;
        }
      }
      if (matchedHit) {
        const last = rawHits[rawHits.length - 1];
        if (
          last &&
          last.entry.sourceLabel === matchedHit.entry.sourceLabel &&
          i <= last.tokenEnd
        ) {
          last.tokenEnd = Math.max(last.tokenEnd, i + matchedHit.n);
          last.ngramSize = Math.max(last.ngramSize, matchedHit.n);
        } else {
          rawHits.push({
            tokenStart: i,
            tokenEnd: i + matchedHit.n,
            ngramSize: matchedHit.n,
            entry: matchedHit.entry,
          });
        }
      }
    }

    for (const hit of rawHits) {
      const charStart = tokens[hit.tokenStart].start;
      const charEnd = tokens[hit.tokenEnd - 1].end;
      const matchedText = block.content.slice(charStart, charEnd);
      const hasQuotes = isRangeQuoted(block.content, charStart, charEnd);
      const hasApaCitation = hasApaCitationNear(
        block.content,
        charStart,
        charEnd,
        hit.entry.authorFamily,
        hit.entry.year
      );

      matches.push({
        id: `plag-${block.blockId}-${charStart}`,
        blockId: block.blockId,
        blockLabel: block.blockLabel,
        matchedText,
        sourceId: hit.entry.sourceId,
        sourceLabel: hit.entry.sourceLabel,
        cardId: hit.entry.cardId,
        ngramSize: hit.ngramSize,
        hasQuotes,
        hasApaCitation,
        status: hasQuotes && hasApaCitation ? 'valid_quote' : 'possible_copy',
      });
    }
  }

  return matches;
}
