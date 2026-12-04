import { getDocumentProfile } from '../config/documentProfiles.ts';
import { getDocumentTypeSpec } from '../config/documentTypes.ts';
import { createBlankProject } from './sampleProject.ts';
import type {
  AdvisorGuidelines,
  DocumentKind,
  DocumentReviewReport,
  EssayProject,
  FacetBlock,
  FacetKind,
  RubricSourceFile,
  UserProfile,
} from './types.ts';

export interface ParsedDocumentSection {
  heading: string;
  body: string;
}

const KNOWN_ACADEMIC_HEADING_RX =
  /^(?:cap[ií]tulo\s+[ivx\d]+[.:—\-\s]*|secci[oó]n\s+\d+[.:—\-\s]*|\d+(?:\.\d+)*[.)]?\s+)?(resumen|abstract|introducci[oó]n|planteamiento(?:\s+del\s+problema)?|justificaci[oó]n|objetivos?(?:\s+generales?|\s+espec[ií]ficos?)?|antecedentes|estado\s+del\s+arte|marco\s+te[oó]rico|marco\s+conceptual|marco\s+metodol[oó]gico|metodolog[ií]a|m[eé]todo|desarrollo(?:\s+y\s+actividades)?|actividades(?:\s+realizadas)?|procedimiento|an[aá]lisis|evidencias?|resultados?|discusi[oó]n|contraargumento|conclusi[oó]n|conclusiones(?:\s+y\s+recomendaciones)?|recomendaciones|referencias(?:\s+bibliogr[aá]ficas)?|bibliograf[ií]a|anexos?)(?:\b.*)?$/i;

function isLikelyHeadingLine(line: string): boolean {
  const clean = line.trim();
  if (!clean || clean.length < 3 || clean.length > 96) return false;
  if (/^#{1,4}\s+\S/.test(clean)) return true;
  if (/[.?!]$/.test(clean) && !/^(?:\d+\.|cap[ií]tulo)/i.test(clean)) return false;
  if (KNOWN_ACADEMIC_HEADING_RX.test(clean)) return true;
  if (/^(?:[IVXLC]+|\d+(?:\.\d+)*)[.)]\s+[A-ZÁÉÍÓÚÑ]/.test(clean) && clean.split(/\s+/).length <= 12) {
    return true;
  }
  return false;
}

function cleanHeadingLabel(raw: string): string {
  return raw
    .trim()
    .replace(/^#{1,4}\s+/, '')
    .replace(/\s*:\s*$/, '')
    .trim();
}

export function splitDocumentIntoSections(extractedText: string): {
  detectedTitle: string;
  sections: ParsedDocumentSection[];
} {
  const lines = extractedText
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.trim());

  let detectedTitle = '';
  const sections: ParsedDocumentSection[] = [];
  let currentHeading = '';
  let buffer: string[] = [];

  const flush = () => {
    const body = buffer.join('\n\n').trim();
    if (body || currentHeading) {
      sections.push({
        heading: currentHeading || (sections.length === 0 ? 'Introducción' : `Apartado ${sections.length + 1}`),
        body,
      });
    }
    buffer = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;

    // Primera línea breve al inicio del documento que actúa como título (sin ser encabezado de sección estándar)
    if (
      !detectedTitle &&
      sections.length === 0 &&
      buffer.length === 0 &&
      !currentHeading &&
      line.length <= 120 &&
      !KNOWN_ACADEMIC_HEADING_RX.test(cleanHeadingLabel(line))
    ) {
      if (/^#\s+/.test(line) || (line.split(/\s+/).length <= 18 && !line.endsWith('.'))) {
        detectedTitle = cleanHeadingLabel(line);
        continue;
      }
    }

    if (isLikelyHeadingLine(line)) {
      if (buffer.length > 0 || currentHeading) {
        flush();
      }
      currentHeading = cleanHeadingLabel(line);
      continue;
    }

    buffer.push(line);
  }

  flush();

  const nonEmpty = sections.filter((s) => s.body.trim().length > 0);
  return { detectedTitle, sections: nonEmpty };
}

function titleFromFileName(fileName: string): string {
  const base = fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  if (!base) return '';
  return base.charAt(0).toUpperCase() + base.slice(1);
}

function inferFacetKind(heading: string, docType: DocumentKind): FacetKind {
  const lower = heading.toLowerCase();
  if (/marco|antecedente|estado|te[oó]rico|autor|evidencia|resultado|discusi[oó]n|contraargumento/.test(lower)) {
    return docType === 'tesis' || docType === 'tesina'
      ? /hallazgo|resultado|dato/.test(lower)
        ? 'digresion_reflexiva'
        : /discusi[oó]n/.test(lower)
          ? 'juicio_propio'
          : 'confrontacion_autores'
      : 'confrontacion_autores';
  }
  if (/metodolog|m[eé]todo|actividad|procedimiento|pr[aá]ctica|ejemplo|caso|desarrollo/.test(lower)) {
    return 'ejemplo_ilustrativo';
  }
  if (/referencia|norma|anexo|dato curioso/.test(lower)) {
    return 'digresion_reflexiva';
  }
  return 'juicio_propio';
}

