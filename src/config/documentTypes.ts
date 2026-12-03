import type {
  AdvisorGuidelines,
  DocumentKind,
  FacetBlock,
  FacetKind,
  PrimaryDocumentKind,
  StageId,
} from '../core/types.ts';
import { hasPaidPlanAccess, type LicenseState } from './planConfig.ts';

export interface DocumentSectionBlueprint {
  title: string;
  kind: FacetKind;
  planNote: string;
}

export type DocumentStageLabels = Record<StageId, string>;

export interface DocumentExportProfile {
  coverTypeLine?: string;
  includeAbstractBlock: boolean;
  abstractHeading: string;
  useSectionHeadings: boolean;
  introHeading?: string;
  conclusionHeading?: string;
  fileSuffix: string;
}

export interface DocumentTypeSpec {
  id: DocumentKind;
  label: string;
  cardTitle: string;
  requiresPaidPlan: boolean;
  isPrimary: boolean;
  accessBadge?: 'Pro';
  shortDesc: string;
  structureSummary: string;
  recommendedWordTarget: number | null;
  problemLabel: string;
  postureLabel: string;
  introLabel: string;
  bodyLabel: string;
  conclusionLabel: string;
  stageLabels: DocumentStageLabels;
  starterFacets: DocumentSectionBlueprint[];
  suggestedSections: string[];
  exportProfile: DocumentExportProfile;
}

