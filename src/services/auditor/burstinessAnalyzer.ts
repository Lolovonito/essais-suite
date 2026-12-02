import { countWords } from '../../core/apa.ts';
import type { AuditBlock, ParagraphBurstiness } from './types.ts';

function splitSentences(raw: string): string[] {
  const protectedText = raw
    .replace(/\bet al\./gi, 'et al__DOT__')
    .replace(/\bs\.\s*f\./gi, 's__DOT__f__DOT__')
    .replace(/\bp\.\s*(\d)/gi, 'p__DOT__ $1')
    .replace(/\b(Dr|Dra|Prof|Sr|Sra|Ej)\./g, '$1__DOT__');

  return protectedText
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.replace(/__DOT__/g, '.').trim())
    .filter((s) => countWords(s) > 0);
}

function firstToken(sentence: string): string {
  const cleaned = sentence
    .replace(/^[«"“¿¡(\s]+/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  const match = cleaned.match(/^[a-z0-9ñ]+/);
  return match ? match[0] : '';
}

export function analyzeBurstiness(blocks: AuditBlock[]): ParagraphBurstiness[] {
  const results: ParagraphBurstiness[] = [];

  for (const block of blocks) {
    const trimmed = block.content.trim();
    if (!trimmed) continue;

    const sentences = splitSentences(trimmed);
    const lengths = sentences.map((s) => countWords(s));
    const sentenceCount = lengths.length;
    const wordCount = lengths.reduce((a, b) => a + b, 0);

    const mean = sentenceCount > 0 ? wordCount / sentenceCount : 0;
    const variance =
      sentenceCount > 0
        ? lengths.reduce((acc, len) => acc + Math.pow(len - mean, 2), 0) / sentenceCount
        : 0;
    const stdDev = Math.sqrt(variance);

    const startCounts = new Map<string, number>();
    let consecutiveRepeats = 0;
    let prevStart = '';

    for (const s of sentences) {
      const tok = firstToken(s);
      if (!tok) continue;
      startCounts.set(tok, (startCounts.get(tok) ?? 0) + 1);
      if (tok === prevStart) {
        consecutiveRepeats += 1;
      }
      prevStart = tok;
    }

    const repeatedStarts = Array.from(startCounts.entries())
      .filter(([, count]) => count >= 3)
      .map(([word]) => word);

    const lowVariance = sentenceCount >= 3 && stdDev < 3.2;
    const isMonotonous = lowVariance || repeatedStarts.length > 0 || consecutiveRepeats >= 2;

    let advice: string | null = null;
    if (lowVariance && (repeatedStarts.length > 0 || consecutiveRepeats >= 2)) {
      advice =
        'Tus oraciones tienen una longitud muy uniforme y repiten inicios. Combina una frase breve (6 a 10 palabras) con una explicación más amplia y varía los comienzos.';
    } else if (lowVariance) {
      advice =
        'El ritmo de este párrafo es muy parejo (varianza baja). Alterna una oración corta y directa con otra más desarrollada para darle respiro al lector.';
    } else if (repeatedStarts.length > 0 || consecutiveRepeats >= 2) {
      advice =
        'Varias oraciones comienzan igual. Cambia el inicio de alguna frase con un sujeto distinto o un matiz personal.';
    }

    results.push({
      blockId: block.blockId,
      blockLabel: block.blockLabel,
      sentenceCount,
      wordCount,
      meanSentenceLength: Number(mean.toFixed(1)),
      stdDevSentenceLength: Number(stdDev.toFixed(2)),
      repeatedStarts,
      isMonotonous,
      advice,
    });
  }

  return results;
}
