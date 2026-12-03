import assert from 'node:assert/strict';
import test from 'node:test';

import {
  DOCUMENT_PROFILES,
  getDocumentProfile,
  getDocumentRoleList,
  resolveDocumentRoles,
} from '../src/config/documentProfiles.ts';
import {
  buildFacetsForDocumentType,
  canAccessDocumentType,
  canUploadRubricFile,
  DOCUMENT_TYPES_CATALOG,
  getDocumentTypeSpec,
  getSuggestedSectionsForDocument,
  PRIMARY_DOCUMENT_TYPES,
} from '../src/config/documentTypes.ts';
import {
  createDefaultLicenseState,
  createLicenseStateFromPreset,
  DEMO_MODE,
  resolveLicensePermissions,
} from '../src/config/planConfig.ts';
import { evaluateEssayDiagnostics } from '../src/core/diagnostics.ts';
import { buildApa7DocxBytes, buildApa7DocxFromEssai } from '../src/core/docxBuilder.ts';
import {
  buildEssaiRenderModel,
  parseEssaiDocument,
  serializeEssaiDocument,
} from '../src/core/essaiFormat.ts';
import { buildEssaiPrintHtml } from '../src/core/exportApa.ts';
import { createBlankProject } from '../src/core/sampleProject.ts';
import type { PrimaryDocumentKind } from '../src/core/types.ts';
import { analyzeAdvisorGuidelines } from '../src/services/ai/academicAi.ts';
import {
  extractTextFromDocxBytes,
  MAX_RUBRIC_FILE_BYTES,
  parseRubricFile,
  RubricFileError,
  validateRubricFile,
} from '../src/services/files/rubricFileParser.ts';

const PAID_ONLY_TYPES: PrimaryDocumentKind[] = [
  'tesis',
  'tesina',
  'reporte_apa7',
  'documento_formato',
];

test('documentTypes: verifica catálogo y matriz de permisos (gratuito, expirado, paga y DEMO_MODE)', () => {
  assert.equal(DEMO_MODE, true);
  assert.equal(PRIMARY_DOCUMENT_TYPES.length, 5);
  assert.equal(DOCUMENT_TYPES_CATALOG.ensayo.requiresPaidPlan, false);
  for (const kind of PAID_ONLY_TYPES) {
    assert.equal(DOCUMENT_TYPES_CATALOG[kind].requiresPaidPlan, true);
  }

  const freeLicense = createLicenseStateFromPreset('free');
  const expiredLicense = createLicenseStateFromPreset('expired');
  const basicLicense = createLicenseStateFromPreset('basic');
  const premiumLicense = createLicenseStateFromPreset('premium');
  const demoLicense = createDefaultLicenseState(true);

  // Ensayo permitido sin plan y en gratuito
  assert.equal(canAccessDocumentType('ensayo', null), true);
  assert.equal(canAccessDocumentType('ensayo', freeLicense), true);
  assert.equal(canAccessDocumentType('ensayo', basicLicense), true);
  assert.equal(canAccessDocumentType('ensayo', premiumLicense), true);
  assert.equal(canAccessDocumentType('ensayo', demoLicense), true);

  // Tipos avanzados bloqueados sin plan, en plan gratuito y en licencia expirada
  for (const kind of PAID_ONLY_TYPES) {
    assert.equal(canAccessDocumentType(kind, null), false, `${kind} debe bloquearse sin plan`);
    assert.equal(
      canAccessDocumentType(kind, freeLicense),
      false,
      `${kind} debe bloquearse en plan gratuito`
    );
    assert.equal(
      canAccessDocumentType(kind, expiredLicense),
      false,
      `${kind} debe bloquearse en licencia expirada`
    );
  }

  // Tipos avanzados permitidos en plan de paga activo (basic/premium) y en DEMO_MODE
  for (const kind of PAID_ONLY_TYPES) {
    assert.equal(canAccessDocumentType(kind, basicLicense), true);
    assert.equal(canAccessDocumentType(kind, premiumLicense), true);
    assert.equal(canAccessDocumentType(kind, demoLicense), true);
    assert.equal(canAccessDocumentType(kind, null, { demoMode: true }), true);
    assert.equal(canAccessDocumentType(kind, freeLicense, { demoMode: true }), true);
  }

  // Subida de rúbrica controlada por plan / DEMO_MODE
  assert.equal(canUploadRubricFile(null), false);
  assert.equal(canUploadRubricFile(freeLicense), false);
  assert.equal(canUploadRubricFile(expiredLicense), false);
  assert.equal(canUploadRubricFile(basicLicense), true);
  assert.equal(canUploadRubricFile(premiumLicense), true);
  assert.equal(canUploadRubricFile(demoLicense), true);
  assert.equal(canUploadRubricFile(null, { demoMode: true }), true);

  // Permisos resueltos para plan gratuito
  const freePerms = resolveLicensePermissions(freeLicense);
  assert.equal(freePerms.canCreate, true);
  assert.equal(freePerms.canEdit, true);
  assert.equal(freePerms.canUsePaidDocTypes, false);
  assert.equal(freePerms.canUploadRubric, false);
});

