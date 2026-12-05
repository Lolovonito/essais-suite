import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getAdjacentStage,
  getDefaultStageForWorkflowMode,
  getVisibleStageIds,
  normalizeWorkflowMode,
  resolveStageForWorkflowMode,
} from '../src/config/workflowMode.ts';
import { buildApa7DocxBytes, buildApa7DocxFromEssai } from '../src/core/docxBuilder.ts';
import {
  buildEssaiRenderModel,
  parseEssaiDocument,
  serializeEssaiDocument,
} from '../src/core/essaiFormat.ts';
import { buildEssaiPrintHtml } from '../src/core/exportApa.ts';
import { groupFiguresByAnchor, normalizeFigureLayout } from '../src/core/figureLayout.ts';
import {
  resolveDocumentCover,
  validateInstitutionalCover,
} from '../src/core/institutionalCover.ts';
import {
  createBlankProject,
  createSampleProject,
  normalizeProject,
} from '../src/core/sampleProject.ts';
import type { UserProfile } from '../src/core/types.ts';
import {
  detectAndParseBibliography,
  exportToBibTeX,
  exportToRIS,
  mergeImportedSources,
  parseBibTeX,
  parseRIS,
} from '../src/services/apa/bibliographyExchange.ts';
import {
  buildCommandCatalog,
  filterCommands,
  fuzzyScoreCommand,
  normalizeCommandSearchText,
} from '../src/services/commands/commandPaletteEngine.ts';
import { extractDocumentFileText } from '../src/services/files/rubricFileParser.ts';

// 1x1 valid PNG data URL for institutional crest tests
const TINY_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