export const DOCUMENT_TYPES_CATALOG: Record<PrimaryDocumentKind, DocumentTypeSpec> = {
  ensayo: {
    id: 'ensayo',
    label: 'Ensayo',
    cardTitle: 'Ensayo académico',
    requiresPaidPlan: false,
    isPrimary: true,
    shortDesc: 'Argumentativo, expositivo o crítico en el flujo estándar de 7 etapas.',
    structureSummary: 'Portada APA 7 · Introducción · Desarrollo argumental · Conclusión · Referencias',
    recommendedWordTarget: 1000,
    problemLabel: 'Pregunta o problema central',
    postureLabel: 'Tu postura personal o tesis eje',
    introLabel: 'Inicio (Introducción)',
    bodyLabel: 'Desarrollo de argumentos',
    conclusionLabel: 'Cierre (Conclusión)',
    stageLabels: {
      1: 'Tema',
      2: 'Fuentes',
      3: 'Reconsiderar',
      4: 'Organizar',
      5: 'Planear',
      6: 'Escribir',
      7: 'Revisar',
    },
    starterFacets: [
      {
        title: 'Mi primera razón principal',
        kind: 'juicio_propio',
        planNote: 'Formula el argumento central en voz propia.',
      },
      {
        title: 'Un ejemplo de la vida real',
        kind: 'ejemplo_ilustrativo',
        planNote: 'Ilustra tu postura con un caso o experiencia concreta.',
      },
    ],
    suggestedSections: [
      'Introducción',
      'Argumento principal',
      'Ejemplo ilustrativo',
      'Contraste con autores',
      'Conclusión',
      'Referencias',
    ],
    exportProfile: {
      includeAbstractBlock: false,
      abstractHeading: 'Resumen',
      useSectionHeadings: false,
      fileSuffix: 'APA7',
    },
  },
  tesis: {
    id: 'tesis',
    label: 'Tesis',
    cardTitle: 'Tesis',
    requiresPaidPlan: true,
    isPrimary: true,
    accessBadge: 'Pro',
    shortDesc: 'Estructura extendida: portada institucional, resumen, marco teórico, metodología, resultados y discusión APA 7.',
    structureSummary:
      'Portada institucional · Resumen/Abstract · Planteamiento · Marco teórico · Metodología · Resultados · Discusión · Conclusiones · Referencias',
    recommendedWordTarget: 6000,
    problemLabel: 'Planteamiento del problema',
    postureLabel: 'Hipótesis o tesis central',
    introLabel: 'Planteamiento e introducción',
    bodyLabel: 'Capítulos de investigación',
    conclusionLabel: 'Conclusiones y líneas futuras',
    stageLabels: {
      1: 'Planteamiento',
      2: 'Estado del arte',
      3: 'Hipótesis',
      4: 'Marco',
      5: 'Capítulos',
      6: 'Redacción',
      7: 'Entrega APA 7',
    },
    starterFacets: [
      {
        title: 'Planteamiento del problema y justificación',
        kind: 'juicio_propio',
        planNote: 'Delimita el fenómeno, objetivos generales/específicos y pertinencia académica.',
      },
      {
        title: 'Marco teórico y antecedentes',
        kind: 'confrontacion_autores',
        planNote: 'Contrasta investigaciones previas, conceptos clave y debates vigentes.',
      },
      {
        title: 'Metodología',
        kind: 'ejemplo_ilustrativo',
        planNote: 'Detalla diseño, enfoque, participantes/muestra, instrumentos y análisis.',
      },
      {
        title: 'Resultados',
        kind: 'ejemplo_ilustrativo',
        planNote: 'Presenta hallazgos principales apoyados con tablas o figuras APA 7.',
      },
      {
        title: 'Discusión',
        kind: 'confrontacion_autores',
        planNote: 'Interpreta los resultados frente a la literatura previa y señala limitaciones.',
      },
    ],
    suggestedSections: [
      'Portada institucional',
      'Resumen / Abstract',
      'Planteamiento del problema',
      'Marco teórico',
      'Metodología',
      'Resultados',
      'Discusión',
      'Conclusiones',
      'Referencias',
    ],
    exportProfile: {
      coverTypeLine: 'Tesis académica',
      includeAbstractBlock: true,
      abstractHeading: 'Resumen',
      useSectionHeadings: true,
      introHeading: 'Planteamiento e introducción',
      conclusionHeading: 'Conclusiones',
      fileSuffix: 'Tesis-APA7',
    },
  },
  tesina: {
    id: 'tesina',
    label: 'Tesina',
    cardTitle: 'Tesina',
    requiresPaidPlan: true,
    isPrimary: true,
    accessBadge: 'Pro',
    shortDesc: 'Estructura intermedia con enfoque monográfico o aplicado y revisión bibliográfica focalizada.',
    structureSummary:
      'Portada institucional · Resumen · Delimitación · Antecedentes · Desarrollo monográfico · Aplicación · Conclusiones · Referencias',
    recommendedWordTarget: 3500,
    problemLabel: 'Delimitación del tema',
    postureLabel: 'Objetivo o tesis monográfica',
    introLabel: 'Introducción y delimitación',
    bodyLabel: 'Capítulos monográficos',
    conclusionLabel: 'Conclusiones generales',
    stageLabels: {
      1: 'Delimitación',
      2: 'Bibliografía',
      3: 'Objetivo',
      4: 'Ejes',
      5: 'Capítulos',
      6: 'Redacción',
      7: 'Revisión APA 7',
    },
    starterFacets: [
      {
        title: 'Antecedentes conceptuales',
        kind: 'confrontacion_autores',
        planNote: 'Revisión bibliográfica focalizada sobre el problema delimitado.',
      },
      {
        title: 'Desarrollo monográfico y caso aplicado',
        kind: 'ejemplo_ilustrativo',
        planNote: 'Analiza el objeto de estudio, contexto o aplicación concreta.',
      },
      {
        title: 'Discusión y valoración crítica',
        kind: 'juicio_propio',
        planNote: 'Integra hallazgos propios, alcances y aportes del estudio.',
      },
    ],
    suggestedSections: [
      'Portada institucional',
      'Resumen',
      'Introducción y delimitación',
      'Antecedentes conceptuales',
      'Desarrollo monográfico',
      'Análisis aplicado',
      'Conclusiones',
      'Referencias',
    ],
    exportProfile: {
      coverTypeLine: 'Tesina monográfica',
      includeAbstractBlock: true,
      abstractHeading: 'Resumen',
      useSectionHeadings: true,
      introHeading: 'Introducción y delimitación',
      conclusionHeading: 'Conclusiones generales',
      fileSuffix: 'Tesina-APA7',
    },
  },
  reporte_apa7: {
    id: 'reporte_apa7',
    label: 'Reporte APA 7',
    cardTitle: 'Reporte APA 7',
    requiresPaidPlan: true,
    isPrimary: true,
    accessBadge: 'Pro',
    shortDesc: 'Reporte técnico o de práctica en formato APA 7 con objetivos, actividades, evidencias y conclusiones.',
    structureSummary:
      'Portada APA 7 · Objetivos · Desarrollo y actividades · Evidencias · Conclusiones · Referencias',
    recommendedWordTarget: 1800,
    problemLabel: 'Propósito u objetivo de la práctica',
    postureLabel: 'Hallazgo o conclusión técnica principal',
    introLabel: 'Objetivos y contexto',
    bodyLabel: 'Desarrollo, actividades y evidencias',
    conclusionLabel: 'Conclusiones y recomendaciones',
    stageLabels: {
      1: 'Objetivos',
      2: 'Referencias',
      3: 'Alcance',
      4: 'Evidencias',
      5: 'Secciones',
      6: 'Informe',
      7: 'Entrega APA 7',
    },
    starterFacets: [
      {
        title: 'Objetivos y alcance técnico',
        kind: 'juicio_propio',
        planNote: 'Define objetivo general, metas específicas y condiciones de trabajo.',
      },
      {
        title: 'Desarrollo y actividades realizadas',
        kind: 'ejemplo_ilustrativo',
        planNote: 'Describe procedimientos ejecutados, herramientas y bitácora de trabajo.',
      },
      {
        title: 'Evidencias y análisis de resultados',
        kind: 'confrontacion_autores',
        planNote: 'Documenta mediciones, tablas, figuras y sustento técnico/teórico.',
      },
    ],
    suggestedSections: [
      'Portada APA 7',
      'Objetivos',
      'Desarrollo y actividades',
      'Evidencias y resultados',
      'Conclusiones y recomendaciones',
      'Referencias',
    ],
    exportProfile: {
      coverTypeLine: 'Reporte técnico / de práctica (APA 7)',
      includeAbstractBlock: false,
      abstractHeading: 'Resumen ejecutivo',
      useSectionHeadings: true,
      introHeading: 'Introducción y objetivos',
      conclusionHeading: 'Conclusiones y recomendaciones',
      fileSuffix: 'Reporte-APA7',
    },
  },
  documento_formato: {
    id: 'documento_formato',
    label: 'Documento con formato',
    cardTitle: 'Documento con formato',
    requiresPaidPlan: true,
    isPrimary: true,
    accessBadge: 'Pro',
    shortDesc: 'Documento académico adaptado dinámicamente a partir de la rúbrica o guía que subas.',
    structureSummary:
      'Estructura generada dinámicamente según la rúbrica, extensión, tono y reglas APA 7 cargadas',
    recommendedWordTarget: null,
    problemLabel: 'Consigna o tema principal de la guía',
    postureLabel: 'Idea directriz del documento',
    introLabel: 'Introducción',
    bodyLabel: 'Secciones según rúbrica',
    conclusionLabel: 'Conclusiones y cierre',
    stageLabels: {
      1: 'Rúbrica y tema',
      2: 'Fuentes',
      3: 'Enfoque',
      4: 'Criterios',
      5: 'Secciones',
      6: 'Redacción',
      7: 'Entrega APA 7',
    },
    starterFacets: [
      {
        title: 'Desarrollo principal (según rúbrica)',
        kind: 'juicio_propio',
        planNote: 'Sube una rúbrica o guía para poblar automáticamente los apartados pedidos.',
      },
      {
        title: 'Análisis y sustento bibliográfico',
        kind: 'confrontacion_autores',
        planNote: 'Aplica las reglas de citación y criterios del docente en este apartado.',
      },
    ],
    suggestedSections: [
      'Portada personalizada',
      'Introducción',
      'Apartados de rúbrica',
      'Análisis crítico',
      'Conclusión',
      'Referencias',
    ],
    exportProfile: {
      coverTypeLine: 'Documento académico con formato personalizado',
      includeAbstractBlock: false,
      abstractHeading: 'Resumen',
      useSectionHeadings: true,
      introHeading: 'Introducción',
      conclusionHeading: 'Conclusiones',
      fileSuffix: 'Formato-APA7',
    },
  },
};

