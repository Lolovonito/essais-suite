import assert from 'node:assert/strict';
import test from 'node:test';
import {
  analyzeEmbedCapability,
  buildGoogleDocsPdfViewerUrl,
  isLikelyPdfUrl,
} from '../src/core/academicSearch.ts';
import {
  formatApaReference,
  formatAuthorsInText,
  formatNarrativeCitation,
  getSortedBibliography,
} from '../src/core/apa.ts';
import { evaluateEssayDiagnostics } from '../src/core/diagnostics.ts';
import { buildApa7DocxBytes, buildApa7DocxFromEssai } from '../src/core/docxBuilder.ts';
import {
  AUTH_MAX_ESSAYS,
  buildEssaiRenderModel,
  ESSAI_LAYOUT_SPEC,
  GUEST_MAX_ESSAYS,
  mergeProjectLibraries,
  parseEssaiDocument,
  serializeEssaiDocument,
} from '../src/core/essaiFormat.ts';
import { buildEssaiPrintHtml } from '../src/core/exportApa.ts';
import {
  cloneExampleProject,
  createBlankProject,
  createSampleProject,
  CURIOSITY_REALMS,
  getExampleCatalog,
  getStarterTopicBatch,
  getTwelveHourRecommendations,
  normalizeProject,
  TOTAL_CURIOSITY_TOPICS,
} from '../src/core/sampleProject.ts';
import { insertAtCursor } from '../src/core/writingToolkit.ts';

test('APA 7: formatea autores en texto (1, 2 y 3+ autores)', () => {
  assert.equal(formatAuthorsInText([{ given: 'Ana', family: 'López' }]), 'López');
  assert.equal(
    formatAuthorsInText([
      { given: 'Ana', family: 'López' },
      { given: 'Luis', family: 'Pérez' },
    ]),
    'López y Pérez'
  );
  assert.equal(
    formatAuthorsInText([
      { given: 'A.', family: 'Granic' },
      { given: 'B.', family: 'Lobel' },
      { given: 'C.', family: 'Engels' },
    ]),
    'Granic et al.'
  );
});

test('APA 7: distingue artículo, libro y enciclopedia en referencias y ordena alfabéticamente', () => {
  const sample = createSampleProject();
  const bib = getSortedBibliography(sample);
  assert.equal(bib.length, 2);
  assert.equal(bib[0].authors[0].family, 'Granic');
  assert.equal(bib[1].authors[0].family, 'Kovess-Masfety');

  const encRef = formatApaReference({
    id: 'w1',
    title: 'Michel de Montaigne',
    authors: [{ given: '', family: 'Colaboradores de Wikipedia' }],
    year: 2026,
    venue: 'Wikipedia',
    sourceType: 'encyclopedia',
    openAccessUrl: 'https://es.wikipedia.org/wiki/Michel_de_Montaigne',
  });
  assert.equal(encRef.venueItalic, 'En Wikipedia.');
  assert.equal(
    formatNarrativeCitation(
      {
        id: 'b1',
        title: 'Libro',
        authors: [{ given: 'Liliana', family: 'Weinberg' }],
        year: 2014,
        venue: 'UNAM',
        sourceType: 'book',
      },
      'p. 61'
    ),
    'Weinberg (2014, p. 61)'
  );
});

test('Diagnóstico determinista: calcula readinessPercent, voz propia y alertas', () => {
  const sample = createSampleProject();
  const report = evaluateEssayDiagnostics(sample);
  assert.equal(report.ownVoicePercent, 100);
  assert.ok(report.readinessPercent >= 85);

  const blank = createBlankProject();
  const blankReport = evaluateEssayDiagnostics(blank);
  assert.ok(blankReport.readinessPercent <= 15);
  assert.ok(blankReport.items.some((i) => i.id === 'need-question'));
});

test('insertAtCursor inserta conectores y citas respetando espacios', () => {
  const res = insertAtCursor('Hola mundo.', 'sin embargo,', 4, 4);
  assert.equal(res.nextText, 'Hola sin embargo, mundo.');
  assert.ok(res.nextCursor > 4);
});

test('buildApa7DocxBytes genera un paquete ZIP/OOXML válido con sangría francesa APA 7', () => {
  const sample = createSampleProject();
  const bytes = buildApa7DocxBytes(sample);
  // Firma ZIP PK\x03\x04
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  assert.equal(bytes[2], 0x03);
  assert.equal(bytes[3], 0x04);

  const text = new TextDecoder().decode(bytes);
  assert.ok(text.includes('word/document.xml'));
  assert.ok(text.includes('word/styles.xml'));
  assert.ok(text.includes('w:hanging="720"'));
});

test('normalizeProject preserva proyectos parciales antiguos sin fallar', () => {
  const norm = normalizeProject({ meta: { title: 'Prueba' } as never });
  assert.equal(norm.meta.title, 'Prueba');
  assert.ok(norm.facets.length >= 1);
});

