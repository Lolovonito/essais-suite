import test from 'node:test';
import assert from 'node:assert/strict';

import { createBlankProject } from '../src/core/sampleProject.ts';
import { detectAiCliches } from '../src/services/auditor/clicheDetector.ts';
import { analyzeBurstiness } from '../src/services/auditor/burstinessAnalyzer.ts';
import { checkPlagiarismAndCitations } from '../src/services/auditor/plagiarismChecker.ts';
import { runVoiceAudit } from '../src/services/auditor/voiceAuditor.ts';
import {
  generateComparisonTableFromProject,
  generateEssayMermaid,
} from '../src/services/diagrams/mermaidGenerator.ts';

test('detectAiCliches identifies common Spanish LLM clichés and skips clean prose', () => {
  const blocks = [
    {
      blockId: 'intro',
      blockLabel: 'Inicio',
      content:
        'En el panorama actual, es crucial destacar que el aprendizaje colaborativo desempeña un papel fundamental en última instancia.',
    },
    {
      blockId: 'facet-1',
      blockLabel: 'Párrafo 1',
      content:
        'Cuando observamos cómo estudian los grupos de secundaria, la discusión directa mejora la comprensión lectora.',
    },
  ];

  const found = detectAiCliches(blocks);
  assert.ok(found.length >= 4, `Expected >=4 clichés, got ${found.length}`);
  assert.ok(found.some((m) => m.phrase.includes('panorama actual')));
  assert.ok(found.some((m) => m.phrase.includes('crucial destacar')));
  assert.ok(found.some((m) => m.phrase.includes('papel fundamental')));
  assert.equal(found.filter((m) => m.blockId === 'facet-1').length, 0);
});

test('analyzeBurstiness flags monotonous paragraphs and accepts varied rhythm', () => {
  const monotonous =
    'El estudio analiza la lectura digital en jóvenes. El trabajo observa la atención durante veinte minutos. El texto mide el recuerdo tras una pausa.';
  const varied =
    'Leer en papel cambia el ritmo. Cuando sostenemos un libro abierto sin notificaciones ni pestañas paralelas, nuestra memoria reconstruye ideas enteras con mayor serenidad y precisión. ¿No vale la pena defender ese silencio?';

  const result = analyzeBurstiness([
    { blockId: 'b1', blockLabel: 'Bloque monótono', content: monotonous },
    { blockId: 'b2', blockLabel: 'Bloque variado', content: varied },
  ]);

  assert.equal(result.length, 2);
  assert.equal(result[0].isMonotonous, true);
  assert.ok(result[0].advice);
  assert.equal(result[1].isMonotonous, false);
  assert.equal(result[1].advice, null);
});

test('plagiarismChecker distinguishes unquoted literal copy from properly cited APA quotes', () => {
  const project = createBlankProject('Lectura crítica');
  project.sources = [
    {
      id: 'src-1',
      title: 'Lectura profunda en el aula',
      authors: [{ family: 'Martínez', given: 'Lucía' }],
      year: '2024',
      venue: 'Revista de Pedagogía',
      abstract: 'La lectura sostenida sin interrupciones digitales fortalece la memoria argumentativa del estudiantado.',
      sourceType: 'article',
    },
  ];

  const unquoted = checkPlagiarismAndCitations(
    [
      {
        blockId: 'f1',
        blockLabel: 'Párrafo 1',
        content:
          'Sabemos que la lectura sostenida sin interrupciones digitales fortalece la memoria argumentativa del estudiantado en secundaria.',
      },
    ],
    project.sources,
    project.cards
  );

  assert.equal(unquoted.length, 1);
  assert.equal(unquoted[0].status, 'possible_copy');

  const quotedWithApa = checkPlagiarismAndCitations(
    [
      {
        blockId: 'f1',
        blockLabel: 'Párrafo 1',
        content:
          'Según Martínez (2024), «la lectura sostenida sin interrupciones digitales fortalece la memoria argumentativa» en el aula.',
      },
    ],
    project.sources,
    project.cards
  );

  assert.equal(quotedWithApa.length, 1);
  assert.equal(quotedWithApa[0].status, 'valid_quote');
});

test('runVoiceAudit flags >20% quoted text with soft alert', () => {
  const project = createBlankProject('Videojuegos y atención');
  project.intro.content =
    'Analizar cómo influyen los videojuegos cooperativos en el estudio universitario requiere distinguir entretenimiento de hábito formativo.';
  project.facets = [
    {
      id: 'f1',
      title: 'Cita extensa',
      kind: 'confrontacion_autores',
      planNote: '',
      content:
        'Un estudio reciente indica lo siguiente: «El entrenamiento atencional sostenido mejora notablemente la coordinación visomotora adolescente cuando existe retroalimentación estructurada y descansos frecuentes en el aula escolar contemporánea.» Con esto podemos contrastar el uso excesivo sin guía.',
      linkedCardIds: [],
      citedSourceIds: [],
      reconnectsToTheme: true,
    },
  ];

  const report = runVoiceAudit(project);
  assert.ok(report.totalWords >= 40);
  assert.ok(report.quotedPercent > 20);
  assert.ok(report.alerts.some((a) => a.includes('20%')));
});

test('diagram and APA 7 table generators produce deterministic structured output', () => {
  const project = createBlankProject('Impacto de la lectura');
  project.etapa3.refinedProblem = '¿Cómo influye leer en papel en la atención?';
  project.etapa3.personalPosture = 'Leer en papel mejora la retención argumental';
  project.sources = [
    {
      id: 'src-1',
      title: 'Paper vs Screen Comprehension',
      authors: [{ family: 'Delgado', given: 'Pablo' }],
      year: '2018',
      venue: 'Educational Research Review',
      abstract: 'Meta-análisis que demuestra ventaja significativa del papel frente a la pantalla.',
      sourceType: 'article',
    },
  ];
  project.facets = [
    {
      id: 'f1',
      title: 'Evidencia empírica',
      kind: 'confrontacion_autores',
      planNote: 'Comparar hallazgos',
      content: 'Delgado (2018) analiza cincuenta y cuatro estudios.',
      linkedCardIds: [],
      citedSourceIds: ['src-1'],
      reconnectsToTheme: true,
    },
  ];

  const tdDiagram = generateEssayMermaid(project, 'mapa');
  const lrDiagram = generateEssayMermaid(project, 'flujo');
  assert.ok(tdDiagram.startsWith('flowchart TD'));
  assert.ok(lrDiagram.startsWith('flowchart LR'));
  assert.ok(tdDiagram.includes('Evidencia empírica'));

  const table = generateComparisonTableFromProject(project);
  assert.equal(table.headers.length, 3);
  assert.equal(table.rows.length, 1);
  assert.ok(table.rows[0][0].includes('Delgado'));
});
