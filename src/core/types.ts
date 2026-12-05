export type EssayLogic = 'deductivo' | 'inductivo';
export type EssayModality = 'argumentativo' | 'expositivo' | 'critico';
export type PrimaryDocumentKind =
  | 'ensayo'
  | 'tesis'
  | 'tesina'
  | 'reporte_apa7'
  | 'documento_formato';

export type LegacyDocumentKind = 'investigacion' | 'trabajo_academico';

export type DocumentKind = PrimaryDocumentKind | LegacyDocumentKind;

export type RubricFileType = 'pdf' | 'docx' | 'txt' | 'md';

export interface RubricSourceFile {
  sourceFileName: string;
  fileType: RubricFileType;
  extractedText: string;
  uploadedAt: string;
}

export type FacetKind =
  | 'juicio_propio'
  | 'ejemplo_ilustrativo'
  | 'confrontacion_autores'
  | 'digresion_reflexiva';

export type SourceStance = 'respaldo' | 'contraste' | 'contexto';
export type SourceOrigin = 'indirecta' | 'directa';

export type StageId = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type WorkflowMode = 'guided' | 'fast';
export type ComposeWritingMode = 'guided' | 'free';
export type MaturityLevel = 'pendiente' | 'en_curso' | 'solido';

export interface EssayVersionSnapshot {
  intro: string;
  facets: Array<{ id: string; title: string; content: string }>;
  conclusion: string;
  manualDraft?: string;
}

export interface EssayVersionEntry {
  id: string;
  savedAt: string;
  label: string;
  wordCount: number;
  snapshot: EssayVersionSnapshot;
}

export type AuroraTheme = 'cielo' | 'menta' | 'lavanda' | 'nocturno';
export type HubSection =
  | 'inicio'
  | 'subir'
  | 'explorar'
  | 'ejemplos'
  | 'curiosidad'
  | 'guia'
  | 'ajustes'
  | 'nosotros'
  | 'terminos'
  | 'privacidad'
  | 'soporte'
  | 'contacto';

export type DocumentVisibility = 'private' | 'public';

export interface AdvisorGuidelines {
  rawInstructions: string;
  wordCountTarget: number | null;
  requiredSections: string[];
  tone: string;
  citationRules: string;
  keyConstraints: string[];
  updatedAt: string;
}

export interface AdvisorFeedbackItem {
  id: string;
  paragraphRef: string;
  blockId?: string;
  observation: string;
  suggestion: string;
  resolved: boolean;
  source?: 'ai_audit' | 'defense_simulator' | 'review_link';
  reviewCommentId?: string;
  authorName?: string;
  category?: string;
  createdAt?: string;
}

export interface AuthorshipMetrics {
  stageSeconds: Record<StageId, number>;
  consultedSourceIds: string[];
  sourceConsultationsCount: number;
  cardsCreatedCount: number;
  revisionSessionsCount: number;
  lastStageId?: StageId;
  lastTrackedAt?: string;
  startedAt: string;
}

export type DefenseQuestionCategory =
  | 'Hueco argumentativo'
  | 'Metodología / Evidencia'
  | 'Defensa oral'
  | 'Rúbrica';

export interface DefenseQuestionItem {
  id: string;
  category: DefenseQuestionCategory;
  sectionRef: string;
  blockId?: string;
  question: string;
  defenseHint: string;
}

export interface DefenseSimulationReport {
  docType: DocumentKind;
  questions: DefenseQuestionItem[];
  usedFallback: boolean;
  notice?: string;
  model?: string;
  generatedAt: string;
}

export interface ProjectReviewLinkMeta {
  token: string;
  createdAt: string;
  expiresAt: string;
  isActive: boolean;
  storageMode: 'firestore' | 'local';
}

export type DocumentSectionStatus = 'bien' | 'por_mejorar' | 'faltante';

export interface DocumentSectionCorrection {
  id: string;
  issue: string;
  suggestion: string;
  excerpt?: string;
  resolved: boolean;
}

export interface DocumentSectionReview {
  id: string;
  sectionTitle: string;
  status: DocumentSectionStatus;
  diagnosis: string;
  corrections: DocumentSectionCorrection[];
}

export interface DocumentReviewReport {
  docType: DocumentKind;
  sourceFileName: string;
  overallSummary: string;
  detectedSections: DocumentSectionReview[];
  usedFallback: boolean;
  notice?: string;
  model?: string;
  analyzedAt: string;
}

export interface InstitutionalCoverProfile {
  institution: string;
  facultyOrCareer: string;
  studentName: string;
  studentId: string;
  group: string;
  advisorName: string;
  subject: string;
  logoDataUrl?: string;
  logoWidth?: number;
  logoHeight?: number;
}

export interface UserProfile {
  name: string;
  institution: string;
  course: string;
  instructor: string;
  institutionalCover?: InstitutionalCoverProfile;
}

export interface AppSettings {
  theme: AuroraTheme;
  lastLightTheme?: Exclude<AuroraTheme, 'nocturno'>;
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

export type FigureWidthPercent = 35 | 50 | 75 | 100;
export type FigureLayoutMode = 'left' | 'center' | 'right' | 'float-left' | 'float-right';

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
  layout?: FigureLayoutMode;
  widthPercent?: FigureWidthPercent;
  anchorBlockId?: string;
  framed?: boolean;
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
    documentType?: DocumentKind;
    useApaBibliography: boolean;
    useInstitutionalCover?: boolean;
  };
  workflowMode?: WorkflowMode;
  composeMode?: ComposeWritingMode;
  manualDraft?: string;
  versionHistory?: EssayVersionEntry[];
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
  importedDocument?: RubricSourceFile;
  rubricFile?: RubricSourceFile;
  advisorGuidelines?: AdvisorGuidelines;
  advisorFeedback?: AdvisorFeedbackItem[];
  documentReview?: DocumentReviewReport;
  excludedBibliographySourceIds?: string[];
  authorshipMetrics?: AuthorshipMetrics;
  defenseSimulation?: DefenseSimulationReport;
  reviewLink?: ProjectReviewLinkMeta;
  visibility?: DocumentVisibility;
  authorDisplayName?: string;
  tags?: string[];
  publishedAt?: string;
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