const LEGACY_DOCUMENT_TYPES: Record<'investigacion' | 'trabajo_academico', DocumentTypeSpec> = {
  investigacion: {
    ...DOCUMENT_TYPES_CATALOG.reporte_apa7,
    id: 'investigacion',
    label: 'Investigación',
    cardTitle: 'Investigación',
    requiresPaidPlan: false,
    isPrimary: false,
    accessBadge: undefined,
    shortDesc: 'Artículo o reporte empírico con pregunta, método y discusión.',
    problemLabel: 'Pregunta de investigación',
    postureLabel: 'Hipótesis de trabajo',
    introLabel: 'Introducción y propósito',
    bodyLabel: 'Desarrollo, datos y discusión',
    conclusionLabel: 'Discusión final y conclusiones',
  },
  trabajo_academico: {
    ...DOCUMENT_TYPES_CATALOG.documento_formato,
    id: 'trabajo_academico',
    label: 'Trabajo académico',
    cardTitle: 'Trabajo académico',
    requiresPaidPlan: false,
    isPrimary: false,
    accessBadge: undefined,
    shortDesc: 'Informe escolar o universitario claro con estructura APA 7.',
    problemLabel: 'Tema o consigna principal',
    postureLabel: 'Idea directriz del trabajo',
  },
};

