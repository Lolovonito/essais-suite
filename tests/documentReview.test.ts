import assert from 'node:assert/strict';
import test from 'node:test';

import {
  canUseProDocumentReview,
  createDefaultLicenseState,
  createLicenseStateFromPreset,
  resolveLicensePermissions,
} from '../src/config/planConfig.ts';
import {
  mapExtractedDocumentToProject,
  splitDocumentIntoSections,
} from '../src/core/documentImporter.ts';
import { buildApa7DocxBytes } from '../src/core/docxBuilder.ts';
import { parseEssaiDocument, serializeEssaiDocument } from '../src/core/essaiFormat.ts';
import { createBlankProject, normalizeProject } from '../src/core/sampleProject.ts';
import type { AdvisorGuidelines, UserProfile } from '../src/core/types.ts';
import { AiClientError, setAiPrivacyConsent } from '../src/services/ai/aiClient.ts';
import {
  analyzeDocumentBySections,
  buildLocalDocumentReviewFallback,
  DocumentReviewError,
  parseDocumentReviewResponse,
  prepareDocumentTextForReview,
} from '../src/services/ai/documentReviewService.ts';
import { extractDocumentFileText } from '../src/services/files/rubricFileParser.ts';

const TEST_PROFILE: UserProfile = {
  id: 'user-test',
  name: 'Sofía Ramírez',
  institution: 'Universidad Nacional Autónoma',
  course: 'Seminario de Titulación',
  email: 'sofia@uni.edu',
  role: 'student',
  planTier: 'premium',
};

const TEST_AI_CONFIG = {
  baseUrl: 'https://mock-ai.local/v1',
  apiKey: 'sk-test-mock-key',
  model: 'mock/review-model',
};

const SAMPLE_TESIS_TEXT = [
  'Impacto de la alfabetización algorítmica en universidades públicas',
  '',
  'Resumen',
  'Este estudio analiza la adopción de competencias críticas frente a sistemas generativos en seis facultades latinoamericanas durante 2025.',
  '',
  'Introducción',
  'La incorporación acelerada de modelos de lenguaje en el aula universitaria plantea interrogantes sobre la autoría y el rigor académico (Gómez, 2024).',
  '',
  'Marco teórico',
  'Diversas investigaciones en literacidad crítica señalan que la lectura profunda requiere mediación docente sostenida (Pérez & Lara, 2023).',
  '',
  'Metodología',
  'Se aplicó un diseño mixto secuencial con encuestas a 180 estudiantes y entrevistas semiestructuradas a 14 docentes.',
  '',
  'Resultados',
  'El 74 % de los participantes reportó mejoras en la verificación de fuentes cuando se utilizaron rúbricas explícitas.',
  '',
  'Conclusiones',
  'Se concluye que la mediación metodológica explícita fortalece la voz propia sin renunciar a la innovación tecnológica.',
].join('\n');

test('documentReview gating: permite Pro/Premium y DEMO_MODE; bloquea free, basic, expired y null', async () => {
  const freeLicense = createLicenseStateFromPreset('free');
  const basicLicense = createLicenseStateFromPreset('basic');
  const expiredLicense = createLicenseStateFromPreset('expired');
  const premiumLicense = createLicenseStateFromPreset('premium');
  const demoLicense = createDefaultLicenseState(true);

  assert.equal(canUseProDocumentReview(null), false);
  assert.equal(canUseProDocumentReview(freeLicense), false);
  assert.equal(canUseProDocumentReview(basicLicense), false);
  assert.equal(canUseProDocumentReview(expiredLicense), false);

  assert.equal(canUseProDocumentReview(premiumLicense), true);
  assert.equal(canUseProDocumentReview(demoLicense), true);
  assert.equal(canUseProDocumentReview(null, { demoMode: true }), true);
  assert.equal(canUseProDocumentReview(freeLicense, { demoMode: true }), true);

  assert.equal(resolveLicensePermissions(freeLicense).canUseProAiReview, false);
  assert.equal(resolveLicensePermissions(basicLicense).canUseProAiReview, false);
  assert.equal(resolveLicensePermissions(expiredLicense).canUseProAiReview, false);
  assert.equal(resolveLicensePermissions(premiumLicense).canUseProAiReview, true);
  assert.equal(resolveLicensePermissions(demoLicense).canUseProAiReview, true);

  let fetchCalls = 0;
  const spyFetch: typeof fetch = async () => {
    fetchCalls += 1;
    throw new Error('No debería invocar red cuando el plan está bloqueado');
  };

  for (const blockedLicense of [null, freeLicense, basicLicense, expiredLicense]) {
    await assert.rejects(
      () =>
        analyzeDocumentBySections(
          {
            docType: 'ensayo',
            sourceFileName: 'borrador.txt',
            extractedText: SAMPLE_TESIS_TEXT,
          },
          {
            license: blockedLicense,
            config: TEST_AI_CONFIG,
            fetchFn: spyFetch,
          }
        ),
      (err: unknown) =>
        err instanceof DocumentReviewError && err.code === 'PRO_REQUIRED'
    );
  }

  assert.equal(fetchCalls, 0);
});