test('rubricFileParser: valida formatos aceptados/rechazados y límite de 10 MB', () => {
  assert.equal(
    validateRubricFile({ name: 'rubrica.pdf', size: 1024, type: 'application/pdf' }).fileType,
    'pdf'
  );
  assert.equal(
    validateRubricFile({
      name: 'guia_docente.DOCX',
      size: 2048,
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    }).fileType,
    'docx'
  );
  assert.equal(
    validateRubricFile({ name: 'instrucciones.txt', size: 512, type: 'text/plain' }).fileType,
    'txt'
  );
  assert.equal(
    validateRubricFile({ name: 'plantilla.md', size: 512, type: 'text/markdown' }).fileType,
    'md'
  );

  // Extensiones no soportadas
  for (const badName of ['foto.png', 'virus.exe', 'viejo.doc', 'archivo.zip', 'pagina.html']) {
    assert.throws(
      () => validateRubricFile({ name: badName, size: 1024, type: '' }),
      (err: unknown) => err instanceof RubricFileError && err.code === 'UNSUPPORTED_TYPE'
    );
  }

  // Archivo vacío
  assert.throws(
    () => validateRubricFile({ name: 'vacio.txt', size: 0, type: 'text/plain' }),
    (err: unknown) => err instanceof RubricFileError && err.code === 'EMPTY_FILE'
  );

  // Límite de 10 MB excedido
  assert.throws(
    () =>
      validateRubricFile({
        name: 'pesado.pdf',
        size: MAX_RUBRIC_FILE_BYTES + 1,
        type: 'application/pdf',
      }),
    (err: unknown) => err instanceof RubricFileError && err.code === 'FILE_TOO_LARGE'
  );
});

