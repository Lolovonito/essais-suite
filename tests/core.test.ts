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
import { buildApa7DocxBytes } from '../src/core/docxBuilder.ts';
import { createBlankProject, createSampleProject, normalizeProject } from '../src/core/sampleProject.ts';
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