export const DOCUMENT_TYPE_META: Record<DocumentKind, DocumentTypeSpec> = {
  ...DOCUMENT_TYPES_CATALOG,
  ...LEGACY_DOCUMENT_TYPES,
};

export const PRIMARY_DOCUMENT_TYPES: DocumentTypeSpec[] = [
  DOCUMENT_TYPES_CATALOG.ensayo,
  DOCUMENT_TYPES_CATALOG.tesis,
  DOCUMENT_TYPES_CATALOG.tesina,
  DOCUMENT_TYPES_CATALOG.reporte_apa7,
  DOCUMENT_TYPES_CATALOG.documento_formato,
];

/** Lista principal expuesta en selectores y filtros de la plataforma. */
export const DOCUMENT_TYPE_LIST: DocumentTypeSpec[] = PRIMARY_DOCUMENT_TYPES;

export function getDocumentTypeSpec(docType?: DocumentKind | null): DocumentTypeSpec {
  if (!docType) return DOCUMENT_TYPES_CATALOG.ensayo;
  return DOCUMENT_TYPE_META[docType] ?? DOCUMENT_TYPES_CATALOG.ensayo;
}

export function canAccessDocumentType(
  docType: DocumentKind,
  license?: LicenseState | null,
  options?: { demoMode?: boolean }
): boolean {
  const spec = getDocumentTypeSpec(docType);
  if (!spec.requiresPaidPlan) return true;
  return hasPaidPlanAccess(license, options);
}

export function canUploadRubricFile(
  license?: LicenseState | null,
  options?: { demoMode?: boolean }
): boolean {
  return hasPaidPlanAccess(license, options);
}

const STANDALONE_SLOT_RX =
  /^(portada|car[aá]tula|resumen|abstract|introducci[oó]n|inicio|conclusi[oó]n|conclusiones|cierre|referencias|bibliograf[ií]a)/i;

function inferFacetKindFromSectionTitle(title: string): FacetKind {
  const lower = title.toLowerCase();
  if (/marco|antecedente|estado|literatura|autor|te[oó]rico|discusi[oó]n|contraargumento|r[eé]plica/.test(lower)) {
    return 'confrontacion_autores';
  }
  if (/metodolog|m[eé]todo|resultado|evidencia|actividad|pr[aá]ctica|caso|ejemplo|desarrollo/.test(lower)) {
    return 'ejemplo_ilustrativo';
  }
  return 'juicio_propio';
}

export function getSuggestedSectionsForDocument(
  docType: DocumentKind,
  guidelines?: AdvisorGuidelines
): string[] {
  const spec = getDocumentTypeSpec(docType);
  if (guidelines && guidelines.requiredSections.length > 0) {
    const merged: string[] = [];
    const seen = new Set<string>();
    for (const sec of [...guidelines.requiredSections, ...spec.suggestedSections]) {
      const clean = sec.trim();
      const key = clean.toLowerCase();
      if (!clean || seen.has(key)) continue;
      seen.add(key);
      merged.push(clean);
    }
    return merged;
  }
  return [...spec.suggestedSections];
}

export function buildSectionBlueprintsForDocType(
  docType: DocumentKind,
  guidelines?: AdvisorGuidelines
): DocumentSectionBlueprint[] {
  const spec = getDocumentTypeSpec(docType);
  if (guidelines && guidelines.requiredSections.length > 0) {
    const bodySections = guidelines.requiredSections
      .map((s) => s.trim())
      .filter((s) => s.length >= 3 && !STANDALONE_SLOT_RX.test(s));

    if (bodySections.length > 0 && (docType === 'documento_formato' || bodySections.length >= 2)) {
      return bodySections.slice(0, 8).map((sectionTitle) => ({
        title: sectionTitle,
        kind: inferFacetKindFromSectionTitle(sectionTitle),
        planNote: guidelines.keyConstraints[0]
          ? `Apartado solicitado por rúbrica. Recuerda: ${guidelines.keyConstraints[0]}`
          : 'Apartado requerido por la rúbrica o guía cargada.',
      }));
    }
  }
  return spec.starterFacets.map((item) => ({ ...item }));
}

export function buildFacetsForDocumentType(
  docType: DocumentKind,
  guidelines?: AdvisorGuidelines,
  baseTimestamp = Date.now()
): FacetBlock[] {
  const blueprints = buildSectionBlueprintsForDocType(docType, guidelines);
  return blueprints.map((item, idx) => ({
    id: `facet-${baseTimestamp + idx}`,
    title: item.title,
    kind: item.kind,
    planNote: item.planNote,
    content: '',
    linkedCardIds: [],
    citedSourceIds: [],
    reconnectsToTheme: true,
  }));
}