test('rubricFileParser: extrae texto en cliente desde .txt, .md, .pdf (mock) y .docx real (STORE y DEFLATE)', async () => {
  // 1. TXT y MD
  const txtSample =
    'Entregar reporte técnico de 1800 palabras con objetivos, desarrollo, evidencias, conclusiones y mínimo 5 fuentes en APA 7.';
  const parsedTxt = await parseRubricFile({
    name: 'guia-reporte.txt',
    size: txtSample.length,
    type: 'text/plain',
    text: async () => txtSample,
  });
  assert.equal(parsedTxt.sourceFileName, 'guia-reporte.txt');
  assert.equal(parsedTxt.fileType, 'txt');
  assert.equal(parsedTxt.extractedText, txtSample);
  assert.ok(!Number.isNaN(Date.parse(parsedTxt.uploadedAt)));

  const mdSample = '# Rúbrica\n\n- Portada institucional\n- Marco teórico\n- Metodología\n- 3000 palabras en APA 7';
  const parsedMd = await parseRubricFile({
    name: 'rubrica-tesis.md',
    size: mdSample.length,
    type: 'text/markdown',
    text: async () => mdSample,
  });
  assert.equal(parsedMd.fileType, 'md');
  assert.ok(parsedMd.extractedText.includes('Marco teórico'));

  // 2. PDF usando extractor inyectado (mock)
  const pdfMockBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46]); // %PDF
  const parsedPdf = await parseRubricFile(
    {
      name: 'consigna.pdf',
      size: pdfMockBytes.byteLength,
      type: 'application/pdf',
      arrayBuffer: async () => pdfMockBytes.buffer,
    },
    {
      pdfExtractor: async () =>
        'Rúbrica oficial: 2500 palabras.\nIncluir planteamiento, marco teórico, metodología y resultados en APA 7.',
    }
  );
  assert.equal(parsedPdf.fileType, 'pdf');
  assert.ok(parsedPdf.extractedText.includes('2500 palabras'));

  // 3. DOCX real generado sin compresión (STORE) y con librería docx (DEFLATE)
  const sampleDoc = createBlankProject(
    { name: 'Laura Pérez' },
    'expositivo',
    'Rúbrica de práctica',
    '¿Cómo documentar evidencias?',
    'reporte_apa7'
  );
  sampleDoc.meta.title = 'Guía oficial de laboratorio APA 7';
  sampleDoc.intro.content =
    'Entregar 2000 palabras con objetivos, desarrollo de actividades, evidencias y conclusiones en formato APA 7.';

  const storeDocxBytes = buildApa7DocxBytes(sampleDoc);
  const storeText = await extractTextFromDocxBytes(storeDocxBytes);
  assert.ok(storeText.includes('Guía oficial de laboratorio APA 7'));
  assert.ok(storeText.includes('2000 palabras'));

  const deflateDocxBytes = await buildApa7DocxFromEssai(serializeEssaiDocument(sampleDoc));
  const parsedDocx = await parseRubricFile({
    name: 'plantilla-docente.docx',
    size: deflateDocxBytes.byteLength,
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    arrayBuffer: async () =>
      deflateDocxBytes.buffer.slice(
        deflateDocxBytes.byteOffset,
        deflateDocxBytes.byteOffset + deflateDocxBytes.byteLength
      ) as ArrayBuffer,
  });
  assert.equal(parsedDocx.fileType, 'docx');
  assert.ok(parsedDocx.extractedText.includes('Guía oficial de laboratorio APA 7'));
  assert.ok(parsedDocx.extractedText.includes('2000 palabras'));

  // Integración con analyzeAdvisorGuidelines (local)
  const analysis = await analyzeAdvisorGuidelines(parsedDocx.extractedText, { forceLocal: true });
  assert.equal(analysis.guidelines.wordCountTarget, 2000);
  assert.ok(analysis.guidelines.requiredSections.some((s) => /objetivos/i.test(s)));
});

