import { getDocumentProfile } from '../../config/documentProfiles.ts';
import { getDocumentTypeSpec } from '../../config/documentTypes.ts';
import { hasActiveManualDraft } from '../../core/editorTools.ts';
import { canUseProDefenseSimulator, type LicenseState } from '../../config/planConfig.ts';
import type {
  AdvisorFeedbackItem,
  AdvisorGuidelines,
  DefenseQuestionCategory,
  DefenseQuestionItem,
  DefenseSimulationReport,
  DocumentKind,
  EssayProject,
} from '../../core/types.ts';
import {
  chatCompletion,
  type ChatCompletionOptions,
  isAiConfigured,
} from './aiClient.ts';
import {
  MAX_REVIEW_PROMPT_CHARS,
  prepareDocumentTextForReview,
} from './documentReviewService.ts';

export const DEFENSE_CATEGORIES: DefenseQuestionCategory[] = [
  'Hueco argumentativo',
  'Metodología / Evidencia',
  'Defensa oral',
  'Rúbrica',
];

export type DefenseSimulatorErrorCode = 'PRO_REQUIRED' | 'EMPTY_TEXT' | 'INVALID_JSON';

export class DefenseSimulatorError extends Error {
  readonly code: DefenseSimulatorErrorCode;

  constructor(code: DefenseSimulatorErrorCode, message: string) {
    super(message);
    this.name = 'DefenseSimulatorError';
    this.code = code;
  }
}

export interface DefenseSimulationInput {
  docType: DocumentKind;
  title?: string;
  documentText: string;
  advisorGuidelines?: AdvisorGuidelines;
  sectionsIndex?: Array<{ blockId: string; title: string }>;
}

export interface DefenseSimulationOptions extends ChatCompletionOptions {
  license?: LicenseState | null;
  demoMode?: boolean;
  maxPromptChars?: number;
  forceLocal?: boolean;
}

function normalizeCategory(raw: unknown): DefenseQuestionCategory {
  const clean = String(raw ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (clean.includes('metod') || clean.includes('evidenc') || clean.includes('fuente') || clean.includes('datos')) {
    return 'Metodología / Evidencia';
  }
  if (clean.includes('oral') || clean.includes('defensa') || clean.includes('sinodal') || clean.includes('expos')) {
    return 'Defensa oral';
  }
  if (clean.includes('rubrica') || clean.includes('criterio') || clean.includes('formato') || clean.includes('indicacion')) {
    return 'Rúbrica';
  }
  return 'Hueco argumentativo';
}

function extractJsonSlice(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced ? fenced[1] : trimmed).trim();

  const objStart = candidate.indexOf('{');
  const objEnd = candidate.lastIndexOf('}');
  if (objStart !== -1 && objEnd > objStart) {
    return candidate.slice(objStart, objEnd + 1);
  }

  const arrStart = candidate.indexOf('[');
  const arrEnd = candidate.lastIndexOf(']');
  if (arrStart !== -1 && arrEnd > arrStart) {
    return candidate.slice(arrStart, arrEnd + 1);
  }
  return null;
}

function matchBlockIdForSection(
  sectionRef: string,
  sectionsIndex?: Array<{ blockId: string; title: string }>
): string | undefined {
  if (!sectionsIndex?.length || !sectionRef.trim()) return undefined;
  const normRef = sectionRef
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (/introducc|inicio|apertura|planteamiento/.test(normRef)) {
    return sectionsIndex.find((s) => s.blockId === 'intro')?.blockId;
  }
  if (/conclusi|cierre|sintesis/.test(normRef)) {
    return sectionsIndex.find((s) => s.blockId === 'conclusion')?.blockId;
  }

  const exact = sectionsIndex.find((s) => {
    const normTitle = s.title
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    return normTitle.includes(normRef) || normRef.includes(normTitle);
  });
  if (exact) return exact.blockId;

  const words = normRef.split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
  if (words.length === 0) return undefined;
  return sectionsIndex.find((s) => {
    const normTitle = s.title
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    return words.some((w) => normTitle.includes(w));
  })?.blockId;
}

/**
 * Construye el texto unificado y el índice de apartados desde un `EssayProject`.
 */
