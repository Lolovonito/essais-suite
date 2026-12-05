import assert from 'node:assert/strict';
import test from 'node:test';
import { Timestamp } from 'firebase/firestore';

import { buildApa7DocxFromEssai } from '../src/core/docxBuilder.ts';
import {
  applyManualDraftToProject,
  enterManualDraftMode,
  exitManualDraftMode,
  hasActiveManualDraft,
} from '../src/core/editorTools.ts';
import {
  buildEssaiRenderModel,
  parseEssaiDocument,
  serializeEssaiDocument,
} from '../src/core/essaiFormat.ts';
import { buildEssaiPrintHtml } from '../src/core/exportApa.ts';
import {
  createBlankProject,
  createSampleProject,
  normalizeProject,
} from '../src/core/sampleProject.ts';
import {
  appendVersionSnapshot,
  MAX_VERSION_HISTORY,
  RESTORE_BACKUP_LABEL,
  restoreProjectVersion,
} from '../src/core/versionHistory.ts';
import {
  analyzeAdvisorGuidelines,
  polishAcademicParagraph,
} from '../src/services/ai/academicAi.ts';
import {
  AiClientError,
  chatCompletion,
  isAiConfigured,
  resetAiClientConfig,
  resolveAiRoute,
  saveAiClientConfig,
  type AiConsentStorageLike,
} from '../src/services/ai/aiClient.ts';
import { checkOrphanCitations } from '../src/services/apa/orphanCitationChecker.ts';
import { runVoiceAudit } from '../src/services/auditor/voiceAuditor.ts';
import { extractDocumentFileText } from '../src/services/files/rubricFileParser.ts';
import {
  buildFirestoreReviewLinkPayload,
  buildReviewLinkSnapshot,
} from '../src/services/review/reviewLinksService.ts';

function createMemoryStorage(): AiConsentStorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };
}

