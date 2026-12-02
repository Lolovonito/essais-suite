export type EssayLogic = 'deductivo' | 'inductivo';
export type EssayModality = 'argumentativo' | 'expositivo' | 'critico';

export type FacetKind =
  | 'juicio_propio'
  | 'ejemplo_ilustrativo'
  | 'confrontacion_autores'
  | 'digresion_reflexiva';

export type SourceStance = 'respaldo' | 'contraste' | 'contexto';
export type SourceOrigin = 'indirecta' | 'directa';

export type StageId = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type MaturityLevel = 'pendiente' | 'en_curso' | 'solido';

export type AuroraTheme = 'cielo' | 'menta' | 'lavanda' | 'nocturno';
export type HubSection = 'inicio' | 'curiosidad' | 'guia' | 'ajustes';

export interface UserProfile {
  name: string;
  institution: string;
  course: string;
  instructor: string;
}

export interface AppSettings {
  theme: AuroraTheme;
  fontScale: 'normal' | 'grande';
}

export interface AuthorName {
  given: string;
  family: string;
}

export interface AcademicSource {
  id: string;
  title: string;
  authors: AuthorName[];
  year: number | null;
  venue: string;
  volume?: string;
  issue?: string;
  pages?: string;
  doi?: string;
  openAccessUrl?: string;
  pdfUrl?: string;
  abstract?: string;
  language?: string;
  sourceType: 'article' | 'book' | 'encyclopedia';
  origin?: SourceOrigin;
}

export interface StudioCard {
  id: string;
  kind: 'cita_textual' | 'parafrasis' | 'semilla_propia';
  title: string;
  content: string;
  sourceId?: string;
  originalExcerpt?: string;
  locator?: string;
  stance: SourceStance;
  seedType?: 'ejemplo' | 'vivencia' | 'intuicion';
  group: FacetKind;
}

export interface FacetBlock {
  id: string;
  title: string;
  kind: FacetKind;
  planNote: string;
  content: string;
  linkedCardIds: string[];
  citedSourceIds: string[];
  reconnectsToTheme: boolean;
}

export interface EssayFigure {
  id: string;
  number: number;
  title: string;
  note: string;
  mermaidCode: string;
  svgMarkup?: string;
  pngDataUrl?: string;
  width?: number;
  height?: number;
  createdAt: string;
}

export interface EssayTable {
  id: string;
  number: number;
  title: string;
  note: string;
  headers: string[];
  rows: string[][];
  createdAt: string;
}

export interface EssayProject {
  id: string;
  updatedAt: string;
  meta: {
    title: string;
    subtitle: string;
    author: string;
    institution: string;
    course: string;
    instructor: string;
    date: string;
    logic: EssayLogic;
    modality?: EssayModality;
    useApaBibliography: boolean;
  };
  etapa1: {
    generalTopic: string;
    initialProblem: string;
    whyItMatters: string;
  };
  etapa3: {
    reflectionAfterResearch: string;
    refinedProblem: string;
    personalPosture: string;
  };
  intro: {
    planHook: string;
    content: string;
    citedSourceIds: string[];
  };
  facets: FacetBlock[];
  conclusion: {
    planSynthesis: string;
    readerQuestion: string;
    content: string;
    citedSourceIds: string[];
  };
  sources: AcademicSource[];
  cards: StudioCard[];
  figures?: EssayFigure[];
  tables?: EssayTable[];
  reviewChecks: {
    readAloud: boolean;
    spellingChecked: boolean;
    clearVoice: boolean;
  };
}

export interface DiagnosticItem {
  id: string;
  severity: 'logro' | 'sugerencia' | 'atencion';
  stage: StageId;
  blockId?: string;
  title: string;
  message: string;
}

export interface DiagnosticReport {
  ownVoicePercent: number;
  readinessPercent: number;
  totalWords: number;
  quotedWords: number;
  usedSourceIds: string[];
  unusedSourceIds: string[];
  stageMaturity: Record<StageId, MaturityLevel>;
  items: DiagnosticItem[];
}
