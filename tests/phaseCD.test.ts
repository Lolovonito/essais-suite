import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createDefaultLicenseState,
  createLicenseStateFromPreset,
  DEMO_MODE,
  PLAN_CATALOG,
  resolveLicensePermissions,
} from '../src/config/planConfig.ts';
import { createBlankProject } from '../src/core/sampleProject.ts';
import {
  analyzeAdvisorGuidelines,
  evaluateOriginalityGuard,
  polishAcademicParagraph,
} from '../src/services/ai/academicAi.ts';
import {
  AI_PRIVACY_CONSENT_STORAGE_KEY,
  AiClientError,
  chatCompletion,
  hasAiPrivacyConsent,
  isAiConfigured,
  resetAiPrivacyConsent,
  setAiPrivacyConsent,
} from '../src/services/ai/aiClient.ts';
import {
  createCommunityRepository,
  formatPublicDocumentApa7,
} from '../src/services/repositories/communityRepository.ts';
import { createIndexedDbLicenseRepository } from '../src/services/repositories/licenseRepository.ts';

test('aiClient: bloquea sin API key, exige consentimiento de privacidad antes de fetch externo, soporta proxy y maneja timeout/HTTP', async () => {
  resetAiPrivacyConsent();

  await assert.rejects(
    () =>
      chatCompletion([{ role: 'user', content: 'Hola' }], {
        config: { baseUrl: 'https://openrouter.ai/api/v1', apiKey: '', model: 'demo-model' },
      }),
    (err: unknown) => err instanceof AiClientError && err.code === 'NO_API_KEY'
  );

  // Sin consentimiento previo ni modal aprobado, NO debe ejecutar fetch externo
  let blockedFetchCalls = 0;
  const spyBlockedFetch = (async () => {
    blockedFetchCalls += 1;
    return new Response('{}', { status: 200 });
  }) as unknown as typeof fetch;

  await assert.rejects(
    () =>
      chatCompletion([{ role: 'user', content: 'Fragmento de prueba' }], {
        config: { baseUrl: 'https://openrouter.ai/api/v1', apiKey: 'sk-test', model: 'nemotron:free' },
        fetchFn: spyBlockedFetch,
      }),
    (err: unknown) => err instanceof AiClientError && err.code === 'PRIVACY_CONSENT_REQUIRED'
  );
  assert.equal(blockedFetchCalls, 0);

  // Si el usuario rechaza en el diálogo de consentimiento, tampoco ejecuta fetch ni persiste aceptación
  const memMap = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => memMap.get(k) ?? null,
    setItem: (k: string, v: string) => {
      memMap.set(k, v);
    },
    removeItem: (k: string) => {
      memMap.delete(k);
    },
  };

  let promptMetaSeen: { providerName: string; isFreeTierModel: boolean } | null = null;
  await assert.rejects(
    () =>
      chatCompletion([{ role: 'user', content: 'Fragmento de prueba' }], {
        config: { baseUrl: 'https://openrouter.ai/api/v1', apiKey: 'sk-test', model: 'nemotron:free' },
        fetchFn: spyBlockedFetch,
        consentStorage: mockStorage,
        requestPrivacyConsent: async (info) => {
          promptMetaSeen = { providerName: info.providerName, isFreeTierModel: info.isFreeTierModel };
          return false;
        },
      }),
    (err: unknown) => err instanceof AiClientError && err.code === 'PRIVACY_CONSENT_REQUIRED'
  );
  assert.equal(blockedFetchCalls, 0);
  assert.deepEqual(promptMetaSeen, { providerName: 'OpenRouter', isFreeTierModel: true });
  assert.equal(hasAiPrivacyConsent(mockStorage), false);

  // Cuando el usuario acepta, persiste en essais_ai_privacy_consent_v1 y permite el envío (incl. proxy sin API key)
  assert.equal(isAiConfigured({ proxyUrl: 'https://proxy.uni.edu/ai/v1', apiKey: '' }), true);
  let proxyUrlCalled = '';
  const okProxyFetch = (async (input: RequestInfo | URL) => {
    proxyUrlCalled = String(input);
    return new Response(
      JSON.stringify({ model: 'proxy-model', choices: [{ message: { content: 'OK' } }] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as unknown as typeof fetch;

  const proxyRes = await chatCompletion([{ role: 'user', content: 'Hola' }], {
    config: { proxyUrl: 'https://proxy.uni.edu/ai/v1', apiKey: '', model: 'proxy-model' },
    fetchFn: okProxyFetch,
    consentStorage: mockStorage,
    requestPrivacyConsent: async () => true,
  });
  assert.equal(proxyRes.content, 'OK');
  assert.equal(proxyUrlCalled, 'https://proxy.uni.edu/ai/v1/chat/completions');
  assert.equal(memMap.get(AI_PRIVACY_CONSENT_STORAGE_KEY), 'accepted');
  assert.equal(hasAiPrivacyConsent(mockStorage), true);

  // Con consentimiento otorgado, valida manejo de timeout y error HTTP
  setAiPrivacyConsent(true);

  const timeoutFetch = (async () => {
    const abortErr = new Error('The operation was aborted due to timeout');
    abortErr.name = 'TimeoutError';
    throw abortErr;
  }) as unknown as typeof fetch;

  await assert.rejects(
    () =>
      chatCompletion([{ role: 'user', content: 'Hola' }], {
        config: { baseUrl: 'https://api.ejemplo.test/v1', apiKey: 'test-key', model: 'nemotron' },
        fetchFn: timeoutFetch,
      }),
    (err: unknown) => err instanceof AiClientError && err.code === 'TIMEOUT'
  );

  const httpErrFetch = (async () =>
    new Response('Rate limit', { status: 429 })) as unknown as typeof fetch;

  await assert.rejects(
    () =>
      chatCompletion([{ role: 'user', content: 'Hola' }], {
        config: { baseUrl: 'https://api.ejemplo.test/v1', apiKey: 'test-key', model: 'nemotron' },
        fetchFn: httpErrFetch,
      }),
    (err: unknown) => err instanceof AiClientError && err.code === 'HTTP_ERROR' && err.status === 429
  );
});

test('academicAi: analiza advisorGuidelines y pule párrafos mediante endpoint OpenAI-compatible mockeado', async () => {
  setAiPrivacyConsent(true);
  let capturedUrl = '';
  const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    capturedUrl = String(input);
    const body = JSON.parse(String(init?.body ?? '{}')) as {
      messages?: Array<{ role: string; content: string }>;
    };
    const isPolish = body.messages?.[0]?.content.includes('editor de estilo');
    const payload = isPolish
      ? JSON.stringify({
          polishedText: 'La lectura sostenida fortalece la memoria crítica en el aula.',
          notes: ['Se eliminaron muletillas genéricas', 'Se mejoró la concisión'],
        })
      : JSON.stringify({
          wordCountTarget: 1500,
          requiredSections: ['Introducción', 'Marco teórico', 'Contraargumento', 'Conclusión'],
          tone: 'Académico crítico',
          citationRules: 'APA 7 con al menos 5 fuentes arbitradas',
          keyConstraints: ['Incluir contraargumento', 'Entregar en doble espacio'],
        });

    return new Response(
      JSON.stringify({
        model: 'nvidia/nemotron-3-nano-30b-a3b:free',
        choices: [{ message: { content: payload } }],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as unknown as typeof fetch;

  const guidelinesRes = await analyzeAdvisorGuidelines(
    'Ensayo de 1500 palabras con marco teórico, contraargumento y 5 fuentes APA 7.',
    {
      config: { baseUrl: 'https://openrouter.ai/api/v1', apiKey: 'sk-test', model: 'nemotron' },
      fetchFn: mockFetch,
    }
  );

  assert.equal(capturedUrl, 'https://openrouter.ai/api/v1/chat/completions');
  assert.equal(guidelinesRes.usedFallback, false);
  assert.equal(guidelinesRes.guidelines.wordCountTarget, 1500);
  assert.ok(guidelinesRes.guidelines.requiredSections.includes('Contraargumento'));
  assert.equal(guidelinesRes.guidelines.tone, 'Académico crítico');

  const polishRes = await polishAcademicParagraph(
    'En el panorama actual, es crucial destacar que leer bien sirve mucho.',
    {
      config: { baseUrl: 'https://openrouter.ai/api/v1', apiKey: 'sk-test', model: 'nemotron' },
      fetchFn: mockFetch,
    }
  );
  assert.ok(polishRes.polishedText.includes('lectura sostenida'));
  assert.ok(polishRes.notes.length >= 1);
});

test('planConfig: valida precios trimestrales con descuento de apertura y matriz de permisos (demo, basic, premium, expired)', () => {
  assert.equal(DEMO_MODE, true);
  assert.equal(PLAN_CATALOG.basic.regularPriceMxn, 200);
  assert.equal(PLAN_CATALOG.basic.effectivePriceMxn, 150);
  assert.equal(PLAN_CATALOG.premium.regularPriceMxn, 350);
  assert.equal(PLAN_CATALOG.premium.effectivePriceMxn, 300);

  const demoPerms = resolveLicensePermissions(createDefaultLicenseState(true));
  assert.equal(demoPerms.canEdit, true);
  assert.equal(demoPerms.canCreate, true);
  assert.equal(demoPerms.canUseAi, true);
  assert.equal(demoPerms.canExport, true);
  assert.equal(demoPerms.isReadOnly, false);

  const basicPerms = resolveLicensePermissions(createLicenseStateFromPreset('basic'));
  assert.equal(basicPerms.canEdit, true);
  assert.equal(basicPerms.canCreate, true);
  assert.equal(basicPerms.canUseAi, false);
  assert.equal(basicPerms.canExport, true);

  const premiumPerms = resolveLicensePermissions(createLicenseStateFromPreset('premium'));
  assert.equal(premiumPerms.canEdit, true);
  assert.equal(premiumPerms.canUseAi, true);
  assert.equal(premiumPerms.canExport, true);

  const expiredPerms = resolveLicensePermissions(createLicenseStateFromPreset('expired'));
  assert.equal(expiredPerms.isReadOnly, true);
  assert.equal(expiredPerms.canEdit, false);
  assert.equal(expiredPerms.canCreate, false);
  assert.equal(expiredPerms.canUseAi, false);
  assert.equal(expiredPerms.canExport, true);
});

test('evaluateOriginalityGuard: detecta estado saludable (<20%), alerta preventiva (20-25%) y advertencia (>25%)', () => {
  const cleanProject = createBlankProject(undefined, 'argumentativo', 'Lectura', '¿Cómo leer?');
  cleanProject.intro.content =
    'Analizar la comprensión lectora en bachillerato implica observar hábitos reales de estudio y silencios compartidos en la biblioteca escolar.';
  cleanProject.facets = [
    {
      id: 'f-clean',
      title: 'Argumento propio',
      kind: 'juicio_propio',
      planNote: '',
      content:
        'Cuando los alumnos anotan preguntas al margen construyen criterios propios sin depender de resúmenes externos.',
      linkedCardIds: [],
      citedSourceIds: [],
      reconnectsToTheme: true,
    },
  ];
  const okGuard = evaluateOriginalityGuard(cleanProject);
  assert.equal(okGuard.level, 'ok');
  assert.ok(okGuard.similarityPercent < 20);

  const heavyQuoteProject = createBlankProject(undefined, 'argumentativo', 'Lectura', '¿Cómo leer?');
  heavyQuoteProject.intro.content = 'Introducción breve al problema.';
  heavyQuoteProject.facets = [
    {
      id: 'f-quote',
      title: 'Cita extensa',
      kind: 'confrontacion_autores',
      planNote: '',
      content:
        'Un estudio señala: «El aprendizaje profundo depende de la atención sostenida, la relectura crítica y el contraste deliberado entre autores relevantes.»',
      linkedCardIds: [],
      citedSourceIds: [],
      reconnectsToTheme: true,
    },
  ];
  const warningGuard = evaluateOriginalityGuard(heavyQuoteProject);
  assert.equal(warningGuard.level, 'warning');
  assert.ok(warningGuard.similarityPercent > 25);
});

test('communityRepository: carga 3 muestras, filtra por tipo/búsqueda, publica, genera APA 7 y guarda reportes', async () => {
  const repo = createCommunityRepository({ useIndexedDb: false });

  const initial = await repo.listPublicDocuments();
  assert.equal(initial.length, 3);

  const onlyResearch = await repo.listPublicDocuments({ documentType: 'investigacion' });
  assert.equal(onlyResearch.length, 1);
  assert.equal(onlyResearch[0].documentType, 'investigacion');

  const searchMatches = await repo.listPublicDocuments({ query: 'bibliotecas' });
  assert.equal(searchMatches.length, 1);
  assert.equal(searchMatches[0].documentType, 'tesina');

  const draft = createBlankProject(
    { name: 'Elena Morales' },
    'argumentativo',
    'Energía solar escolar',
    '¿Es viable la energía solar en escuelas públicas?',
    'tesis'
  );
  draft.meta.title = 'Paneles solares en preparatorias públicas del norte';
  draft.intro.content = 'Esta tesis analiza el retorno energético en tres planteles públicos.';

  const published = await repo.publishDocument(draft, {
    authorDisplayName: 'Elena Morales',
    tags: ['energía solar', 'escuelas'],
  });
  assert.equal(published.documentType, 'tesis');

  const fetched = await repo.getPublicDocument(published.id);
  assert.ok(fetched);
  assert.equal(fetched.title, draft.meta.title);

  const apaRef = formatPublicDocumentApa7(fetched);
  assert.ok(apaRef.includes('Morales, E.'));
  assert.ok(apaRef.includes('[Tesis]'));
  assert.ok(apaRef.includes('Biblioteca Pública de Essais'));

  const rep = await repo.reportDocument(published.id, 'Plagio o autoría dudosa', 'Revisar cita 2');
  assert.equal(rep.documentId, published.id);
  const reports = await repo.listReports();
  assert.equal(reports.length, 1);

  await repo.unpublishDocument(draft.id);
  const afterUnpublish = await repo.getPublicDocument(published.id);
  assert.equal(afterUnpublish, null);
});

test('licenseRepository: en DEMO_MODE inicia siempre en modo demo con acceso absoluto a funciones', async () => {
  const repo = createIndexedDbLicenseRepository();
  const initial = await repo.getLicenseState();
  assert.equal(initial.demoMode, true);
  assert.equal(initial.status, 'demo');
  assert.equal(initial.tier, 'premium');

  const perms = resolveLicensePermissions(initial);
  assert.equal(perms.canEdit, true);
  assert.equal(perms.canCreate, true);
  assert.equal(perms.canUseAi, true);
  assert.equal(perms.canUsePaidDocTypes, true);
  assert.equal(perms.canUploadRubric, true);
  assert.equal(perms.canPublishPublic, true);
  assert.equal(perms.canExport, true);
  assert.equal(perms.isReadOnly, false);
});