test('Etapa VI -> VII: cambios del editor manual se reflejan íntegros en buildEssaiRenderModel, auditoría, citas huérfanas, PDF y .docx', async () => {
  const base = createSampleProject();
  base.meta.documentType = 'tesis';

  // Activar editor manual y editar directamente con subtítulo, párrafos de salto simple y cita nueva
  const inManual = enterManualDraftMode(base);
  assert.equal(hasActiveManualDraft(inManual), true);

  const manualText = [
    '## Marco crítico revisado manualmente',
    'En el panorama actual, el editor manual conserva cada frase exacta sin reordenar ni truncar.',
    'Además, como advierten Granic et al. (2014) y también sugiere Mendoza (2025), la práctica deliberada importa.',
    '> Cita extensa en bloque editada en escritura libre para validar su maquetación APA 7.',
  ].join('\n');

  const edited = applyManualDraftToProject(inManual, manualText);
  assert.equal(edited.composeMode, 'free');
  assert.equal(edited.manualDraft, manualText);

  // 1. Persistencia ida y vuelta en .essai + buildEssaiRenderModel
  const essaiDoc = serializeEssaiDocument(edited);
  const reloaded = parseEssaiDocument(JSON.stringify(essaiDoc));
  assert.equal(reloaded.manualDraft, manualText);
  assert.equal(reloaded.composeMode, 'free');

  const model = buildEssaiRenderModel(serializeEssaiDocument(reloaded));
  assert.equal(model.paragraphs.length, 4);
  assert.equal(model.paragraphs[0].isHeading, true);
  assert.equal(model.paragraphs[0].text, 'Marco crítico revisado manualmente');
  assert.ok(model.paragraphs[1].text.includes('editor manual conserva cada frase exacta'));
  assert.ok(model.paragraphs[2].text.includes('Granic et al. (2014)'));
  assert.ok(model.paragraphs[2].text.includes('Mendoza (2025)'));
  assert.equal(model.paragraphs[3].isBlockQuote, true);
  assert.ok(model.paragraphs[3].text.includes('Cita extensa en bloque'));

  // Bibliografía APA 7 detecta la cita del editor manual
  assert.ok(model.references.some((r) => r.authorsAndYear.includes('Granic')));

  // 2. Auditor de voz lee exactamente el editor manual
  const voiceReport = runVoiceAudit(reloaded);
  assert.ok(voiceReport.cliches.some((c) => c.phrase === 'en el panorama actual'));
  assert.ok(voiceReport.totalWords >= 35);

  // 3. Verificador de citas huérfanas detecta Mendoza (2025) sin referencia y Granic (2014) conciliada
  const orphanReport = checkOrphanCitations(reloaded);
  assert.ok(
    orphanReport.missingInBibliography.some(
      (m) => m.authorText.includes('Mendoza') && m.year === 2025
    )
  );
  assert.ok(orphanReport.matchedCitationsCount >= 1);

  // 4. Exportación PDF HTML y Word (.docx) reflejan íntegro el texto editado
  const pdfHtml = buildEssaiPrintHtml(serializeEssaiDocument(reloaded));
  assert.ok(pdfHtml.includes('Marco crítico revisado manualmente'));
  assert.ok(pdfHtml.includes('editor manual conserva cada frase exacta'));
  assert.ok(pdfHtml.includes('Mendoza (2025)'));

  const docxBytes = await buildApa7DocxFromEssai(serializeEssaiDocument(reloaded));
  const docxFile = new File([docxBytes], 'manual-sync.docx', {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  const extracted = await extractDocumentFileText(docxFile);
  assert.ok(extracted.extractedText.includes('Marco crítico revisado manualmente'));
  assert.ok(extracted.extractedText.includes('editor manual conserva cada frase exacta'));
  assert.ok(extracted.extractedText.includes('Mendoza (2025)'));

  // 5. Volver a modo guiado hace flush y limpia manualDraft para evitar desfase
  const backToGuided = exitManualDraftMode(edited);
  assert.equal(backToGuided.composeMode, 'guided');
  assert.equal(backToGuided.manualDraft, undefined);
  assert.ok(backToGuided.intro.content.includes('Marco crítico revisado manualmente'));
});

test('Historial de versiones: crea instantáneas, respeta tope de 15 y respalda automáticamente antes de restaurar', () => {
  let project = createBlankProject(undefined, 'argumentativo', 'Ética', '¿Cómo decidir?');
  project.intro.content = 'Borrador versión inicial con cinco palabras.';
  project.facets[0].title = 'Argumento principal';
  project.facets[0].content = 'Contenido base del primer argumento.';
  project.conclusion.content = 'Cierre inicial.';

  const savedIds: string[] = [];
  for (let i = 1; i <= 18; i += 1) {
    project = {
      ...project,
      intro: { ...project.intro, content: `Versión número ${i} del manuscrito.` },
    };
    const ts = new Date(Date.UTC(2026, 11, 5, 10, i, 0));
    const res = appendVersionSnapshot(project, `Guardado #${i}`, ts);
    project = res.project;
    savedIds.push(res.entry.id);
  }

  // Tope estricto de 15 versiones más recientes
  assert.equal(MAX_VERSION_HISTORY, 15);
  assert.equal(project.versionHistory?.length, 15);
  assert.equal(project.versionHistory?.[0].label, 'Guardado #18');
  assert.equal(project.versionHistory?.[14].label, 'Guardado #4');
  assert.equal(
    project.versionHistory?.some((v) => v.label === 'Guardado #1'),
    false
  );

  // Editar estado actual (sin guardar aún) + pasar a editor manual, luego restaurar versión #10
  project = applyManualDraftToProject(
    project,
    'Texto reciente que no quiero perder antes de restaurar.'
  );
  const targetVersion = project.versionHistory?.find((v) => v.label === 'Guardado #10');
  assert.ok(targetVersion);

  const restoredResult = restoreProjectVersion(
    project,
    targetVersion.id,
    new Date(Date.UTC(2026, 11, 5, 11, 0, 0))
  );
  assert.ok(restoredResult);

  const restored = restoredResult.project;
  // El documento quedó exactamente en el estado de Guardado #10
  assert.equal(restored.intro.content, 'Versión número 10 del manuscrito.');
  assert.equal(restored.composeMode, 'guided');
  assert.equal(restored.manualDraft, undefined);

  // Se creó respaldo automático del estado anterior antes de sobrescribir, respetando el tope de 15
  assert.equal(restored.versionHistory?.length, 15);
  assert.equal(restored.versionHistory?.[0].label, RESTORE_BACKUP_LABEL);
  assert.equal(
    restored.versionHistory?.[0].snapshot.manualDraft,
    'Texto reciente que no quiero perder antes de restaurar.'
  );

  // El usuario puede volver adelante restaurando el respaldo automático recién creado
  const forward = restoreProjectVersion(
    restored,
    restoredResult.backup.id,
    new Date(Date.UTC(2026, 11, 5, 11, 1, 0))
  );
  assert.ok(forward);
  assert.equal(forward.project.composeMode, 'free');
  assert.equal(
    forward.project.manualDraft,
    'Texto reciente que no quiero perder antes de restaurar.'
  );

  // normalizeProject también impone el límite de 15 versiones en proyectos cargados
  const oversized = {
    ...restored,
    versionHistory: [...(restored.versionHistory ?? []), ...(restored.versionHistory ?? [])],
  };
  const normalized = normalizeProject(oversized);
  assert.equal(normalized.versionHistory?.length, 15);
});

test('aiClient prioridad estricta: BYOK > VITE_AI_PROXY_URL (sin Authorization) > respaldo local determinista', async () => {
  const configStorage = createMemoryStorage();
  const consentStorage = createMemoryStorage();
  const proxyUrl = 'https://proxy.essais-seguro.test/v1';

  // 1) Con BYOK guardado en localStorage + proxy presente -> gana BYOK y envía Authorization
  saveAiClientConfig(
    {
      baseUrl: 'https://api.openai.com/v1',
      apiKey: 'sk-user-byok-secret',
      model: 'gpt-4o-mini',
    },
    configStorage
  );

  const byokRoute = resolveAiRoute(undefined, { configStorage, envProxyUrl: proxyUrl });
  assert.equal(byokRoute.mode, 'byok');
  assert.equal(byokRoute.baseUrl, 'https://api.openai.com/v1');
  assert.equal(byokRoute.attachAuthHeader, true);
  assert.equal(isAiConfigured(undefined, { configStorage, envProxyUrl: proxyUrl }), true);

  let capturedByokUrl = '';
  let capturedByokHeaders: Record<string, string> = {};
  const byokFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    capturedByokUrl = String(input);
    capturedByokHeaders = (init?.headers ?? {}) as Record<string, string>;
    return new Response(
      JSON.stringify({ model: 'gpt-4o-mini', choices: [{ message: { content: 'BYOK OK' } }] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as unknown as typeof fetch;

  const byokRes = await chatCompletion([{ role: 'user', content: 'Hola BYOK' }], {
    configStorage,
    envProxyUrl: proxyUrl,
    fetchFn: byokFetch,
    consentStorage,
    requestPrivacyConsent: async () => true,
  });
  assert.equal(byokRes.content, 'BYOK OK');
  assert.equal(capturedByokUrl, 'https://api.openai.com/v1/chat/completions');
  assert.equal(capturedByokHeaders.Authorization, 'Bearer sk-user-byok-secret');

  // 2) Al restablecer BYOK con VITE_AI_PROXY_URL presente -> usa Proxy SIN header Authorization
  resetAiClientConfig(configStorage);

  const proxyRoute = resolveAiRoute(undefined, { configStorage, envProxyUrl: proxyUrl });
  assert.equal(proxyRoute.mode, 'proxy');
  assert.equal(proxyRoute.baseUrl, proxyUrl);
  assert.equal(proxyRoute.apiKey, '');
  assert.equal(proxyRoute.attachAuthHeader, false);
  assert.equal(isAiConfigured(undefined, { configStorage, envProxyUrl: proxyUrl }), true);

  let capturedProxyUrl = '';
  let capturedProxyHeaders: Record<string, string> = {};
  const proxyFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    capturedProxyUrl = String(input);
    capturedProxyHeaders = (init?.headers ?? {}) as Record<string, string>;
    return new Response(
      JSON.stringify({ model: 'proxy-default', choices: [{ message: { content: 'PROXY OK' } }] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as unknown as typeof fetch;

  const proxyRes = await chatCompletion([{ role: 'user', content: 'Hola Proxy' }], {
    configStorage,
    envProxyUrl: proxyUrl,
    fetchFn: proxyFetch,
    consentStorage,
  });
  assert.equal(proxyRes.content, 'PROXY OK');
  assert.equal(capturedProxyUrl, 'https://proxy.essais-seguro.test/v1/chat/completions');
  assert.equal('Authorization' in capturedProxyHeaders, false);
  assert.equal(capturedProxyHeaders.Authorization, undefined);

  // 3) Sin BYOK ni proxy -> modo local_fallback, isAiConfigured=false y degradación limpia sin fallar
  const fallbackRoute = resolveAiRoute(undefined, { configStorage, envProxyUrl: '' });
  assert.equal(fallbackRoute.mode, 'local_fallback');
  assert.equal(fallbackRoute.attachAuthHeader, false);
  assert.equal(isAiConfigured(undefined, { configStorage, envProxyUrl: '' }), false);

  await assert.rejects(
    () =>
      chatCompletion([{ role: 'user', content: 'Hola local' }], {
        configStorage,
        envProxyUrl: '',
        consentStorage,
      }),
    (err: unknown) => err instanceof AiClientError && err.code === 'NO_API_KEY'
  );

  // Servicio de alto nivel degrada limpiamente a heurística local determinista sin lanzar error
  const localGuidelines = await analyzeAdvisorGuidelines(
    'Ensayo de 1200 palabras con introducción, metodología, conclusión y citas APA 7.',
    { config: { apiKey: '', proxyUrl: '' } }
  );
  assert.equal(localGuidelines.usedFallback, true);
  assert.equal(localGuidelines.guidelines.wordCountTarget, 1200);

  // Mensaje de pulido sin IA apunta a Ajustes → Proveedor de IA (Opcional)
  await assert.rejects(
    () =>
      polishAcademicParagraph('Párrafo de prueba para validar mensaje.', {
        config: { apiKey: '', proxyUrl: '' },
      }),
    (err: unknown) =>
      err instanceof AiClientError &&
      err.code === 'NO_API_KEY' &&
      err.message.includes('Ajustes → Proveedor de IA (Opcional)')
  );
});

test('Modo manual con múltiples encabezados ##/### intercalados: paridad secuencial 1:1 en modelo, PDF HTML, .docx y reviewLinks', async () => {
  const base = createBlankProject(undefined, 'argumentativo', 'IA y criterio', '¿Cómo preservar criterio?', 'tesis');
  base.meta.title = 'Criterio profesional frente a la IA generativa';

  const interleavedManual = [
    '## Primera sección: Planteamiento',
    'Párrafo uno explica el problema central en el aula contemporánea.',
    '### Subapartado 1.1: Evidencia empírica',
    'Párrafo dos detalla el contraste metodológico entre fuentes primarias.',
    '## Segunda sección: Conclusiones',
    'Párrafo tres sintetiza el criterio profesional del autor.',
  ].join('\n');

  const edited = applyManualDraftToProject(enterManualDraftMode(base), interleavedManual);
  const doc = serializeEssaiDocument(edited);
  const model = buildEssaiRenderModel(doc);

  const expectedSequence = [
    'Primera sección: Planteamiento',
    'Párrafo uno explica el problema central en el aula contemporánea.',
    'Subapartado 1.1: Evidencia empírica',
    'Párrafo dos detalla el contraste metodológico entre fuentes primarias.',
    'Segunda sección: Conclusiones',
    'Párrafo tres sintetiza el criterio profesional del autor.',
  ];

  // 1. Orden exacto en buildEssaiRenderModel
  assert.deepEqual(
    model.paragraphs.map((p) => p.text),
    expectedSequence
  );
  assert.equal(model.paragraphs[0].isHeading, true);
  assert.equal(model.paragraphs[0].headingLevel, 1);
  assert.equal(model.paragraphs[2].isHeading, true);
  assert.equal(model.paragraphs[2].headingLevel, 2);
  assert.equal(model.paragraphs[4].isHeading, true);
  assert.equal(model.paragraphs[4].headingLevel, 1);

  // 2. Orden estrictamente creciente en HTML de impresión/PDF (no agrupa encabezados arriba)
  const printHtml = buildEssaiPrintHtml(doc);
  let lastHtmlPos = -1;
  for (const snippet of expectedSequence) {
    const pos = printHtml.indexOf(snippet);
    assert.ok(pos > lastHtmlPos, `HTML PDF rompió orden secuencial en: ${snippet}`);
    lastHtmlPos = pos;
  }

  // 3. Orden estrictamente creciente en Word (.docx)
  const docxBytes = await buildApa7DocxFromEssai(doc);
  const docxFile = new File([docxBytes], 'manual-headings-order.docx', {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  const extracted = await extractDocumentFileText(docxFile);
  let lastDocxPos = -1;
  for (const snippet of expectedSequence) {
    const pos = extracted.extractedText.indexOf(snippet);
    assert.ok(pos > lastDocxPos, `Word .docx rompió orden secuencial en: ${snippet}`);
    lastDocxPos = pos;
  }

  // 4. Enlace de revisión en modo manual genera apartados desde manualDraft y expiresAt como Firestore Timestamp
  const reviewSnap = buildReviewLinkSnapshot(edited, 'uid-autor-test', {
    storageMode: 'firestore',
  });
  assert.equal(reviewSnap.sections.length, 3);
  assert.equal(reviewSnap.sections[0].title, 'Primera sección: Planteamiento');
  assert.ok(reviewSnap.sections[0].content.includes('Párrafo uno'));
  assert.equal(reviewSnap.sections[1].title, 'Subapartado 1.1: Evidencia empírica');
  assert.ok(reviewSnap.sections[1].content.includes('Párrafo dos'));
  assert.equal(reviewSnap.sections[2].title, 'Segunda sección: Conclusiones');
  assert.ok(reviewSnap.sections[2].content.includes('Párrafo tres'));

  const fsPayload = buildFirestoreReviewLinkPayload(reviewSnap);
  assert.ok(fsPayload.expiresAt instanceof Timestamp);
  assert.ok(fsPayload.expiresAt.toMillis() > Date.now());
});