test('analyzeEmbedCapability clasifica PDFs, HTTP inseguro y editoriales que bloquean iframes', () => {
  assert.equal(analyzeEmbedCapability('https://doi.org/10.1007/s00127-016-1179-6'), 'blocked_by_publisher');
  assert.equal(analyzeEmbedCapability('https://www.scielo.org.mx/scielo.php?pid=123'), 'blocked_by_publisher');
  assert.equal(analyzeEmbedCapability('http://repositorio.edu/articulo.pdf'), 'blocked_by_publisher');
  assert.equal(analyzeEmbedCapability('https://gredos.usal.es/bitstream/10366/56630/1/doc.pdf'), 'pdf_direct');
  assert.equal(isLikelyPdfUrl('https://arxiv.org/pdf/2401.00001'), true);
  assert.ok(buildGoogleDocsPdfViewerUrl('https://example.org/a.pdf').includes('docs.google.com/gview'));
});

test('Formato .essai: serializa, compacta figuras SVG sin PNG redundante y parsea .essai y legacy', () => {
  const sample = createSampleProject();
  sample.figures = [
    {
      id: 'fig-1',
      number: 1,
      title: 'Mapa lógico',
      note: 'Elaboración propia.',
      mermaidCode: 'flowchart LR\nA-->B',
      svgMarkup: '<svg><text>A</text></svg>',
      pngDataUrl: 'data:image/png;base64,AAAA',
      createdAt: '2026-12-02T00:00:00.000Z',
    },
    {
      id: 'fig-2',
      number: 2,
      title: 'Fotografía comprimida',
      note: 'Fuente propia.',
      mermaidCode: '',
      pngDataUrl: 'data:image/webp;base64,BBBB',
      createdAt: '2026-12-02T00:00:00.000Z',
    },
  ];

  const doc = serializeEssaiDocument(sample);
  assert.equal(doc.format, 'essai');
  assert.equal(doc.schemaVersion, 1);
  assert.equal(doc.project.figures?.[0].pngDataUrl, undefined);
  assert.equal(doc.project.figures?.[0].svgMarkup, '<svg><text>A</text></svg>');
  assert.equal(doc.project.figures?.[1].pngDataUrl, 'data:image/webp;base64,BBBB');

  const parsedEssai = parseEssaiDocument(JSON.stringify(doc));
  assert.equal(parsedEssai.id, sample.id);
  assert.equal(parsedEssai.meta.title, sample.meta.title);

  // Retrocompatibilidad con .essais.json directo
  const parsedLegacy = parseEssaiDocument(JSON.stringify(sample));
  assert.equal(parsedLegacy.id, sample.id);
});

test('Cuotas y fusión nube/local: respeta límites 2 (invitado) y 10 (autenticado) y conserva versión más reciente', () => {
  assert.equal(GUEST_MAX_ESSAYS, 2);
  assert.equal(AUTH_MAX_ESSAYS, 10);

  const mk = (id: string, title: string, updatedAt: string) => {
    const p = createBlankProject();
    p.id = id;
    p.meta.title = title;
    p.updatedAt = updatedAt;
    return p;
  };

  const remote = [
    mk('e1', 'Versión nube vieja', '2026-12-01T10:00:00.000Z'),
    mk('e2', 'Solo nube', '2026-12-02T10:00:00.000Z'),
  ];
  const local = [
    mk('e1', 'Versión local nueva', '2026-12-02T12:00:00.000Z'),
    mk('e3', 'Solo local', '2026-12-01T08:00:00.000Z'),
  ];

  const merged2 = mergeProjectLibraries(remote, local, GUEST_MAX_ESSAYS);
  assert.equal(merged2.length, 2);
  assert.equal(merged2[0].id, 'e1');
  assert.equal(merged2[0].meta.title, 'Versión local nueva');
  assert.equal(merged2[1].id, 'e2');

  const merged10 = mergeProjectLibraries(remote, local, AUTH_MAX_ESSAYS);
  assert.equal(merged10.length, 3);
});

test('Paridad 1:1 .essai → PDF HTML y Word (.docx): misma página Carta, fuente, colores, márgenes y figuras', async () => {
  const sample = createSampleProject();
  const doc = serializeEssaiDocument(sample);

  assert.equal(doc.layout.pageSize, 'letter');
  assert.equal(doc.layout.widthIn, 8.5);
  assert.equal(doc.layout.heightIn, 11);
  assert.equal(doc.layout.fontFamily, 'Times New Roman');
  assert.equal(doc.layout.fontSizePt, 12);
  assert.equal(doc.layout.lineHeight, 2);
  assert.equal(doc.layout.colors.link, ESSAI_LAYOUT_SPEC.colors.link);

  const model = buildEssaiRenderModel(doc);
  assert.ok(model.coverLines.length >= 4);
  assert.ok(model.paragraphs.length >= 4);
  assert.equal(model.references.length, 2);

  const printHtml = buildEssaiPrintHtml(doc);
  assert.ok(printHtml.includes('size: 8.5in 11in;'));
  assert.ok(printHtml.includes('margin: 1in 1in 1in 1in;'));
  assert.ok(printHtml.includes("'Times New Roman'"));
  assert.ok(printHtml.includes('font-size: 12pt;'));
  assert.ok(printHtml.includes('line-height: 2;'));
  assert.ok(printHtml.includes('max-width: 5.625in;'));
  assert.ok(printHtml.includes(`color: ${ESSAI_LAYOUT_SPEC.colors.link};`));
  assert.ok(printHtml.includes('print-color-adjust: exact;'));
  assert.ok(printHtml.includes(model.fullTitle));

  const docxBytes = await buildApa7DocxFromEssai(doc);
  assert.equal(docxBytes[0], 0x50);
  assert.equal(docxBytes[1], 0x4b);
  assert.ok(docxBytes.length > 4000);
});

