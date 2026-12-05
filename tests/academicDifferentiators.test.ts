import assert from 'node:assert/strict';
import test from 'node:test';

import { Timestamp } from 'firebase/firestore';
import {
  canUseProDefenseSimulator,
  createDefaultLicenseState,
  createLicenseStateFromPreset,
} from '../src/config/planConfig.ts';
import { getSortedBibliography } from '../src/core/apa.ts';
import { parseEssaiDocument, serializeEssaiDocument } from '../src/core/essaiFormat.ts';
import { createBlankProject, createSampleProject, normalizeProject } from '../src/core/sampleProject.ts';
import type { AdvisorGuidelines } from '../src/core/types.ts';
import { AiClientError, setAiPrivacyConsent } from '../src/services/ai/aiClient.ts';
import {
  addDefenseQuestionToChecklist,
  buildDefenseInputFromProject,
  DefenseSimulatorError,
  parseDefenseSimulationResponse,
  simulateDefenseQuestions,
} from '../src/services/ai/defenseSimulatorService.ts';
import {
  buildQuickSourceFromOrphan,
  checkOrphanCitations,
  extractInTextCitationsFromBlock,
} from '../src/services/apa/orphanCitationChecker.ts';
import { buildAuthorshipCertificateHtml } from '../src/services/export/authorshipCertificate.ts';
import {
  buildAuthorshipSummary,
  createInitialAuthorshipMetrics,
  formatDurationHuman,
  recordCardCreated,
  recordRevisionEvent,
  recordSourceConsultation,
  recordStageTime,
} from '../src/services/metrics/authorshipTracker.ts';
import {
  buildFirestoreReviewLinkPayload,
  buildReviewLinkUrl,
  createReviewLinksService,
  generateReviewToken,
  isReviewLinkExpired,
  isValidReviewToken,
  mergeReviewCommentsIntoFeedback,
  MIN_REVIEW_TOKEN_LENGTH,
  normalizeReviewTimestampToIso,
  validateReviewCommentInput,
} from '../src/services/review/reviewLinksService.ts';

const TEST_AI_CONFIG = {
  baseUrl: 'https://mock-ai.local/v1',
  apiKey: 'sk-test-mock-key',
  model: 'mock/defense-model',
};

test('orphanCitationChecker: detecta citas parentéticas y narrativas sin referencia y referencias sin citar', () => {
  const project = createBlankProject(
    { name: 'Elena Vargas', institution: 'Facultad de Ciencias' },
    'argumentativo',
    'Lectura profunda',
    '¿Cómo influye el soporte impreso en la comprensión crítica?',
    'ensayo'
  );

  project.meta.title = 'Lectura profunda en el aula universitaria';
  project.intro.content =
    'Diversos autores subrayan la importancia de la atención sostenida (Wolf, 2018; Gómez & Díaz, 2023, p. 12).';
  project.facets[0].title = 'Contraste empírico';
  project.facets[0].content =
    'Como demuestra Delgado et al. (2018), leer en papel favorece el mapeo espacial. Asimismo, Mendoza (2024) señala brechas en lectura digital. En el año (2024) no hubo cambios.';
  project.conclusion.content =
    'Retomando a Wolf (2018) y a De la Cruz (2022, pp. 44-45), es vital diseñar espacios sin distracciones.';

  project.sources = [
    {
      id: 'src-wolf',
      title: 'Reader, come home',
      authors: [{ given: 'Maryanne', family: 'Wolf' }],
      year: 2018,
      venue: 'HarperCollins',
      sourceType: 'book',
    },
    {
      id: 'src-delgado',
      title: 'Don’t throw away your printed books',
      authors: [
        { given: 'Pablo', family: 'Delgado' },
        { given: 'Cristina', family: 'Vargas' },
        { given: 'Rakefet', family: 'Ackerman' },
      ],
      year: 2018,
      venue: 'Educational Research Review',
      sourceType: 'article',
    },
    {
      id: 'src-uncited',
      title: 'Referencia archivada pero no citada',
      authors: [{ given: 'Sofía', family: 'Ramírez' }],
      year: 2021,
      venue: 'Revista de Pedagogía',
      sourceType: 'article',
    },
  ];

  // Verificar extractor directo sin falsos positivos como "En el año (2024)"
  const facetCites = extractInTextCitationsFromBlock(
    project.facets[0].content,
    project.facets[0].id,
    project.facets[0].title
  );
  assert.equal(facetCites.length, 2);
  assert.equal(facetCites[0].style, 'narrativa');
  assert.equal(facetCites[0].authorText, 'Delgado et al.');
  assert.equal(facetCites[1].authorText, 'Mendoza');

  // Reporte completo
  const report = checkOrphanCitations(project);
  assert.equal(report.isClean, false);
  assert.equal(report.matchedCitationsCount, 3); // Wolf (intro), Delgado et al. (facet), Wolf (conclusion)
  assert.equal(report.missingInBibliography.length, 3); // Gómez & Díaz (2023), Mendoza (2024), De la Cruz (2022)
  assert.equal(report.uncitedReferences.length, 1);
  assert.equal(report.uncitedReferences[0].sourceId, 'src-uncited');

  const missingAuthors = report.missingInBibliography.map((m) => m.authorText);
  assert.ok(missingAuthors.includes('Gómez & Díaz'));
  assert.ok(missingAuthors.includes('Mendoza'));
  assert.ok(missingAuthors.includes('De la Cruz'));

  // Acción rápida: agregar referencia faltante y excluir referencia no citada
  for (const missing of report.missingInBibliography) {
    project.sources.push(
      buildQuickSourceFromOrphan(missing, {
        title: `Estudio de ${missing.authorText}`,
        venue: 'Revista Académica',
      })
    );
  }
  project.excludedBibliographySourceIds = ['src-uncited'];

  const cleanReport = checkOrphanCitations(project);
  assert.equal(cleanReport.isClean, true);
  assert.equal(cleanReport.missingInBibliography.length, 0);
  assert.equal(cleanReport.uncitedReferences.length, 0);
  assert.equal(cleanReport.excludedReferencesCount, 1);

  // Confirmar que getSortedBibliography respeta excludedBibliographySourceIds
  const bibIds = getSortedBibliography(project).map((s) => s.id);
  assert.equal(bibIds.includes('src-uncited'), false);
  assert.equal(bibIds.includes('src-wolf'), true);
});

