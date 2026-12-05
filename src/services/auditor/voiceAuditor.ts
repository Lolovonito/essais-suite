import { countWords } from '../../core/apa.ts';
import { hasActiveManualDraft } from '../../core/editorTools.ts';
import type { EssayProject } from '../../core/types.ts';
import { analyzeBurstiness } from './burstinessAnalyzer.ts';
import { detectAiCliches } from './clicheDetector.ts';
import { checkPlagiarismAndCitations } from './plagiarismChecker.ts';
import type { AuditBlock, VoiceAuditReport } from './types.ts';

function estimateQuotedWords(text: string): number {
  const matches = text.match(/[«"“]([^»"”]{12,})[»"”]/g);
  if (!matches) return 0;
  return matches.reduce((acc, m) => acc + countWords(m), 0);
}

export function extractAuditBlocks(project: EssayProject): AuditBlock[] {
  if (hasActiveManualDraft(project)) {
    return [
      {
        blockId: 'manual',
        blockLabel: 'Editor manual (Escritura libre)',
        content: project.manualDraft ?? '',
      },
    ];
  }
  const blocks: AuditBlock[] = [
    { blockId: 'intro', blockLabel: 'Inicio (Introducción)', content: project.intro.content },
    ...project.facets.map((f, idx) => ({
      blockId: f.id,
      blockLabel: `Párrafo ${idx + 1}: ${f.title}`,
      content: f.content,
    })),
    {
      blockId: 'conclusion',
      blockLabel: 'Cierre (Conclusión)',
      content: project.conclusion.content,
    },
  ];
  return blocks;
}

export function runVoiceAudit(project: EssayProject): VoiceAuditReport {
  const blocks = extractAuditBlocks(project);
  const fullProse = blocks.map((b) => b.content).join('\n');
  const totalWords = blocks.reduce((acc, b) => acc + countWords(b.content), 0);
  const quotedWords = Math.min(totalWords, estimateQuotedWords(fullProse));

  const quotedPercent =
    totalWords === 0 ? 0 : Math.round((quotedWords / totalWords) * 100);
  const ownProsePercent = Math.max(0, 100 - quotedPercent);

  const cliches = detectAiCliches(blocks);
  const burstiness = analyzeBurstiness(blocks);
  const matches = checkPlagiarismAndCitations(blocks, project.sources, project.cards);

  const alerts: string[] = [];
  if (totalWords >= 40 && quotedPercent > 20) {
    alerts.push(
      `Las citas textuales representan el ${quotedPercent}% de tu borrador (más del 20% recomendado). Resume algunas ideas con tus propias palabras.`
    );
  }
  const possibleCopies = matches.filter((m) => m.status === 'possible_copy');
  if (possibleCopies.length > 0) {
    alerts.push(
      `Detectamos ${possibleCopies.length} fragmento(s) idéntico(s) a tus lecturas sin comillas o sin cita APA.`
    );
  }
  if (cliches.length > 0) {
    alerts.push(
      `Hay ${cliches.length} muletilla(s) frecuentes en textos automáticos que puedes sustituir por una expresión más directa.`
    );
  }

  return {
    cliches,
    burstiness,
    matches,
    ownProsePercent,
    quotedPercent,
    totalWords,
    quotedWords,
    alerts,
  };
}

export { analyzeBurstiness, checkPlagiarismAndCitations, detectAiCliches };
export type {
  AuditBlock,
  ClicheCategory,
  ClicheMatch,
  ParagraphBurstiness,
  PlagiarismMatch,
  VoiceAuditReport,
} from './types.ts';