test('Recomendaciones cada 12 h: ofrece 240 temas únicos en 8 salas y permite refrescar al instante', () => {
  const totalTopics = CURIOSITY_REALMS.reduce((acc, r) => acc + r.articles.length, 0);
  assert.equal(CURIOSITY_REALMS.length, 8);
  assert.equal(totalTopics, 240);
  assert.equal(TOTAL_CURIOSITY_TOPICS, 240);

  const uniqueTitles = new Set(CURIOSITY_REALMS.flatMap((r) => r.articles.map((a) => a.title)));
  assert.equal(uniqueTitles.size, 240);

  const t0 = Date.UTC(2026, 11, 2, 2, 0, 0);
  const tSameSlot = Date.UTC(2026, 11, 2, 10, 30, 0);
  const tNextSlot = Date.UTC(2026, 11, 2, 14, 0, 0);

  const r1 = getTwelveHourRecommendations(t0, 4);
  const r2 = getTwelveHourRecommendations(tSameSlot, 4);
  const r3 = getTwelveHourRecommendations(tNextSlot, 4);
  const rInstant = getTwelveHourRecommendations(t0, 4, 1);

  assert.equal(r1.items.length, 4);
  assert.equal(new Set(r1.items.map((i) => i.realmId)).size, 4);
  assert.deepEqual(
    r1.items.map((i) => i.article.title),
    r2.items.map((i) => i.article.title)
  );
  assert.notDeepEqual(
    r1.items.map((i) => i.article.title),
    r3.items.map((i) => i.article.title)
  );
  assert.notDeepEqual(
    r1.items.map((i) => i.article.title),
    rInstant.items.map((i) => i.article.title)
  );

  const batchA = getStarterTopicBatch(6, 0);
  const batchB = getStarterTopicBatch(6, 1);
  assert.equal(batchA.length, 6);
  assert.equal(batchB.length, 6);
  assert.notDeepEqual(
    batchA.map((i) => i.article.title),
    batchB.map((i) => i.article.title)
  );

  const scoped = getStarterTopicBatch(4, 2, 'ciencia');
  assert.equal(scoped.length, 4);
  assert.ok(scoped.every((i) => i.realmId === 'ciencia'));
});

test('DocumentKind, ejemplos clonables y persistencia .essai de campos académicos (rúbrica, asesor, visibilidad)', () => {
  const catalog = getExampleCatalog();
  assert.ok(catalog.length >= 1);

  const cloned = cloneExampleProject(catalog[0].project, { name: 'Sofía Mendoza', institution: 'UNAM' });
  assert.notEqual(cloned.id, catalog[0].project.id);
  assert.equal(cloned.meta.author, 'Sofía Mendoza');
  assert.equal(cloned.meta.institution, 'UNAM');
  assert.equal(cloned.visibility, 'private');

  const thesis = createBlankProject(
    { name: 'Sofía Mendoza' },
    'argumentativo',
    'Hidrógeno verde',
    '¿Es viable en transporte pesado?',
    'tesis'
  );
  thesis.advisorGuidelines = {
    rawText: 'Entregar 3000 palabras con marco metodológico APA 7.',
    wordCountTarget: 3000,
    requiredSections: ['Introducción', 'Metodología', 'Conclusión'],
    tone: 'Académico riguroso',
    citationRules: 'APA 7',
    keyConstraints: ['Mínimo 5 fuentes arbitradas'],
    updatedAt: '2026-12-03T00:00:00.000Z',
  };
  thesis.advisorFeedback = [
    {
      id: 'fb-1',
      text: 'Precisar unidad de análisis en capítulo II',
      resolved: false,
      createdAt: '2026-12-03T00:00:00.000Z',
    },
  ];
  thesis.visibility = 'public';
  thesis.tags = ['energía', 'tesis'];

  const serialized = serializeEssaiDocument(thesis);
  const parsed = parseEssaiDocument(JSON.stringify(serialized));
  assert.equal(parsed.meta.documentType, 'tesis');
  assert.equal(parsed.advisorGuidelines?.wordCountTarget, 3000);
  assert.equal(parsed.advisorFeedback?.length, 1);
  assert.equal(parsed.visibility, 'public');
  assert.deepEqual(parsed.tags, ['energía', 'tesis']);
});