test('authorshipTracker + authorshipCertificate: acumula métricas por etapa, genera resumen y HTML PDF de 1 página', () => {
  const project = createSampleProject();
  project.meta.documentType = 'tesis';

  let metrics = createInitialAuthorshipMetrics('2026-10-01T10:00:00.000Z');
  metrics = recordStageTime(metrics, 1, 180, { nowIso: '2026-10-01T10:03:00.000Z' });
  metrics = recordStageTime(metrics, 2, 420, { nowIso: '2026-10-01T10:10:00.000Z' });
  // Tope de seguridad por tick (300 s por defecto)
  metrics = recordStageTime(metrics, 6, 9999, { nowIso: '2026-10-01T10:20:00.000Z' });
  metrics = recordStageTime(metrics, 6, 300, { nowIso: '2026-10-01T10:25:00.000Z' });
  metrics = recordStageTime(metrics, 7, 120, { nowIso: '2026-10-01T10:27:00.000Z' });

  metrics = recordSourceConsultation(metrics, 'src-granic-2014');
  metrics = recordSourceConsultation(metrics, 'src-granic-2014');
  metrics = recordSourceConsultation(metrics, 'src-kovess-2016');
  metrics = recordCardCreated(metrics);
  metrics = recordCardCreated(metrics);
  metrics = recordRevisionEvent(metrics);
  metrics = recordRevisionEvent(metrics);

  project.authorshipMetrics = metrics;

  assert.equal(metrics.stageSeconds[1], 180);
  assert.equal(metrics.stageSeconds[2], 300); // clamped to 300
  assert.equal(metrics.stageSeconds[6], 600); // 300 + 300
  assert.equal(metrics.stageSeconds[7], 120);
  assert.equal(metrics.consultedSourceIds.length, 2);
  assert.equal(metrics.sourceConsultationsCount, 3);
  assert.equal(metrics.revisionSessionsCount, 2);

  const summary = buildAuthorshipSummary(project, {
    generatedAt: '2026-10-02T12:00:00.000Z',
  });

  assert.equal(summary.docType, 'tesis');
  assert.equal(summary.totalActiveSeconds, 1200);
  assert.equal(summary.totalActiveFormatted, '20 min');
  assert.equal(summary.stageBreakdown.length, 7);
  assert.equal(summary.consultedSourcesCount, 2);
  assert.equal(summary.cardsExtractedCount, 3); // project.cards has 3 items
  assert.equal(summary.revisionsCount, 2);
  assert.equal(summary.ownVoicePercent + summary.quotedPercent, 100);
  assert.equal(summary.apaCitationStatus.isClean, true);
  assert.match(summary.folioCode, /^ESS-[A-Z0-9]{7}$/);
  assert.equal(formatDurationHuman(3660), '1 h 1 min');

  const html = buildAuthorshipCertificateHtml(project, {
    summary,
    generatedAt: '2026-10-02T12:00:00.000Z',
  });
  assert.match(html, /Registro de Proceso de Autoría Académica/);
  assert.doesNotMatch(html, /Certificado de Proceso de Autoría/);
  assert.match(html, /Resumen orientativo del flujo de trabajo local/i);
  assert.match(html, /FNV-1a es un identificador de trazabilidad interna, no una prueba criptográfica infalsificable/i);
  assert.match(html, /Sofía Ramírez/);
  assert.match(html, /Tesis/);
  assert.match(html, /Desglose de tiempo activo por etapa \(I a VII\)/);
  assert.match(html, /Balance de voz propia y originalidad/);
  assert.match(html, /Estado del verificador de citas APA 7/);
  assert.match(html, new RegExp(summary.folioCode));
});