export interface ImportDocumentParams {
  parsedFile: RubricSourceFile;
  docType: DocumentKind;
  profile?: Partial<UserProfile>;
  rubricFile?: RubricSourceFile;
  advisorGuidelines?: AdvisorGuidelines;
  documentReview?: DocumentReviewReport;
}

/**
 * Mapea un documento subido por el usuario (.pdf, .docx, .txt, .md) a un proyecto editable
 * de Essais respetando la estructura de `documentProfiles[docType]` y sin perder contenido.
 */
export function mapExtractedDocumentToProject({
  parsedFile,
  docType,
  profile,
  rubricFile,
  advisorGuidelines,
  documentReview,
}: ImportDocumentParams): EssayProject {
  const docSpec = getDocumentTypeSpec(docType);
  const docProfile = getDocumentProfile(docType);

  const project = createBlankProject(
    profile,
    'argumentativo',
    '',
    '',
    docType,
    { rubricFile, advisorGuidelines }
  );

  const { detectedTitle, sections } = splitDocumentIntoSections(parsedFile.extractedText);
  const finalTitle = detectedTitle || titleFromFileName(parsedFile.sourceFileName) || docProfile.untitledLabel;

  project.meta.title = finalTitle;
  project.etapa1.generalTopic = finalTitle;
  project.importedDocument = parsedFile;
  if (documentReview) {
    project.documentReview = documentReview;
  }

  const introParts: string[] = [];
  const conclusionParts: string[] = [];
  const bodySections: ParsedDocumentSection[] = [];

  for (let i = 0; i < sections.length; i++) {
    const sec = sections[i];
    const hLower = sec.heading.toLowerCase();

    if (/^(referencias|bibliograf[ií]a)/i.test(hLower)) {
      // Preservar referencias detectadas como bloque si no hay otro lugar, o ignorar del cuerpo si está vacío
      bodySections.push(sec);
      continue;
    }

    if (
      introParts.length === 0 &&
      (/^(introducci[oó]n|resumen|abstract|planteamiento|objetivos?|inicio)/i.test(hLower) ||
        (i === 0 && sections.length >= 2))
    ) {
      introParts.push(sec.body);
      continue;
    }

    if (
      /^(conclusi[oó]n|conclusiones|cierre|recomendaciones)/i.test(hLower) ||
      (i === sections.length - 1 && sections.length >= 3)
    ) {
      conclusionParts.push(sec.body);
      continue;
    }

    bodySections.push(sec);
  }

  if (sections.length === 0) {
    // Documento plano sin encabezados: repartir por párrafos manteniendo todo el texto íntegro
    const paras = parsedFile.extractedText
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (paras.length >= 3) {
      project.intro.content = paras[0];
      project.conclusion.content = paras[paras.length - 1];
      const mid = paras.slice(1, -1);
      const blueprints = docSpec.starterFacets;
      const chunkSize = Math.max(1, Math.ceil(mid.length / blueprints.length));
      project.facets = blueprints.map((bp, idx) => ({
        id: `facet-imp-${Date.now()}-${idx}`,
        title: bp.title,
        kind: bp.kind,
        planNote: bp.planNote,
        content: mid.slice(idx * chunkSize, (idx + 1) * chunkSize).join('\n\n'),
        linkedCardIds: [],
        citedSourceIds: [],
        reconnectsToTheme: true,
      }));
    } else {
      project.intro.content = paras[0] ?? parsedFile.extractedText;
      if (paras[1] && project.facets[0]) {
        project.facets[0].content = paras[1];
      }
    }
  } else {
    project.intro.content = introParts.join('\n\n').trim();
    project.conclusion.content = conclusionParts.join('\n\n').trim();

    if (bodySections.length > 0) {
      const now = Date.now();
      const mappedFacets: FacetBlock[] = bodySections.map((sec, idx) => ({
        id: `facet-imp-${now}-${idx}`,
        title: sec.heading,
        kind: inferFacetKind(sec.heading, docType),
        planNote: `Apartado importado desde «${parsedFile.sourceFileName}».`,
        content: sec.body,
        linkedCardIds: [],
        citedSourceIds: [],
        reconnectsToTheme: true,
      }));
      project.facets = mappedFacets;
    } else if (!project.intro.content && project.facets[0]) {
      project.facets[0].content = parsedFile.extractedText;
    }
  }

  // Sembrar pregunta / directriz inicial breve desde la introducción si existe
  const firstSentence = (project.intro.content || parsedFile.extractedText)
    .split(/(?<=[.?!])\s+/)[0]
    ?.trim();
  if (firstSentence) {
    project.etapa1.initialProblem = firstSentence.slice(0, 180);
    project.etapa3.refinedProblem = firstSentence.slice(0, 180);
  }

  return project;
}
