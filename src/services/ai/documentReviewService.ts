import { getDocumentProfile } from '../../config/documentProfiles.ts';
import { getSuggestedSectionsForDocument } from '../../config/documentTypes.ts';
import {
  canUseProDocumentReview,
  type LicenseState,
} from '../../config/planConfig.ts';
import { countWords } from '../../core/apa.ts';
import { splitDocumentIntoSections } from '../../core/documentImporter.ts';
import type {
  AdvisorGuidelines,
  DocumentKind,
  DocumentReviewReport,
  DocumentSectionCorrection,
  DocumentSectionReview,
  DocumentSectionStatus,
} from '../../core/types.ts';
import {
  chatCompletion,
  type ChatCompletionOptions,
  isAiConfigured,
} from './aiClient.ts';

export const MAX_REVIEW_PROMPT_CHARS = 14_000;

export type DocumentReviewErrorCode = 'PRO_REQUIRED' | 'EMPTY_TEXT' | 'INVALID_JSON';

export class DocumentReviewError extends Error {
  readonly code: DocumentReviewErrorCode;

  constructor(code: DocumentReviewErrorCode, message: string) {
    super(message);
    this.name = 'DocumentReviewError';
    this.code = code;
  }
}

export interface DocumentReviewInput {
  docType: DocumentKind;
  sourceFileName: string;
  extractedText: string;
  advisorGuidelines?: AdvisorGuidelines;
}

export interface DocumentReviewOptions extends ChatCompletionOptions {
  license?: LicenseState | null;
  demoMode?: boolean;
  maxPromptChars?: number;
  forceLocal?: boolean;
}

export interface PreparedDocumentChunk {
  promptText: string;
  wasTruncated: boolean;
  sectionCount: number;
}

/**
 * Recorte / chunking inteligente por encabezados para documentos extensos:
 * conserva todos los encabezados detectados y distribuye el presupuesto de caracteres
 * proporcionalmente para no exceder la ventana de tokens del modelo.
 */
export function prepareDocumentTextForReview(
  extractedText: string,
  maxChars = MAX_REVIEW_PROMPT_CHARS
): PreparedDocumentChunk {
  const clean = extractedText.trim();
  const { detectedTitle, sections } = splitDocumentIntoSections(clean);

  if (clean.length <= maxChars) {
    return {
      promptText: clean,
      wasTruncated: false,
      sectionCount: Math.max(1, sections.length),
    };
  }

  if (sections.length <= 1) {
    const headBudget = Math.floor(maxChars * 0.72);
    const tailBudget = Math.max(400, maxChars - headBudget - 64);
    return {
      promptText: `${clean.slice(0, headBudget).trim()}\n\n[… fragmento central resumido por extensión …]\n\n${clean.slice(-tailBudget).trim()}`,
      wasTruncated: true,
      sectionCount: 1,
    };
  }

  const headerLines = detectedTitle ? `TÍTULO DETECTADO: ${detectedTitle}\n\n` : '';
  const perSectionBudget = Math.max(
    420,
    Math.floor((maxChars - headerLines.length - sections.length * 48) / sections.length)
  );

  const chunks = sections.map((sec) => {
    const body =
      sec.body.length <= perSectionBudget
        ? sec.body
        : `${sec.body.slice(0, Math.floor(perSectionBudget * 0.75)).trim()} […] ${sec.body
            .slice(-Math.floor(perSectionBudget * 0.2))
            .trim()}`;
    return `## ${sec.heading}\n${body}`;
  });

  const combined = `${headerLines}${chunks.join('\n\n')}`.slice(0, maxChars).trim();
  return {
    promptText: combined,
    wasTruncated: true,
    sectionCount: sections.length,
  };
}

function normalizeStatus(raw: unknown): DocumentSectionStatus {
  const clean = String(raw ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (clean === 'bien' || clean === 'ok' || clean === 'completo' || clean === 'solido') {
    return 'bien';
  }
  if (clean === 'faltante' || clean === 'ausente' || clean === 'missing' || clean === 'omitido') {
    return 'faltante';
  }
  return 'por_mejorar';
}

function extractJsonStringFromModelOutput(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Limpiar bloques ```json ... ``` o ``` ... ``` incluso si vienen con texto introductorio
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced ? fenced[1] : trimmed).trim();

  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  return candidate.slice(start, end + 1);
}

/**
 * Parsea y valida la respuesta JSON estructurada del modelo de IA (limpiando bloques ```json).
 * Retorna `null` si el texto no contiene un JSON válido o carece de `detectedSections`.
 */