export function buildDefenseInputFromProject(project: EssayProject): DefenseSimulationInput {
  const docType: DocumentKind = project.meta.documentType ?? 'ensayo';
  const spec = getDocumentTypeSpec(docType);

  const sectionsIndex: Array<{ blockId: string; title: string }> = [
    { blockId: 'intro', title: spec.introLabel },
    ...project.facets.map((f, idx) => ({
      blockId: f.id,
      title: f.title.trim() || `Apartado ${idx + 1}`,
    })),
    { blockId: 'conclusion', title: spec.conclusionLabel },
  ];

  const bodyParts = hasActiveManualDraft(project)
    ? [(project.manualDraft ?? '').trim()]
    : [
        project.intro.content.trim()
          ? `## ${spec.introLabel}\n${project.intro.content.trim()}`
          : '',
        ...project.facets.map((f, idx) =>
          f.content.trim()
            ? `## ${f.title.trim() || `Apartado ${idx + 1}`}\n${f.content.trim()}`
            : ''
        ),
        project.conclusion.content.trim()
          ? `## ${spec.conclusionLabel}\n${project.conclusion.content.trim()}`
          : '',
      ];

  const parts = [
    project.meta.title.trim() ? `# ${project.meta.title.trim()}` : '',
    project.etapa3.refinedProblem.trim()
      ? `Pregunta / problema central: ${project.etapa3.refinedProblem.trim()}`
      : '',
    project.etapa3.personalPosture.trim()
      ? `Tesis o postura declarada: ${project.etapa3.personalPosture.trim()}`
      : '',
    ...bodyParts,
  ]
    .filter(Boolean)
    .join('\n\n')
    .trim();

  return {
    docType,
    title: project.meta.title.trim() || undefined,
    documentText: parts || project.importedDocument?.extractedText?.trim() || '',
    advisorGuidelines: project.advisorGuidelines,
    sectionsIndex,
  };
}

/**
 * Parsea de manera segura el JSON devuelto por el modelo de IA para el simulador de sinodales.
 * Acepta bloques ```json ... ``` o JSON plano; retorna `null` si no contiene preguntas válidas.
 */