test('parseDocumentReviewResponse: limpia bloques ```json y normaliza estados y correcciones', () => {
  const rawFenced = [
    'Aquí tienes el dictamen solicitado en formato JSON:',
    '```json',
    JSON.stringify({
      overallSummary: 'Borrador bien encaminado con ajustes puntuales en metodología y citas APA 7.',
      detectedSections: [
        {
          sectionTitle: 'Introducción',
          status: 'bien',
          diagnosis: 'Plantea con claridad el problema y contextualiza el estudio.',
          corrections: [],
        },
        {
          sectionTitle: 'Metodología',
          status: 'por_mejorar',
          diagnosis: 'Falta precisar los criterios de exclusión de la muestra.',
          corrections: [
            {
              issue: 'Criterios de muestreo incompletos',
              suggestion: 'Indica rango etario, periodo exacto y criterios de inclusión/exclusión.',
              excerpt: 'Se aplicó un diseño mixto secuencial con encuestas a 180 estudiantes',
            },
          ],
        },
        {
          sectionTitle: 'Discusión',
          status: 'faltante',
          diagnosis: 'No se contrastan los hallazgos con estudios previos del marco teórico.',
          corrections: [
            {
              issue: 'Apartado ausente',
              suggestion: 'Agrega una sección de Discusión comparando tus resultados con Pérez & Lara (2023).',
            },
          ],
        },
      ],
    }),
    '```',
    'Espero que te resulte útil.',
  ].join('\n');

  const parsed = parseDocumentReviewResponse(rawFenced, 'tesis', 'tesis_final.docx', 'mock/model');
  assert.ok(parsed, 'Debe parsear correctamente bloques rodeados de ```json');
  assert.equal(parsed.docType, 'tesis');
  assert.equal(parsed.sourceFileName, 'tesis_final.docx');
  assert.equal(parsed.usedFallback, false);
  assert.equal(parsed.model, 'mock/model');
  assert.equal(parsed.detectedSections.length, 3);
  assert.equal(parsed.detectedSections[0].status, 'bien');
  assert.equal(parsed.detectedSections[1].status, 'por_mejorar');
  assert.equal(parsed.detectedSections[1].corrections[0].resolved, false);
  assert.match(parsed.detectedSections[1].corrections[0].excerpt ?? '', /180 estudiantes/);
  assert.equal(parsed.detectedSections[2].status, 'faltante');

  // Texto libre no JSON debe retornar null
  assert.equal(
    parseDocumentReviewResponse('Tu texto está bien pero mejora las citas.', 'ensayo', 'a.txt'),
    null
  );
});