test('documentTypes: mapea secciones sugeridas, facetas iniciales, etiquetas de etapas y exportación APA 7 según docType', async () => {
  // Tesis: estructura extendida y Resumen APA 7
  const tesisSpec = getDocumentTypeSpec('tesis');
  assert.equal(tesisSpec.stageLabels[1], 'Planteamiento');
  assert.equal(tesisSpec.stageLabels[5], 'Capítulos');
  assert.ok(tesisSpec.suggestedSections.includes('Marco teórico'));
  assert.ok(tesisSpec.suggestedSections.includes('Metodología'));
  assert.ok(tesisSpec.suggestedSections.includes('Resultados'));
  assert.ok(tesisSpec.suggestedSections.includes('Discusión'));

  const tesisProject = createBlankProject(
    { name: 'Ana Torres', institution: 'UNAM' },
    'argumentativo',
    'Hidrógeno verde',
    '¿Es viable el hidrógeno verde en transporte pesado?',
    'tesis'
  );
  tesisProject.meta.title = 'Viabilidad del hidrógeno verde en logística pesada';
  tesisProject.etapa3.personalPosture =
    'El hidrógeno verde resulta viable en rutas de largo alcance cuando se combina con generación renovable local.';
  tesisProject.intro.content = 'El transporte pesado concentra una parte crítica de las emisiones globales.';
  tesisProject.facets[0].content = 'Este planteamiento analiza barreras técnicas y costos de infraestructura.';
  tesisProject.conclusion.content = 'Se concluye que la transición exige incentivos graduales y estándares claros.';

  assert.ok(tesisProject.facets.length >= 5);
  const tesisModel = buildEssaiRenderModel(serializeEssaiDocument(tesisProject));
  assert.equal(tesisModel.documentType, 'tesis');
  assert.ok(tesisModel.coverLines.includes('Tesis académica'));
  assert.ok(tesisModel.abstractText && tesisModel.abstractText.includes('hidrógeno verde'));
  assert.ok(tesisModel.paragraphs.some((p) => p.isHeading && p.text === 'Planteamiento e introducción'));
  assert.ok(tesisModel.paragraphs.some((p) => p.isHeading && p.text === 'Conclusiones'));

  const tesisHtml = buildEssaiPrintHtml(serializeEssaiDocument(tesisProject));
  assert.ok(tesisHtml.includes('page-abstract'));
  assert.ok(tesisHtml.includes('Tesis académica'));

  const tesisDocxBytes = await buildApa7DocxFromEssai(serializeEssaiDocument(tesisProject));
  const tesisDocxPlain = await extractTextFromDocxBytes(tesisDocxBytes);
  assert.ok(tesisDocxPlain.includes('Resumen'));
  assert.ok(tesisDocxPlain.includes('Tesis académica'));
  assert.ok(tesisDocxPlain.includes('Planteamiento e introducción'));

  // Tesina y Reporte APA 7
  const tesinaFacets = buildFacetsForDocumentType('tesina');
  assert.ok(tesinaFacets.some((f) => /antecedentes/i.test(f.title)));
  assert.ok(tesinaFacets.some((f) => /monogr[aá]fico/i.test(f.title)));

  const reporteFacets = buildFacetsForDocumentType('reporte_apa7');
  assert.ok(reporteFacets.some((f) => /objetivos/i.test(f.title)));
  assert.ok(reporteFacets.some((f) => /actividades/i.test(f.title)));
  assert.ok(reporteFacets.some((f) => /evidencias/i.test(f.title)));

  // Documento con formato personalizado adaptado dinámicamente desde rúbrica
  const rubricFile = {
    sourceFileName: 'rubrica-personalizada.txt',
    fileType: 'txt' as const,
    extractedText:
      'Entregar 1600 palabras con marco teórico, metodología experimental, análisis de resultados y conclusiones en APA 7.',
    uploadedAt: '2026-12-03T16:00:00.000Z',
  };
  const { guidelines } = await analyzeAdvisorGuidelines(rubricFile.extractedText, { forceLocal: true });
  const customProject = createBlankProject(
    { name: 'Luis Ortega' },
    'expositivo',
    'Calidad del aire',
    '¿Qué miden los sensores comunitarios?',
    'documento_formato',
    { rubricFile, advisorGuidelines: guidelines }
  );

  assert.equal(customProject.meta.documentType, 'documento_formato');
  assert.equal(customProject.rubricFile?.sourceFileName, 'rubrica-personalizada.txt');
  assert.ok(customProject.facets.some((f) => /marco te[oó]rico/i.test(f.title)));
  assert.ok(customProject.facets.some((f) => /metodolog/i.test(f.title)));

  const suggested = getSuggestedSectionsForDocument('documento_formato', guidelines);
  assert.ok(suggested.some((s) => /marco te[oó]rico/i.test(s)));

  // Persistencia .essai preserva rubricFile y documentType
  const roundtrip = parseEssaiDocument(JSON.stringify(serializeEssaiDocument(customProject)));
  assert.equal(roundtrip.meta.documentType, 'documento_formato');
  assert.equal(roundtrip.rubricFile?.sourceFileName, 'rubrica-personalizada.txt');
  assert.equal(roundtrip.rubricFile?.fileType, 'txt');
});