export function parseDefenseSimulationResponse(
  rawContent: string,
  docType: DocumentKind,
  options?: {
    model?: string;
    sectionsIndex?: Array<{ blockId: string; title: string }>;
  }
): DefenseSimulationReport | null {
  const slice = extractJsonSlice(rawContent);
  if (!slice) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(slice);
  } catch {
    return null;
  }

  const rawList = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as Record<string, unknown>).questions)
      ? ((parsed as Record<string, unknown>).questions as unknown[])
      : null;

  if (!rawList || rawList.length === 0) return null;

  const nowTs = Date.now();
  const questions: DefenseQuestionItem[] = rawList
    .slice(0, 8)
    .map((entry, idx) => {
      const obj = (entry ?? {}) as Record<string, unknown>;
      const question = typeof obj.question === 'string' ? obj.question.trim() : '';
      const defenseHint =
        typeof obj.defenseHint === 'string'
          ? obj.defenseHint.trim()
          : typeof obj.hint === 'string'
            ? obj.hint.trim()
            : '';
      const sectionRef =
        typeof obj.sectionRef === 'string' && obj.sectionRef.trim()
          ? obj.sectionRef.trim()
          : typeof obj.section === 'string' && obj.section.trim()
            ? obj.section.trim()
            : 'Documento general';

      return {
        id: `def-q-${nowTs}-${idx}`,
        category: normalizeCategory(obj.category),
        sectionRef,
        blockId: matchBlockIdForSection(sectionRef, options?.sectionsIndex),
        question,
        defenseHint:
          defenseHint ||
          'Anticipa esta objeción precisando tu evidencia empírica y delimitando el alcance de tu postura.',
      };
    })
    .filter((item) => item.question.length >= 12);

  if (questions.length === 0) return null;

  return {
    docType,
    questions,
    usedFallback: false,
    model: options?.model,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Respaldo determinista local (6 preguntas exigentes en las 4 categorías) cuando no hay
 * clave API configurada o el modelo responde fuera de formato JSON.
 */
export function buildLocalDefenseSimulationFallback(
  input: DefenseSimulationInput,
  notice?: string
): DefenseSimulationReport {
  const profile = getDocumentProfile(input.docType);
  const spec = getDocumentTypeSpec(input.docType);
  const sections = input.sectionsIndex ?? [];
  const firstBody = sections.find((s) => s.blockId !== 'intro' && s.blockId !== 'conclusion');
  const secondBody = sections.filter((s) => s.blockId !== 'intro' && s.blockId !== 'conclusion')[1];
  const nowTs = Date.now();

  const questions: DefenseQuestionItem[] = [
    {
      id: `def-loc-${nowTs}-0`,
      category: 'Hueco argumentativo',
      sectionRef: spec.introLabel,
      blockId: sections.find((s) => s.blockId === 'intro')?.blockId,
      question: `¿Cuál es exactamente el alcance y el límite de tu planteamiento central en este ${profile.label.toLowerCase()}, y qué contraargumento sólido podría debilitarlo?`,
      defenseHint:
        'Formula una tesis acotada con condiciones explícitas y reconoce de antemano al menos una objeción razonable antes de responderla.',
    },
    {
      id: `def-loc-${nowTs}-1`,
      category: 'Metodología / Evidencia',
      sectionRef: firstBody?.title ?? 'Desarrollo principal',
      blockId: firstBody?.blockId,
      question:
        '¿Por qué las fuentes y evidencias seleccionadas en este apartado son suficientes y representativas frente a estudios recientes con resultados divergentes?',
      defenseHint:
        'Justifica el criterio de selección de tus fuentes (actualidad, prestigio de la revista o pertinencia empírica) y vincula cada afirmación fuerte con su cita APA 7.',
    },
    {
      id: `def-loc-${nowTs}-2`,
      category: 'Hueco argumentativo',
      sectionRef: secondBody?.title ?? firstBody?.title ?? 'Desarrollo argumental',
      blockId: secondBody?.blockId ?? firstBody?.blockId,
      question:
        '¿Qué evidencia concreta sostiene el paso de tus premisas particulares hacia la afirmación general que defiendes en esta sección?',
      defenseHint:
        'Evita saltos lógicos: agrega un ejemplo verificable, dato cuantitativo o contraste explícito entre dos autores.',
    },
    {
      id: `def-loc-${nowTs}-3`,
      category: 'Defensa oral',
      sectionRef: spec.conclusionLabel,
      blockId: sections.find((s) => s.blockId === 'conclusion')?.blockId,
      question: `Si tuvieras dos minutos ante un sínodo para defender el aporte original de este ${profile.label.toLowerCase()}, ¿qué hallazgo o criterio propio destacarías por encima del resumen de fuentes?`,
      defenseHint:
        'Prepara una síntesis de tres frases: problema, hallazgo o postura diferencial y proyección práctica o línea futura.',
    },
    {
      id: `def-loc-${nowTs}-4`,
      category: 'Metodología / Evidencia',
      sectionRef: spec.conclusionLabel,
      blockId: sections.find((s) => s.blockId === 'conclusion')?.blockId,
      question:
        '¿Qué sesgos, limitaciones muestrales o vacíos de información quedan abiertos en tu cierre y cómo deberían abordarse en una siguiente etapa?',
      defenseHint:
        'Reconocer limitaciones con rigor fortalece la credibilidad académica y demuestra dominio crítico del tema.',
    },
    {
      id: `def-loc-${nowTs}-5`,
      category: 'Rúbrica',
      sectionRef:
        input.advisorGuidelines?.requiredSections?.[0] ?? 'Estructura y formato APA 7',
      blockId: sections[0]?.blockId,
      question: input.advisorGuidelines
        ? `¿De qué manera tu versión actual cumple punto por punto las restricciones de la rúbrica docente (${input.advisorGuidelines.citationRules}; tono: ${input.advisorGuidelines.tone})?`
        : `¿Cumple tu documento íntegramente con la estructura esperada de ${profile.label} y la correspondencia exacta entre citas en texto y referencias APA 7?`,
      defenseHint:
        'Contrasta cada criterio obligatorio de la rúbrica y verifica que no queden citas huérfanas ni apartados desbalanceados.',
    },
  ];

  return {
    docType: input.docType,
    questions,
    usedFallback: true,
    notice:
      notice ??
      'Sin clave API de IA configurada: se generaron 6 preguntas críticas de defensa con el motor local.',
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Simula preguntas exigentes del docente o comité sinodal usando `aiClient.ts`,
 * con respaldo local automático en la edición abierta `essais-suite`.
 */
export async function simulateDefenseQuestions(
  input: DefenseSimulationInput,
  options: DefenseSimulationOptions = {}
): Promise<DefenseSimulationReport> {
  if (options.license !== undefined && !canUseProDefenseSimulator(options.license, { demoMode: options.demoMode })) {
    throw new DefenseSimulatorError(
      'PRO_REQUIRED',
      'El simulador de preguntas del docente / sinodales no está disponible.'
    );
  }

  const cleanText = input.documentText.trim();
  if (!cleanText) {
    throw new DefenseSimulatorError(
      'EMPTY_TEXT',
      'Redacta o importa contenido en tu documento antes de simular preguntas de sinodales.'
    );
  }

  if (options.forceLocal || (!isAiConfigured(options.config) && !options.fetchFn)) {
    return buildLocalDefenseSimulationFallback(input);
  }

  const docProfile = getDocumentProfile(input.docType);
  const prepared = prepareDocumentTextForReview(
    cleanText,
    options.maxPromptChars ?? MAX_REVIEW_PROMPT_CHARS
  );

  const guidelinesBlock = input.advisorGuidelines
    ? JSON.stringify({
        wordCountTarget: input.advisorGuidelines.wordCountTarget,
        requiredSections: input.advisorGuidelines.requiredSections,
        tone: input.advisorGuidelines.tone,
        citationRules: input.advisorGuidelines.citationRules,
        keyConstraints: input.advisorGuidelines.keyConstraints,
      })
    : 'Sin rúbrica adicional registrada';

  const systemPrompt = [
    'Eres un presidente de sínodo y docente universitario exigente evaluando un trabajo académico en español.',
    'Formula entre 5 y 8 preguntas críticas y específicas basadas exclusivamente en el documento enviado (nunca genéricas).',
    'Devuelve EXCLUSIVAMENTE un objeto JSON válido (sin texto adicional fuera del JSON) con esta estructura exacta:',
    '{"questions":[{"category":"Hueco argumentativo|Metodología / Evidencia|Defensa oral|Rúbrica","sectionRef":"nombre exacto del apartado","question":"pregunta exigente y puntual","defenseHint":"pista breve y accionable para defender o reforzar este punto"}]}',
    'Reglas estrictas: entre 5 y 8 preguntas; cubre al menos 3 de las 4 categorías exactas ("Hueco argumentativo", "Metodología / Evidencia", "Defensa oral", "Rúbrica"); referencia el apartado correspondiente del documento; pistas claras de 1 a 2 frases.',
  ].join('\n');

  const userPrompt = [
    `TIPO DE DOCUMENTO: ${docProfile.label} (${input.docType})`,
    input.title ? `TÍTULO: ${input.title}` : '',
    `RÚBRICA / INDICACIONES DEL DOCENTE: ${guidelinesBlock}`,
    prepared.wasTruncated
      ? 'NOTA: Documento extenso muestreado proporcionalmente por encabezados.'
      : '',
    '',
    'CONTENIDO DEL DOCUMENTO:',
    prepared.promptText,
  ]
    .filter(Boolean)
    .join('\n');

  const res = await chatCompletion(
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    {
      ...options,
      temperature: options.temperature ?? 0.35,
      maxTokens: options.maxTokens ?? 1800,
    }
  );

  const parsed = parseDefenseSimulationResponse(res.content, input.docType, {
    model: res.model,
    sectionsIndex: input.sectionsIndex,
  });

  if (!parsed) {
    return buildLocalDefenseSimulationFallback(
      input,
      'El modelo respondió fuera del esquema JSON esperado; se aplicaron preguntas de defensa locales.'
    );
  }

  // Ensure strictly 5 to 8 questions if the model returned fewer than 5
  if (parsed.questions.length < 5) {
    const localTopUp = buildLocalDefenseSimulationFallback(input).questions;
    const needed = 5 - parsed.questions.length;
    parsed.questions = [...parsed.questions, ...localTopUp.slice(0, needed)];
  }

  if (prepared.wasTruncated) {
    parsed.notice =
      'Documento extenso: se aplicó chunking proporcional por encabezados para formular las preguntas.';
  }

  return parsed;
}

/**
 * Convierte una pregunta del simulador de sinodales en una tarea del checklist
 * de la Etapa VII (`advisorFeedback`), evitando duplicados.
 */
export function addDefenseQuestionToChecklist(
  existing: AdvisorFeedbackItem[],
  item: DefenseQuestionItem
): AdvisorFeedbackItem[] {
  const feedbackId = `defense-${item.id}`;
  const exists = existing.some(
    (entry) =>
      entry.id === feedbackId ||
      (entry.source === 'defense_simulator' && entry.observation.includes(item.question))
  );
  if (exists) return existing;

  return [
    {
      id: feedbackId,
      paragraphRef: `${item.sectionRef} · ${item.category}`,
      blockId: item.blockId,
      observation: item.question,
      suggestion: item.defenseHint,
      resolved: false,
      source: 'defense_simulator',
      category: item.category,
      createdAt: new Date().toISOString(),
    },
    ...existing,
  ];
}