test('defenseSimulatorService: gating por plan (pro/demo vs free/basic/expired) y parseo seguro de JSON', async () => {
  const freeLicense = createLicenseStateFromPreset('free');
  const basicLicense = createLicenseStateFromPreset('basic');
  const expiredLicense = createLicenseStateFromPreset('expired');
  const premiumLicense = createLicenseStateFromPreset('premium');
  const demoLicense = createDefaultLicenseState(true);

  assert.equal(canUseProDefenseSimulator(null), false);
  assert.equal(canUseProDefenseSimulator(freeLicense), false);
  assert.equal(canUseProDefenseSimulator(basicLicense), false);
  assert.equal(canUseProDefenseSimulator(expiredLicense), false);
  assert.equal(canUseProDefenseSimulator(premiumLicense), true);
  assert.equal(canUseProDefenseSimulator(demoLicense), true);
  assert.equal(canUseProDefenseSimulator(freeLicense, { demoMode: true }), true);

  const project = createSampleProject();
  const input = buildDefenseInputFromProject(project);

  // Bloqueo estricto sin llamadas de red
  let calls = 0;
  const spyFetch: typeof fetch = async () => {
    calls += 1;
    throw new Error('No debe llamar red en planes bloqueados');
  };

  for (const blocked of [null, freeLicense, basicLicense, expiredLicense]) {
    await assert.rejects(
      () =>
        simulateDefenseQuestions(input, {
          license: blocked,
          config: TEST_AI_CONFIG,
          fetchFn: spyFetch,
        }),
      (err: unknown) => err instanceof DefenseSimulatorError && err.code === 'PRO_REQUIRED'
    );
  }
  assert.equal(calls, 0);

  // Parseo seguro con bloque ```json y normalización de categorías
  const fencedJson = [
    'Aquí tienes las preguntas críticas:',
    '```json',
    JSON.stringify({
      questions: [
        {
          category: 'Hueco argumentativo',
          sectionRef: 'Introducción',
          question: '¿Por qué asumes que los juegos cooperativos superan a los deportes presenciales?',
          defenseHint: 'Aclara que propones complementariedad y no sustitución.',
        },
        {
          category: 'Metodología / Evidencia',
          sectionRef: 'Aprender a trabajar en equipo bajo presión',
          question: '¿Cómo justificas el uso de un estudio de 2014 frente a plataformas actuales?',
          defenseHint: 'Complementa Granic et al. (2014) con literatura reciente post-2020.',
        },
        {
          category: 'Defensa oral',
          sectionRef: 'Conclusión',
          question: '¿Qué responderías a un padre preocupado por la adicción a pantallas?',
          defenseHint: 'Retoma el criterio de equilibrio y límites de sueño citado en el desarrollo.',
        },
        {
          category: 'Rúbrica',
          sectionRef: 'Conclusión',
          question: '¿Cumple tu cierre con la extensión y formato exigidos por la asignatura?',
          defenseHint: 'Verifica el conteo de palabras y el estilo APA 7 de tus referencias.',
        },
        {
          category: 'Hueco argumentativo',
          sectionRef: 'Un puente cuando un amigo vive lejos',
          question: '¿Hasta qué punto una anécdota personal permite generalizar a otros jóvenes?',
          defenseHint: 'Enmarca el caso como ejemplo ilustrativo apoyado por evidencia empírica.',
        },
      ],
    }),
    '```',
  ].join('\n');

  const parsed = parseDefenseSimulationResponse(fencedJson, 'ensayo', {
    model: 'mock/defense-model',
    sectionsIndex: input.sectionsIndex,
  });
  assert.ok(parsed);
  assert.equal(parsed.questions.length, 5);
  assert.equal(parsed.questions[0].category, 'Hueco argumentativo');
  assert.equal(parsed.questions[0].blockId, 'intro');
  assert.equal(parsed.questions[1].category, 'Metodología / Evidencia');
  assert.equal(parsed.questions[1].blockId, 'facet-1');
  assert.equal(parsed.questions[2].category, 'Defensa oral');
  assert.equal(parsed.questions[2].blockId, 'conclusion');
  assert.equal(parsed.questions[3].category, 'Rúbrica');

  // Texto libre inválido retorna null
  assert.equal(
    parseDefenseSimulationResponse('Pregunta 1: mejora tu ensayo.', 'ensayo'),
    null
  );

  // Simulación completa con fetch mockeado y rúbrica
  setAiPrivacyConsent(true);
  const guidelines: AdvisorGuidelines = {
    rawInstructions: 'Incluir contraejemplo y mínimo 2 fuentes arbitradas.',
    wordCountTarget: 900,
    requiredSections: ['Introducción', 'Desarrollo', 'Conclusión'],
    tone: 'Académico crítico',
    citationRules: 'APA 7',
    keyConstraints: ['Incluir contraejemplo'],
    updatedAt: new Date().toISOString(),
  };

  let sentBody = '';
  const okFetch: typeof fetch = async (_url, init) => {
    sentBody = String(init?.body ?? '');
    return new Response(
      JSON.stringify({
        model: 'mock/defense-model',
        choices: [{ message: { content: fencedJson } }],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const simReport = await simulateDefenseQuestions(
    { ...input, advisorGuidelines: guidelines },
    { license: premiumLicense, config: TEST_AI_CONFIG, fetchFn: okFetch }
  );
  assert.match(sentBody, /APA 7/);
  assert.equal(simReport.usedFallback, false);
  assert.equal(simReport.questions.length, 5);

  // Fallback seguro ante texto no JSON del modelo
  const badJsonFetch: typeof fetch = async () =>
    new Response(
      JSON.stringify({
        model: 'mock/defense-model',
        choices: [{ message: { content: 'Texto sin estructura JSON.' } }],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  const fallbackSim = await simulateDefenseQuestions(input, {
    license: demoLicense,
    config: TEST_AI_CONFIG,
    fetchFn: badJsonFetch,
  });
  assert.equal(fallbackSim.usedFallback, true);
  assert.ok(fallbackSim.questions.length >= 5 && fallbackSim.questions.length <= 8);

  // Error HTTP propaga AiClientError
  const errFetch: typeof fetch = async () => new Response('Unavailable', { status: 503 });
  await assert.rejects(
    () =>
      simulateDefenseQuestions(input, {
        license: premiumLicense,
        config: TEST_AI_CONFIG,
        fetchFn: errFetch,
      }),
    (err: unknown) => err instanceof AiClientError && err.code === 'HTTP_ERROR' && err.status === 503
  );

  // Guardar pregunta en checklist de Etapa VII sin duplicados
  const withTask = addDefenseQuestionToChecklist([], simReport.questions[0]);
  assert.equal(withTask.length, 1);
  assert.equal(withTask[0].source, 'defense_simulator');
  assert.equal(withTask[0].resolved, false);
  const deduped = addDefenseQuestionToChecklist(withTask, simReport.questions[0]);
  assert.equal(deduped.length, 1);
});

test('reviewLinks: token seguro >= 32 chars, validación de comentarios, revocación y sincronización al checklist', async () => {
  // 1) Token criptográficamente seguro >= 32 caracteres y único
  const t1 = generateReviewToken();
  const t2 = generateReviewToken();
  assert.ok(t1.length >= MIN_REVIEW_TOKEN_LENGTH);
  assert.ok(isValidReviewToken(t1));
  assert.notEqual(t1, t2);
  assert.equal(isValidReviewToken('token-corto'), false);
  assert.equal(isValidReviewToken('invalid/chars/inside/token/1234567890123456'), false);

  // 2) Validación de comentarios (default "Asesor" y límites)
  const validDefaultName = validateReviewCommentInput({
    sectionId: 'intro',
    authorName: '   ',
    body: 'Precisa la pregunta de investigación al cierre de la introducción.',
  });
  assert.equal(validDefaultName.ok, true);
  assert.equal(validDefaultName.value?.authorName, 'Asesor');

  const emptyBody = validateReviewCommentInput({
    sectionId: 'intro',
    authorName: 'Dra. Luna',
    body: ' ',
  });
  assert.equal(emptyBody.ok, false);

  const tooLongBody = validateReviewCommentInput({
    sectionId: 'intro',
    authorName: 'Dra. Luna',
    body: 'a'.repeat(2001),
  });
  assert.equal(tooLongBody.ok, false);

  // 3) Flujo completo en servicio local/mockeado (sin Firestore ni IndexedDB)
  const service = createReviewLinksService({ useFirestore: false, useIndexedDb: false });
  const project = createSampleProject();

  const { snapshot, meta } = await service.createReviewLink(project, { ownerId: 'uid-autor-1' });
  assert.ok(meta.token.length >= 32);
  assert.equal(meta.isActive, true);
  assert.equal(meta.storageMode, 'local');
  assert.match(buildReviewLinkUrl(meta.token, 'https://essais-estudio.web.app/'), /#\/revision\//);

  const loaded = await service.getReviewLink(meta.token);
  assert.ok(loaded);
  assert.equal(loaded.title, project.meta.title);
  assert.equal(loaded.sections.length, project.facets.length + 2);

  // Asesor deja comentario sin autenticación
  const receivedEvents: number[] = [];
  const unsub = service.subscribeReviewComments(
    meta.token,
    (list) => {
      receivedEvents.push(list.length);
    },
    { storageMode: 'local' }
  );

  const cmt = await service.addReviewComment(
    meta.token,
    {
      sectionId: 'facet-1',
      authorName: 'Prof. Marco Vega',
      body: 'Conviene agregar un estudio publicado después de 2020 para respaldar este punto.',
    },
    { storageMode: 'local' }
  );
  assert.equal(cmt.resolved, false);
  assert.equal(cmt.authorName, 'Prof. Marco Vega');
  assert.ok(receivedEvents.includes(1));

  // Sincronizar comentarios al checklist preservando ítems previos del simulador
  const existingChecklist = [
    {
      id: 'defense-1',
      paragraphRef: 'Conclusión · Defensa oral',
      blockId: 'conclusion',
      observation: 'Pregunta previa del simulador',
      suggestion: 'Pista previa',
      resolved: false,
      source: 'defense_simulator' as const,
    },
  ];
  const merged = mergeReviewCommentsIntoFeedback(
    existingChecklist,
    [cmt],
    snapshot.sections.map((s) => ({ id: s.id, title: s.title }))
  );
  assert.equal(merged.length, 2);
  assert.equal(merged[0].source, 'review_link');
  assert.equal(merged[0].reviewCommentId, cmt.id);
  assert.equal(merged[0].blockId, 'facet-1');
  assert.match(merged[0].paragraphRef, /Prof\. Marco Vega/);
  assert.equal(merged[1].id, 'defense-1');

  // Autor marca resuelto
  await service.setReviewCommentResolved(meta.token, cmt.id, true, { storageMode: 'local' });
  const updatedComments = await service.listReviewComments(meta.token, { storageMode: 'local' });
  assert.equal(updatedComments[0].resolved, true);

  // Revocar enlace impide nuevos comentarios
  await service.revokeReviewLink(meta.token, { storageMode: 'local' });
  const afterRevoke = await service.getReviewLink(meta.token);
  assert.equal(afterRevoke?.isActive, false);
  await assert.rejects(
    () =>
      service.addReviewComment(
        meta.token,
        { sectionId: 'intro', body: 'Intento tras revocación' },
        { storageMode: 'local' }
      ),
    /ya no está activo/i
  );

  unsub();

  // 3.5) Payload Firestore usa Timestamp real para validar `request.time < resource.data.expiresAt`
  const firestorePayload = buildFirestoreReviewLinkPayload(snapshot);
  assert.ok(firestorePayload.expiresAt instanceof Timestamp);
  assert.equal(
    normalizeReviewTimestampToIso(firestorePayload.expiresAt),
    snapshot.expiresAt
  );
  assert.equal(isReviewLinkExpired({ expiresAt: firestorePayload.expiresAt }, Date.now()), false);
  assert.equal(
    isReviewLinkExpired(
      { expiresAt: Timestamp.fromDate(new Date('2020-01-01T00:00:00.000Z')) },
      Date.now()
    ),
    true
  );

  // 4) Persistencia .essai round-trip de nuevos campos
  project.excludedBibliographySourceIds = ['src-kovess-2016'];
  project.reviewLink = { ...meta, isActive: false };
  project.authorshipMetrics = recordStageTime(createInitialAuthorshipMetrics(), 3, 90);
  const roundTripped = normalizeProject(
    parseEssaiDocument(JSON.stringify(serializeEssaiDocument(project)))
  );
  assert.deepEqual(roundTripped.excludedBibliographySourceIds, ['src-kovess-2016']);
  assert.equal(roundTripped.reviewLink?.token, meta.token);
  assert.equal(roundTripped.authorshipMetrics?.stageSeconds[3], 90);
});