test('workflowMode: etapas visibles en guided vs fast, navegación adyacente y conservación de datos al alternar', () => {
  assert.equal(normalizeWorkflowMode(undefined), 'guided');
  assert.equal(normalizeWorkflowMode('fast'), 'fast');
  assert.deepEqual(getVisibleStageIds('guided'), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(getVisibleStageIds('fast'), [2, 6, 7]);
  assert.equal(getDefaultStageForWorkflowMode('guided'), 1);
  assert.equal(getDefaultStageForWorkflowMode('fast'), 6);

  assert.equal(resolveStageForWorkflowMode(1, 'fast'), 2);
  assert.equal(resolveStageForWorkflowMode(3, 'fast'), 6);
  assert.equal(resolveStageForWorkflowMode(4, 'fast'), 6);
  assert.equal(resolveStageForWorkflowMode(5, 'fast'), 6);
  assert.equal(resolveStageForWorkflowMode(7, 'fast'), 7);

  assert.equal(getAdjacentStage(2, 1, 'fast'), 6);
  assert.equal(getAdjacentStage(6, 1, 'fast'), 7);
  assert.equal(getAdjacentStage(6, -1, 'fast'), 2);
  assert.equal(getAdjacentStage(2, -1, 'fast'), null);
  assert.equal(getAdjacentStage(7, 1, 'fast'), null);

  // Alternar entre guided y fast preserva intactos etapa1, etapa3, cards y facets
  const project = createSampleProject();
  project.workflowMode = 'fast';
  const serialized = JSON.stringify(serializeEssaiDocument(project));
  const roundTripped = normalizeProject(parseEssaiDocument(serialized));

  assert.equal(roundTripped.workflowMode, 'fast');
  assert.equal(roundTripped.etapa1.initialProblem, project.etapa1.initialProblem);
  assert.equal(roundTripped.etapa3.personalPosture, project.etapa3.personalPosture);
  assert.equal(roundTripped.cards.length, project.cards.length);
  assert.equal(roundTripped.facets.length, project.facets.length);

  roundTripped.workflowMode = 'guided';
  const backToGuided = normalizeProject(
    parseEssaiDocument(JSON.stringify(serializeEssaiDocument(roundTripped)))
  );
  assert.equal(backToGuided.workflowMode, 'guided');
  assert.equal(backToGuided.etapa1.generalTopic, project.etapa1.generalTopic);
  assert.equal(backToGuided.etapa3.refinedProblem, project.etapa3.refinedProblem);
});

test('bibliographyExchange: parseo, exportación ida y vuelta .bib y .ris con múltiples autores, acentos LaTeX y deduplicación por DOI', () => {
  const sampleBib = `
    % Exportado desde Zotero
    @article{garcia2024lectura,
      author = {Garc{\\'i}a M{\\'a}rquez, Jos{\\'e} and P{\\'e}rez-L{\\'o}pez, Mar{\\'i}a and {Organizaci{\\'o}n de Estados Iberoamericanos}},
      title = {{Lectura cr{\\'i}tica y pensamiento acad{\\'e}mico en la educaci{\\'o}n superior}},
      journal = {Revista Iberoamericana de Educaci{\\'o}n},
      year = {2024},
      volume = {92},
      number = {2},
      pages = {14--32},
      doi = {10.1234/rie.2024.092},
      url = {https://ejemplo.org/rie-92}
    }

    @book{nunez2022escritura,
      author = {Nu{\\~n}ez, Ana Luc{\\'i}a},
      title = {Manual de redacci{\\'o}n cient{\\'i}fica},
      publisher = {Fondo de Cultura Econ{\\'o}mica},
      year = {2022}
    }
  `;

  const parsedBib = parseBibTeX(sampleBib);
  assert.equal(parsedBib.length, 2);
  assert.equal(parsedBib[0].authors.length, 3);
  assert.equal(parsedBib[0].authors[0].family, 'García Márquez');
  assert.equal(parsedBib[0].authors[0].given, 'José');
  assert.equal(parsedBib[0].authors[1].family, 'Pérez-López');
  assert.equal(parsedBib[0].authors[2].family, 'Organización de Estados Iberoamericanos');
  assert.equal(parsedBib[0].year, 2024);
  assert.equal(parsedBib[0].volume, '92');
  assert.equal(parsedBib[0].issue, '2');
  assert.equal(parsedBib[0].pages, '14–32');
  assert.equal(parsedBib[0].doi, 'https://doi.org/10.1234/rie.2024.092');
  assert.equal(parsedBib[0].sourceType, 'article');
  assert.equal(parsedBib[1].authors[0].family, 'Nuñez');
  assert.equal(parsedBib[1].sourceType, 'book');

  // Round-trip BibTeX export -> parseBibTeX
  const exportedBib = exportToBibTeX(parsedBib);
  assert.match(exportedBib, /@article\{/);
  assert.match(exportedBib, /@book\{/);
  const reparsedBib = parseBibTeX(exportedBib);
  assert.equal(reparsedBib.length, 2);
  assert.equal(reparsedBib[0].title, parsedBib[0].title);
  assert.equal(reparsedBib[0].doi, parsedBib[0].doi);
  assert.equal(reparsedBib[1].sourceType, 'book');

  // Parseo RIS (Zotero / Mendeley) con duplicado por DOI y 1 entrada nueva
  const sampleRis = [
    'TY  - JOUR',
    'TI  - Lectura crítica duplicada con mismo DOI',
    'AU  - García Márquez, José',
    'PY  - 2024/05/01',
    'JO  - Revista Iberoamericana de Educación',
    'DO  - https://doi.org/10.1234/rie.2024.092',
    'ER  - ',
    '',
    'TY  - BOOK',
    'TI  - Metodología de la investigación cualitativa',
    'AU  - Hernández Sampieri, Roberto',
    'AU  - Mendoza Torres, Christian Paulina',
    'PY  - 2023',
    'PB  - McGraw-Hill',
    'SP  - 1',
    'EP  - 420',
    'UR  - https://ejemplo.org/metodologia',
    'ER  - ',
  ].join('\n');

  const detectedRis = detectAndParseBibliography(sampleRis, 'biblioteca.ris');
  assert.equal(detectedRis.format, 'ris');
  assert.equal(detectedRis.sources.length, 2);
  assert.equal(detectedRis.sources[1].authors.length, 2);
  assert.equal(detectedRis.sources[1].pages, '1-420');
  assert.equal(detectedRis.sources[1].sourceType, 'book');

  // Deduplicación por DOI al fusionar RIS contra las fuentes ya parseadas de BibTeX
  const merged = mergeImportedSources(parsedBib, detectedRis.sources);
  assert.equal(merged.added.length, 1);
  assert.equal(merged.skippedDuplicates, 1);
  assert.equal(merged.merged.length, 3);

  // Round-trip RIS export -> parseRIS
  const exportedRis = exportToRIS(merged.merged);
  assert.match(exportedRis, /^TY  - /m);
  assert.match(exportedRis, /^ER  - /m);
  const reparsedRis = parseRIS(exportedRis);
  assert.equal(reparsedRis.length, 3);
  assert.equal(reparsedRis.some((s) => s.title.includes('Metodología de la investigación')), true);
});

test('Perfil institucional: valida portada, inyecta escudo y datos en modelo, PDF HTML y .docx con sobrescrituras', async () => {
  const validCheck = validateInstitutionalCover({
    institution: 'Universidad Nacional Autónoma de México',
    facultyOrCareer: 'Facultad de Ciencias Políticas y Sociales',
    studentName: 'Sofía Ramírez Morales',
    studentId: '318045912',
    group: 'Grupo 604 · 6.º semestre',
    advisorName: 'Dra. Beatriz Mendoza',
    subject: 'Seminario de Investigación',
    logoDataUrl: TINY_PNG_DATA_URL,
    logoWidth: 180,
    logoHeight: 180,
  });
  assert.equal(validCheck.valid, true);
  assert.equal(validCheck.hasAnyData, true);

  // Rechaza dimensiones o formato inválido
  const invalidCheck = validateInstitutionalCover({
    logoDataUrl: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=',
    logoWidth: 500,
  });
  assert.equal(invalidCheck.valid, false);
  assert.ok(invalidCheck.errors.length >= 2);

  const profile: UserProfile = {
    name: 'Sofía Ramírez Morales',
    institution: 'Universidad Nacional Autónoma de México',
    course: 'Seminario de Investigación',
    instructor: 'Dra. Beatriz Mendoza',
    institutionalCover: {
      institution: 'Universidad Nacional Autónoma de México',
      facultyOrCareer: 'Facultad de Ciencias Políticas y Sociales',
      studentName: 'Sofía Ramírez Morales',
      studentId: '318045912',
      group: 'Grupo 604 · 6.º semestre',
      advisorName: 'Dra. Beatriz Mendoza',
      subject: 'Seminario de Investigación',
      logoDataUrl: TINY_PNG_DATA_URL,
      logoWidth: 120,
      logoHeight: 120,
    },
  };

  const project = createBlankProject(profile, 'argumentativo', 'Lectura', '¿Por qué leer?', 'tesis');
  project.meta.title = 'Estrategias de lectura crítica en posgrado';
  // Sobrescribir puntualmente asignatura y docente para este documento
  project.meta.course = 'Seminario de Titulación II';
  project.meta.instructor = 'Dr. Carlos Andrade';
  project.meta.useInstitutionalCover = true;
  project.intro.content = 'Introducción breve para verificar exportación completa.';
  project.conclusion.content = 'Conclusión breve del documento.';

  const resolved = resolveDocumentCover(project, profile);
  assert.equal(resolved.enabled, true);
  assert.equal(resolved.logoDataUrl, TINY_PNG_DATA_URL);
  assert.ok(resolved.coverLines.some((l) => l.includes('Matrícula: 318045912')));
  assert.ok(
    resolved.coverLines.some(
      (l) =>
        l.includes('Facultad de Ciencias Políticas y Sociales') &&
        l.includes('Universidad Nacional Autónoma de México')
    )
  );
  assert.ok(resolved.coverLines.some((l) => l.includes('Seminario de Titulación II')));
  assert.ok(resolved.coverLines.some((l) => l.includes('Dr. Carlos Andrade')));

  assert.equal(resolved.headerLines[0], 'Universidad Nacional Autónoma de México');
  assert.equal(resolved.headerLines[1], 'Facultad de Ciencias Políticas y Sociales');
  assert.equal(resolved.metaEntries.some((m) => m.label === 'Alumno(a)' && m.value === 'Sofía Ramírez Morales'), true);
  assert.equal(resolved.metaEntries.some((m) => m.label === 'Matrícula' && m.value === '318045912'), true);
  assert.equal(resolved.metaEntries.some((m) => m.label === 'Asignatura' && m.value === 'Seminario de Titulación II'), true);
  assert.equal(resolved.metaEntries.some((m) => m.label === 'Grupo' && m.value === 'Grupo 604 · 6.º semestre'), true);
  assert.equal(resolved.metaEntries.some((m) => m.label === 'Docente / Asesor' && m.value === 'Dr. Carlos Andrade'), true);

  const doc = serializeEssaiDocument(project);
  const model = buildEssaiRenderModel(doc, { institutionalProfile: profile });
  assert.equal(model.usesInstitutionalCover, true);
  assert.equal(model.coverLogoDataUrl, TINY_PNG_DATA_URL);
  assert.deepEqual(model.coverHeaderLines, [
    'Universidad Nacional Autónoma de México',
    'Facultad de Ciencias Políticas y Sociales',
  ]);
  assert.ok(model.coverDateLine && model.coverDateLine.length > 0);

  // PDF HTML incluye escudo, zonas estructuradas y matrícula
  const printHtml = buildEssaiPrintHtml(doc, { institutionalProfile: profile });
  assert.match(printHtml, /class="cover-logo"/);
  assert.match(printHtml, /class="cover-institution">Universidad Nacional Autónoma de México</);
  assert.match(printHtml, /class="cover-zone-meta"/);
  assert.match(printHtml, /<strong>Matrícula:<\/strong>\s*318045912/);
  assert.match(printHtml, /Dr\. Carlos Andrade/);
  assert.match(printHtml, /class="cover-date"/);

  // Word (.docx) vía docx library + fallback OOXML incluye bloque de portada institucional
  const docxBytes = await buildApa7DocxFromEssai(doc, { institutionalProfile: profile });
  assert.ok(docxBytes.byteLength > 1000);
  const docxFile = new File([docxBytes], 'tesis-institucional.docx', {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  const extracted = await extractDocumentFileText(docxFile);
  assert.match(extracted.extractedText, /Matrícula: 318045912/);
  assert.match(extracted.extractedText, /Facultad de Ciencias Políticas y Sociales/);
  assert.match(extracted.extractedText, /Seminario de Titulación II/);
  assert.match(extracted.extractedText, /Dr\. Carlos Andrade/);

  // Fallback síncrono también inyecta portada institucional
  const fallbackBytes = buildApa7DocxBytes(project, { institutionalProfile: profile });
  assert.ok(fallbackBytes.byteLength > 500);
});

test('CommandPalette engine: búsqueda fuzzy insensible a tildes y filtrado contextual según workflowMode y proyecto activo', () => {
  assert.equal(normalizeCommandSearchText('Revisión Rápida Huérfanas'), 'revision rapida huerfanas');

  const fastProject = createSampleProject();
  fastProject.workflowMode = 'fast';

  // 1) Contexto con proyecto en Modo Rápido: solo etapas II, VI y VII + acciones de estudio
  const fastCatalog = buildCommandCatalog({
    viewMode: 'studio',
    activeProject: fastProject,
    projects: [fastProject],
    theme: 'cielo',
    focusWriteMode: false,
  });

  const stageIds = fastCatalog
    .filter((c) => c.id.startsWith('stage-'))
    .map((c) => c.stageId);
  assert.deepEqual(stageIds, [2, 6, 7]);
  assert.ok(fastCatalog.some((c) => c.id === 'studio-insert-cite'));
  assert.ok(fastCatalog.some((c) => c.id === 'studio-import-bib'));
  assert.ok(fastCatalog.some((c) => c.id === 'studio-orphan-citations'));
  assert.ok(fastCatalog.some((c) => c.id === 'studio-export-docx'));
  assert.ok(fastCatalog.some((c) => c.id === 'global-toggle-workflow'));

  // 2) Búsqueda insensible a tildes ("huerfanas", "cliches", "rapido")
  const orphanMatches = filterCommands(fastCatalog, 'huerfanas');
  assert.equal(orphanMatches[0]?.id, 'studio-orphan-citations');

  const voiceMatches = filterCommands(fastCatalog, 'cliches');
  assert.equal(voiceMatches[0]?.id, 'studio-voice-audit');

  const bibMatches = filterCommands(fastCatalog, 'zotero');
  assert.equal(bibMatches[0]?.id, 'studio-import-bib');

  // Fuzzy subsequence: "expw" -> Exportar a Word (.docx APA 7)
  const fuzzyDocx = filterCommands(fastCatalog, 'expw');
  assert.ok(fuzzyDocx.some((c) => c.id === 'studio-export-docx'));
  assert.ok(
    fuzzyScoreCommand('revision', {
      label: 'Revisión y entrega APA 7',
      group: 'Navegación rápida',
      keywords: [],
    }) > 0
  );

  // 3) Contexto sin proyectos abiertos: oculta acciones de estudio y mantiene acciones globales + navegación
  const emptyCatalog = buildCommandCatalog({
    viewMode: 'hub',
    activeProject: null,
    projects: [],
    theme: 'nocturno',
  });
  assert.equal(emptyCatalog.some((c) => c.group === 'Acciones de estudio'), false);
  assert.equal(emptyCatalog.some((c) => c.id === 'nav-planes'), false);
  assert.equal(emptyCatalog.some((c) => c.id === 'global-new-work'), true);
  assert.equal(emptyCatalog.some((c) => c.id === 'global-upload-doc'), true);
  assert.equal(emptyCatalog.some((c) => c.id === 'global-toggle-theme'), true);
});

test('Figuras en hoja: persistencia de distribución (.essai), anclaje y exportación 1:1 HTML/.docx', async () => {
  const project = createSampleProject();
  const targetFacet = project.facets[0];
  project.figures = [
    {
      id: 'fig-layout-1',
      number: 1,
      title: 'Modelo de interacción cooperativa',
      note: 'Elaboración propia.',
      mermaidCode: '',
      pngDataUrl: TINY_PNG_DATA_URL,
      width: 240,
      height: 180,
      layout: 'float-right',
      widthPercent: 50,
      anchorBlockId: targetFacet.id,
      framed: true,
      createdAt: '2026-12-05T00:00:00.000Z',
    },
    {
      id: 'fig-layout-2',
      number: 2,
      title: 'Distribución de tiempos de juego',
      note: 'Datos de muestra.',
      mermaidCode: '',
      pngDataUrl: TINY_PNG_DATA_URL,
      width: 300,
      height: 200,
      layout: 'left',
      widthPercent: 35,
      anchorBlockId: 'facet-inexistente',
      framed: false,
      createdAt: '2026-12-05T00:00:00.000Z',
    },
  ];

  // Round-trip .essai conserva layout, widthPercent, anchorBlockId y framed
  const doc = serializeEssaiDocument(project);
  const parsed = parseEssaiDocument(JSON.stringify(doc));
  assert.equal(parsed.figures?.[0]?.layout, 'float-right');
  assert.equal(parsed.figures?.[0]?.widthPercent, 50);
  assert.equal(parsed.figures?.[0]?.anchorBlockId, targetFacet.id);
  assert.equal(parsed.figures?.[0]?.framed, true);

  // Normalización evita ancho 100% cuando está en modo flotante
  assert.equal(
    normalizeFigureLayout({
      ...project.figures[0],
      widthPercent: 100,
    }).widthPercent,
    50
  );

  // Anclaje inexistente cae al final ('end')
  const validBlocks = new Set(['intro', ...parsed.facets.map((f) => f.id), 'conclusion']);
  const grouped = groupFiguresByAnchor(parsed.figures ?? [], validBlocks);
  assert.equal(grouped.get(targetFacet.id)?.[0]?.id, 'fig-layout-1');
  assert.equal(grouped.get('end')?.[0]?.id, 'fig-layout-2');

  // PDF HTML respeta clases de distribución, ancho, marco e intercalado en la sección anclada
  const printHtml = buildEssaiPrintHtml(doc);
  assert.match(printHtml, /is-layout-float-right is-framed" style="--fig-w: 50%;"/);
  assert.match(printHtml, /is-layout-left" style="--fig-w: 35%;"/);
  const fig1Pos = printHtml.indexOf('Modelo de interacción cooperativa');
  const facet1BodyPos = printHtml.indexOf('A diferencia de ver televisión');
  const concPos = printHtml.indexOf('Al mirar este tema desde distintos ángulos');
  assert.ok(fig1Pos > 0 && facet1BodyPos > fig1Pos);
  assert.ok(concPos > fig1Pos);

  // Word (.docx) empaqueta ambas figuras con texto completo
  const docxBytes = await buildApa7DocxFromEssai(doc);
  assert.ok(docxBytes.byteLength > 1000);
  const docxFile = new File([docxBytes], 'ensayo-figuras.docx', {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  const extracted = await extractDocumentFileText(docxFile);
  assert.match(extracted.extractedText, /Modelo de interacción cooperativa/);
  assert.match(extracted.extractedText, /Distribución de tiempos de juego/);
});
