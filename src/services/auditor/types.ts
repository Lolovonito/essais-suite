export interface AuditBlock {
  blockId: string;
  blockLabel: string;
  content: string;
}

export type ClicheCategory = 'apertura' | 'enfasis' | 'cierre' | 'metafora';

export interface ClicheMatch {
  id: string;
  phrase: string;
  matchedText: string;
  index: number;
  blockId: string;
  blockLabel: string;
  suggestion: string;
  replacement: string;
  category: ClicheCategory;
}

export interface ParagraphBurstiness {
  blockId: string;
  blockLabel: string;
  sentenceCount: number;
  wordCount: number;
  meanSentenceLength: number;
  stdDevSentenceLength: number;
  repeatedStarts: string[];
  isMonotonous: boolean;
  advice: string | null;
}

export interface PlagiarismMatch {
  id: string;
  blockId: string;
  blockLabel: string;
  matchedText: string;
  sourceId?: string;
  sourceLabel: string;
  cardId?: string;
  ngramSize: number;
  hasQuotes: boolean;
  hasApaCitation: boolean;
  status: 'valid_quote' | 'possible_copy';
}

export interface VoiceAuditReport {
  cliches: ClicheMatch[];
  burstiness: ParagraphBurstiness[];
  matches: PlagiarismMatch[];
  ownProsePercent: number;
  quotedPercent: number;
  totalWords: number;
  quotedWords: number;
  alerts: string[];
}