export function parseDocumentReviewResponse(
  rawContent: string,
  docType: DocumentKind,
  sourceFileName: string,
  model?: string
): DocumentReviewReport | null {
  const jsonSlice = extractJsonStringFromModelOutput(rawContent);
  if (!jsonSlice) return null;

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(jsonSlice) as Record<string, unknown>;
  } catch {
    return null;
  }

  const rawSections = Array.isArray(parsed.detectedSections) ? parsed.detectedSections : null;
  if (!rawSections || rawSections.length === 0) return null;

  const nowTs = Date.now();
  const detectedSections: DocumentSectionReview[] = rawSections
    .slice(0, 14)
    .map((entry, sIdx) => {
      const obj = (entry ?? {}) as Record<string, unknown>;
      const sectionTitle =
        typeof obj.sectionTitle === 'string' && obj.sectionTitle.trim()
          ? obj.sectionTitle.trim()
          : `Apartado ${sIdx + 1}`;
      const status = normalizeStatus(obj.status);
      const diagnosis =
        typeof obj.diagnosis === 'string' && obj.diagnosis.trim()
          ? obj.diagnosis.trim()
          : status === 'faltante'
            ? 'Este apartado esperado no aparece desarrollado en el texto subido.'
            : 'Apartado identificado en el documento.';

      const rawCorrections = Array.isArray(obj.corrections) ? obj.corrections : [];
      const corrections: DocumentSectionCorrection[] = rawCorrections
        .slice(0, 6)
        .map((cEntry, cIdx) => {
          const cObj = (cEntry ?? {}) as Record<string, unknown>;
          const issue = typeof cObj.issue === 'string' ? cObj.issue.trim() : '';
          const suggestion = typeof cObj.suggestion === 'string' ? cObj.suggestion.trim() : '';
          const excerpt =
            typeof cObj.excerpt === 'string' && cObj.excerpt.trim()
              ? cObj.excerpt.trim().slice(0, 220)
              : undefined;
          return {
            id: `corr-${nowTs}-${sIdx}-${cIdx}`,
            issue: issue || 'Ajuste recomendado en este apartado.',
            suggestion:
              suggestion ||
              'Refuerza claridad expositiva, respaldo bibliográfico y formato APA 7.',
            excerpt,
            resolved: false,
          };
        })
        .filter((c) => c.issue.length > 0);

      return {
        id: `sec-rev-${nowTs}-${sIdx}`,
        sectionTitle,
        status,
        diagnosis,
        corrections,
      };
    });

  const overallSummary =
    typeof parsed.overallSummary === 'string' && parsed.overallSummary.trim()
      ? parsed.overallSummary.trim()
      : `Se revisaron ${detectedSections.length} apartado(s) frente al formato ${getDocumentProfile(docType).label}.`;

  return {
    docType,
    sourceFileName,
    overallSummary,
    detectedSections,
    usedFallback: false,
    model,
    analyzedAt: new Date().toISOString(),
  };
}

/**
 * Respaldo determinista local por apartados cuando no hay clave API configurada o el modelo
 * devolvió texto libre no estructurado.
 */