function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') {
    out.push(value);
  } else if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, out);
  } else if (value !== null && typeof value === 'object') {
    for (const val of Object.values(value)) collectStrings(val, out);
  }
  return out;
}

test('documentProfiles: los 5 docType tienen perfiles completos y cero fugas de "ensayo" fuera de ensayo', () => {
  const allKinds: PrimaryDocumentKind[] = [
    'ensayo',
    'tesis',
    'tesina',
    'reporte_apa7',
    'documento_formato',
  ];

  for (const kind of allKinds) {
    const profile = DOCUMENT_PROFILES[kind];
    assert.ok(profile, `Falta perfil para ${kind}`);
    assert.ok(profile.label.trim().length > 0);
    assert.ok(profile.untitledLabel.trim().length > 0);

    for (const stage of [1, 2, 3, 4, 5, 6, 7] as const) {
      assert.ok(profile.stepperLabels[stage].trim().length > 0);
      const hdr = profile.stageHeaders[stage];
      assert.ok(hdr.stageName.trim().length > 0);
      assert.ok(hdr.title.trim().length > 0);
      assert.ok(hdr.subtitle.trim().length > 0);
      assert.ok(hdr.why.trim().length > 0);
    }

    const strings = collectStrings(profile);
    for (const str of strings) {
      assert.ok(str.trim().length > 0, `String vacío detectado en perfil ${kind}`);
      if (kind !== 'ensayo') {
        assert.equal(
          /\bensayos?\b/i.test(str),
          false,
          `Fuga de "ensayo" en perfil ${kind}: "${str}"`
        );
      }
    }
  }

  // Verificar roles específicos por docType
  const repRoles = resolveDocumentRoles('reporte_apa7');
  assert.equal(repRoles.juicio_propio.label, 'Objetivo / Alcance');
  assert.equal(repRoles.ejemplo_ilustrativo.label, 'Actividad / Procedimiento');
  assert.equal(repRoles.confrontacion_autores.label, 'Evidencia / Resultado');
  assert.equal(repRoles.digresion_reflexiva.label, 'Referencia técnica');

  const tesisRoles = resolveDocumentRoles('tesis');
  assert.equal(tesisRoles.confrontacion_autores.label, 'Marco teórico');
  assert.equal(tesisRoles.ejemplo_ilustrativo.label, 'Metodología');
  assert.equal(tesisRoles.digresion_reflexiva.label, 'Hallazgo / Dato');
  assert.equal(tesisRoles.juicio_propio.label, 'Discusión / Cita');

  // Roles dinámicos en documento_formato con advisorGuidelines
  const customRoles = getDocumentRoleList('documento_formato', {
    rawInstructions: 'Incluir Diagnóstico situacional y Propuesta de intervención.',
    wordCountTarget: 1500,
    requiredSections: ['Introducción', 'Diagnóstico situacional', 'Propuesta de intervención', 'Conclusiones'],
    tone: 'Formal',
    citationRules: 'APA 7',
    keyConstraints: [],
    updatedAt: '2026-12-03T00:00:00.000Z',
  });
  assert.ok(customRoles.some((r) => r.label === 'Diagnóstico situacional'));
  assert.ok(customRoles.some((r) => r.label === 'Propuesta de intervención'));

  // Diagnósticos de Tesis no deben contener la palabra "ensayo"
  const blankTesis = createBlankProject(undefined, 'argumentativo', '', '', 'tesis');
  const diag = evaluateEssayDiagnostics(blankTesis);
  for (const item of diag.items) {
    assert.equal(
      /\bensayos?\b/i.test(`${item.title} ${item.message}`),
      false,
      `Fuga de "ensayo" en diagnóstico de tesis: ${item.title} - ${item.message}`
    );
  }
  assert.equal(getDocumentProfile('reporte_apa7').untitledLabel, 'Reporte APA 7 sin título');
});