test('analyzeDocumentBySections: usa aiClient mockeado, maneja fallback seguro, chunking, timeout y errores HTTP', async () => {
  setAiPrivacyConsent(true);
  const premiumLicense = createLicenseStateFromPreset('premium');
  const guidelines: AdvisorGuidelines = {
    rawInstructions: 'Mínimo 1500 palabras, incluir Discusión y Referencias APA 7.',
    wordCountTarget: 1500,
    requiredSections: ['Resumen', 'Introducción', 'Marco teórico', 'Metodología', 'Discusión'],
    tone: 'Académico riguroso',
    citationRules: 'APA 7ª edición',
    keyConstraints: ['Incluir mínimo 5 referencias verificables'],
    analyzedAt: new Date().toISOString(),
  };

  // 1) Respuesta 200 válida envuelta en ```json
  let capturedUrl = '';
  let capturedBody = '';
  const okFetch: typeof fetch = async (input, init) => {
    capturedUrl = String(input);
    capturedBody = String(init?.body ?? '');
    return new Response(
      JSON.stringify({
        model: 'mock/review-model',
        choices: [
          {
            message: {
              content:
                '```json\n{"overallSummary":"Revisión completa.","detectedSections":[{"sectionTitle":"Introducción","status":"bien","diagnosis":"Clara.","corrections":[]},{"sectionTitle":"Discusión","status":"faltante","diagnosis":"No presente.","corrections":[{"issue":"Falta discusión","suggestion":"Añade contraste con autores."}]}]}\n```',
            },
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const okReport = await analyzeDocumentBySections(
    {
      docType: 'tesis',
      sourceFileName: 'tesis_borrador.docx',
      extractedText: SAMPLE_TESIS_TEXT,
      advisorGuidelines: guidelines,
    },
    {
      license: premiumLicense,
      config: TEST_AI_CONFIG,
      fetchFn: okFetch,
    }
  );

  assert.equal(capturedUrl, 'https://mock-ai.local/v1/chat/completions');
  assert.match(capturedBody, /mock\/review-model/);
  assert.match(capturedBody, /APA 7/);
  assert.match(capturedBody, /Discusión/);
  assert.equal(okReport.usedFallback, false);
  assert.equal(okReport.detectedSections.length, 2);
  assert.equal(okReport.detectedSections[1].status, 'faltante');

  // 2) Texto libre malformado del modelo → respaldo seguro local sin lanzar excepción
  const freeTextFetch: typeof fetch = async () =>
    new Response(
      JSON.stringify({
        model: 'mock/review-model',
        choices: [{ message: { content: 'En general tu tesis requiere mejorar la discusión.' } }],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );

  const fallbackReport = await analyzeDocumentBySections(
    {
      docType: 'tesis',
      sourceFileName: 'tesis_borrador.docx',
      extractedText: SAMPLE_TESIS_TEXT,
      advisorGuidelines: guidelines,
    },
    {
      license: premiumLicense,
      config: TEST_AI_CONFIG,
      fetchFn: freeTextFetch,
    }
  );
  assert.equal(fallbackReport.usedFallback, true);
  assert.ok(fallbackReport.detectedSections.length > 0);
  assert.match(fallbackReport.notice ?? '', /respaldo estructural local/i);

  // 3) Chunking inteligente para documentos extensos
  const longText = [
    'Introducción',
    'Palabra de introducción. '.repeat(350),
    'Desarrollo',
    'Argumento extenso con evidencia empírica. '.repeat(450),
    'Conclusiones',
    'Síntesis final y cierre del estudio. '.repeat(300),
  ].join('\n\n');
  const prepared = prepareDocumentTextForReview(longText, 3000);
  assert.equal(prepared.wasTruncated, true);
  assert.ok(prepared.promptText.length <= 3000);
  assert.match(prepared.promptText, /Introducción/);
  assert.match(prepared.promptText, /Conclusiones/);

  // 4) Manejo de timeout
  const timeoutFetch: typeof fetch = async () => {
    const err = new Error('The operation was aborted due to timeout');
    err.name = 'TimeoutError';
    throw err;
  };
  await assert.rejects(
    () =>
      analyzeDocumentBySections(
        {
          docType: 'reporte_apa7',
          sourceFileName: 'reporte.pdf',
          extractedText: SAMPLE_TESIS_TEXT,
        },
        {
          license: createDefaultLicenseState(true),
          config: TEST_AI_CONFIG,
          fetchFn: timeoutFetch,
        }
      ),
    (err: unknown) => err instanceof AiClientError && err.code === 'TIMEOUT'
  );

  // 5) Manejo de error HTTP (429 / 500)
  const httpErrFetch: typeof fetch = async () =>
    new Response('Rate limit exceeded', { status: 429 });
  await assert.rejects(
    () =>
      analyzeDocumentBySections(
        {
          docType: 'ensayo',
          sourceFileName: 'ensayo.md',
          extractedText: SAMPLE_TESIS_TEXT,
        },
        {
          license: premiumLicense,
          config: TEST_AI_CONFIG,
          fetchFn: httpErrFetch,
        }
      ),
    (err: unknown) =>
      err instanceof AiClientError && err.code === 'HTTP_ERROR' && err.status === 429
  );
});

test('documentImporter + extractDocumentFileText: importa .txt/.md/.docx, asigna docType y persiste documentReview', async () => {
  // 1) Extracción desde .md usando helper compartido
  const mdFile = new File([SAMPLE_TESIS_TEXT], 'tesis_alfabetizacion.md', {
    type: 'text/markdown',
  });
  const parsedMd = await extractDocumentFileText(mdFile);
  assert.equal(parsedMd.fileType, 'md');
  assert.equal(parsedMd.sourceFileName, 'tesis_alfabetizacion.md');
  assert.match(parsedMd.extractedText, /Marco teórico/);

  // 2) Extracción desde .docx real generado con buildApa7DocxBytes
  const seedProject = createBlankProject(TEST_PROFILE, 'reporte_apa7');
  seedProject.meta.title = 'Reporte de práctica en laboratorio clínico';
  seedProject.intro.content = 'Objetivo del reporte: validar el protocolo de calibración semanal.';
  seedProject.facets[0].title = 'Actividades y procedimiento';
  seedProject.facets[0].content =
    'Se realizaron doce mediciones seriadas documentando desviaciones y tolerancias.';
  seedProject.conclusion.content =
    'Los resultados confirman estabilidad operativa dentro de los márgenes establecidos.';
  const docxBytes = await buildApa7DocxBytes(seedProject);
  const docxFile = new File([docxBytes], 'reporte_calibracion.docx', {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  const parsedDocx = await extractDocumentFileText(docxFile);
  assert.equal(parsedDocx.fileType, 'docx');
  assert.match(parsedDocx.extractedText, /Reporte de práctica en laboratorio clínico/);
  assert.match(parsedDocx.extractedText, /calibración semanal/);

  // 3) División por encabezados y mapeo a EssayProject respetando docType seleccionado
  const split = splitDocumentIntoSections(parsedMd.extractedText);
  assert.ok(split.sections.length >= 4);

  const importedTesis = mapExtractedDocumentToProject({
    parsedFile: parsedMd,
    docType: 'tesis',
    profile: TEST_PROFILE,
  });

  assert.equal(importedTesis.meta.documentType, 'tesis');
  assert.equal(importedTesis.importedDocument?.sourceFileName, 'tesis_alfabetizacion.md');
  assert.match(importedTesis.meta.title, /alfabetización algorítmica/i);
  assert.ok(importedTesis.intro.content.length > 20);
  assert.ok(importedTesis.facets.length >= 2);
  assert.ok(importedTesis.conclusion.content.length > 20);

  // 4) Persistencia de documentReview (incluyendo correcciones resueltas) al serializar y normalizar
  const localReview = buildLocalDocumentReviewFallback({
    docType: 'tesis',
    sourceFileName: parsedMd.sourceFileName,
    extractedText: parsedMd.extractedText,
  });
  const firstWithCorr = localReview.detectedSections.find((s) => s.corrections.length > 0);
  if (firstWithCorr) {
    firstWithCorr.corrections[0].resolved = true;
  }
  importedTesis.documentReview = localReview;

  const serialized = JSON.stringify(serializeEssaiDocument(importedTesis));
  const reparsed = parseEssaiDocument(serialized);
  const normalized = normalizeProject(reparsed);

  assert.equal(normalized.meta.documentType, 'tesis');
  assert.equal(normalized.importedDocument?.sourceFileName, 'tesis_alfabetizacion.md');
  assert.ok(normalized.documentReview);
  assert.equal(
    normalized.documentReview.detectedSections.length,
    localReview.detectedSections.length
  );
  if (firstWithCorr) {
    const roundTripped = normalized.documentReview.detectedSections.find(
      (s) => s.id === firstWithCorr.id
    );
    assert.equal(roundTripped?.corrections[0].resolved, true);
  }
});