export function buildLocalDocumentReviewFallback(
  input: DocumentReviewInput,
  notice?: string
): DocumentReviewReport {
  const docProfile = getDocumentProfile(input.docType);
  const expectedSections = getSuggestedSectionsForDocument(input.docType, input.advisorGuidelines);
  const { sections: foundSections } = splitDocumentIntoSections(input.extractedText);
  const totalWords = countWords(input.extractedText);
  const hasApaCite = /\([A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÑáéíóúñ\s.&-]+,\s*\d{4}/.test(input.extractedText);
  const nowTs = Date.now();

  const detectedSections: DocumentSectionReview[] = expectedSections
    .filter((sec) => !/^portada/i.test(sec))
    .slice(0, 9)
    .map((expected, idx) => {
      const keywords = expected
        .toLowerCase()
        .split(/[^a-záéíóúñ]+/)
        .filter((w) => w.length >= 4);

      const match = foundSections.find((fs) => {
        const hl = fs.heading.toLowerCase();
        return keywords.some((kw) => hl.includes(kw));
      });

      if (!match) {
        return {
          id: `sec-loc-${nowTs}-${idx}`,
          sectionTitle: expected,
          status: 'faltante',
          diagnosis: `No se detectó un encabezado o bloque explícito para «${expected}» en el archivo cargado.`,
          corrections: [
            {
              id: `corr-loc-${nowTs}-${idx}-0`,
              issue: `Apartado «${expected}» ausente o sin encabezado claro.`,
              suggestion: `Añade una sección titulada «${expected}» conforme a la estructura de ${docProfile.label} en formato APA 7.`,
              resolved: false,
            },
          ],
        };
      }

      const secWords = countWords(match.body);
      const corrections: DocumentSectionCorrection[] = [];

      if (secWords < 45) {
        corrections.push({
          id: `corr-loc-${nowTs}-${idx}-len`,
          issue: `Extensión muy breve (${secWords} palabras).`,
          suggestion:
            'Amplía el desarrollo con argumentos propios, evidencia concreta y transiciones claras.',
          excerpt: match.body.slice(0, 140),
          resolved: false,
        });
      }

      if (!hasApaCite && !/conclusi|resumen|abstract/i.test(expected)) {
        corrections.push({
          id: `corr-loc-${nowTs}-${idx}-apa`,
          issue: 'No se detectaron citas parentéticas APA 7 (Autor, año) en el documento.',
          suggestion:
            'Respalda los planteamientos clave integrando citas verificables en formato APA 7.',
          resolved: false,
        });
      }

      const status: DocumentSectionStatus = corrections.length === 0 ? 'bien' : 'por_mejorar';
      return {
        id: `sec-loc-${nowTs}-${idx}`,
        sectionTitle: match.heading,
        status,
        diagnosis:
          status === 'bien'
            ? `Apartado presente con ${secWords} palabras y estructura consistente.`
            : `Apartado detectado (${secWords} palabras), con ${corrections.length} mejora(s) sugerida(s).`,
        corrections,
      };
    });

  const missingCount = detectedSections.filter((s) => s.status === 'faltante').length;
  const improveCount = detectedSections.filter((s) => s.status === 'por_mejorar').length;

  let overallSummary = `Documento de ${totalWords} palabras analizado para formato ${docProfile.label}: ${detectedSections.length - missingCount - improveCount} apartado(s) sólido(s), ${improveCount} por mejorar y ${missingCount} faltante(s).`;
  if (input.advisorGuidelines?.wordCountTarget && totalWords < input.advisorGuidelines.wordCountTarget * 0.85) {
    overallSummary += ` Extensión actual por debajo de la meta de rúbrica (${input.advisorGuidelines.wordCountTarget} palabras).`;
  }

  return {
    docType: input.docType,
    sourceFileName: input.sourceFileName,
    overallSummary,
    detectedSections,
    usedFallback: true,
    notice:
      notice ??
      'Sin clave API de IA configurada: se generó la revisión estructural local por apartados.',
    analyzedAt: new Date().toISOString(),
  };
}

/**
 * Analiza un documento académico subido por el usuario apartado por apartado usando `aiClient.ts`
 * (mismo modelo/endpoint configurado para el análisis de rúbricas). Exclusivo Pro / Premium o `DEMO_MODE`.
 */
export async function analyzeDocumentBySections(
  input: DocumentReviewInput,
  options: DocumentReviewOptions = {}
): Promise<DocumentReviewReport> {
  if (options.license !== undefined) {
    const allowed = canUseProDocumentReview(options.license, { demoMode: options.demoMode });
    if (!allowed) {
      throw new DocumentReviewError(
        'PRO_REQUIRED',
        'El análisis automático de correcciones por apartado con IA está reservado al plan Pro / Premium.'
      );
    }
  }

  const cleanText = input.extractedText.trim();
  if (!cleanText) {
    throw new DocumentReviewError(
      'EMPTY_TEXT',
      'No hay texto suficiente en el documento para ejecutar la revisión por apartados.'
    );
  }

  if (options.forceLocal || (!isAiConfigured(options.config) && !options.fetchFn)) {
    return buildLocalDocumentReviewFallback(input);
  }

  const docProfile = getDocumentProfile(input.docType);
  const expectedSections = getSuggestedSectionsForDocument(input.docType, input.advisorGuidelines);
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
    : 'Sin rúbrica adicional cargada';

  const systemPrompt = [
    'Eres un dictaminador académico experto en normas APA 7 y redacción universitaria en español.',
    'Evalúa el documento subido apartado por apartado contra las secciones esperadas del tipo de trabajo y la rúbrica (si existe).',
    'Devuelve EXCLUSIVAMENTE un objeto JSON válido con la siguiente estructura exacta (sin texto adicional fuera del JSON):',
    '{"overallSummary":"string breve","detectedSections":[{"sectionTitle":"string","status":"bien|por_mejorar|faltante","diagnosis":"string claro","corrections":[{"issue":"string puntual","suggestion":"string concreta y accionable","excerpt":"fragmento breve opcional"}]}]}',
    'Reglas: usa estrictamente status "bien", "por_mejorar" o "faltante"; incluye apartados faltantes importantes; sé concreto en estructura, redacción, coherencia y APA 7; máximo 10 apartados y máximo 4 correcciones por apartado.',
  ].join('\n');

  const userPrompt = [
    `TIPO DE DOCUMENTO: ${docProfile.label} (${input.docType})`,
    `ARCHIVO: ${input.sourceFileName}`,
    `SECCIONES ESPERADAS: ${expectedSections.join(', ')}`,
    `RÚBRICA / INDICACIONES DEL DOCENTE: ${guidelinesBlock}`,
    prepared.wasTruncated
      ? 'NOTA: Documento extenso recortado proporcionalmente por encabezados para revisión completa.'
      : '',
    '',
    'TEXTO DEL DOCUMENTO:',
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
      temperature: options.temperature ?? 0.25,
      maxTokens: options.maxTokens ?? 1800,
    }
  );

  const parsed = parseDocumentReviewResponse(
    res.content,
    input.docType,
    input.sourceFileName,
    res.model
  );

  if (!parsed) {
    return buildLocalDocumentReviewFallback(
      input,
      'El modelo devolvió texto libre en lugar de JSON estructurado; se aplicó el respaldo estructural local.'
    );
  }

  if (prepared.wasTruncated) {
    parsed.notice =
      'Documento extenso: se aplicó muestreo inteligente por encabezados para cubrir todos los apartados dentro del límite de tokens.';
  }

  return parsed;
}
