import assert from 'node:assert/strict';
import test from 'node:test';
import {
  analyzeActiveBlockStyle,
  applyEditorFormatAction,
  computeDocumentStats,
  findTextMatches,
  replaceAllInText,
  replaceMatchInText,
} from '../src/core/editorTools.ts';

test('applyEditorFormatAction toggles bold, italic, and strike cleanly', () => {
  const base = 'El argumento central sostiene la tesis.';
  const bolded = applyEditorFormatAction(base, 3, 12, 'bold');
  assert.equal(bolded.nextText, 'El **argumento** central sostiene la tesis.');
  assert.equal(bolded.nextText.slice(bolded.nextCursorStart, bolded.nextCursorEnd), 'argumento');

  // Calling bold again with inner selection unwraps it
  const unbolded = applyEditorFormatAction(
    bolded.nextText,
    bolded.nextCursorStart,
    bolded.nextCursorEnd,
    'bold'
  );
  assert.equal(unbolded.nextText, base);

  const italicized = applyEditorFormatAction(base, 13, 20, 'italic');
  assert.equal(italicized.nextText, 'El argumento *central* sostiene la tesis.');

  const struck = applyEditorFormatAction(base, 3, 12, 'strike');
  assert.equal(struck.nextText, 'El ~~argumento~~ central sostiene la tesis.');
});

test('applyEditorFormatAction handles headings, lists, case transforms, and clear', () => {
  const h2 = applyEditorFormatAction('Texto inicial', 13, 13, 'h2');
  assert.equal(h2.nextText, 'Texto inicial\n\n## Subtítulo de apartado');

  const ul = applyEditorFormatAction('Uno\nDos', 0, 7, 'ul');
  assert.equal(ul.nextText, '- Uno\n- Dos');

  const ol = applyEditorFormatAction('Primero\nSegundo', 0, 15, 'ol');
  assert.equal(ol.nextText, '1. Primero\n2. Segundo');

  const upper = applyEditorFormatAction('hola mundo', 0, 4, 'uppercase');
  assert.equal(upper.nextText, 'HOLA mundo');

  const sentence = applyEditorFormatAction('HOLA MUNDO. ESTO SIGUE.', 0, 23, 'sentencecase');
  assert.equal(sentence.nextText, 'Hola mundo. Esto sigue.');

  const cleared = applyEditorFormatAction('## **Título** *clave*', 0, 21, 'clear');
  assert.equal(cleared.nextText, 'Título clave');
});

test('findTextMatches, replaceMatchInText, and replaceAllInText work across blocks', () => {
  const blocks = [
    { key: 'intro', label: 'Inicio', text: 'La educación cambia la sociedad.' },
    { key: 'f1', label: 'P1', text: 'Otra idea sobre Educación y futuro.' },
  ];

  const insensitive = findTextMatches(blocks, 'educación', false);
  assert.equal(insensitive.length, 2);
  assert.equal(insensitive[0].blockKey, 'intro');
  assert.equal(insensitive[1].blockKey, 'f1');

  const sensitive = findTextMatches(blocks, 'Educación', true);
  assert.equal(sensitive.length, 1);
  assert.equal(sensitive[0].blockKey, 'f1');

  const single = replaceMatchInText(
    blocks[0].text,
    insensitive[0].start,
    insensitive[0].end,
    'cultura'
  );
  assert.equal(single, 'La cultura cambia la sociedad.');

  const all = replaceAllInText('Tema uno y tema dos.', 'tema', 'eje', false);
  assert.equal(all.count, 2);
  assert.equal(all.nextText, 'eje uno y eje dos.');
});

test('analyzeActiveBlockStyle detects cliches, repeated words, and long sentences', () => {
  const longClause = new Array(38).fill('palabra').join(' ') + '.';
  const prose = `En el panorama actual, el enfoque propone un análisis claro. El enfoque analiza el enfoque otra vez. ${longClause}`;

  const report = analyzeActiveBlockStyle('intro', 'Inicio', prose);
  assert.ok(report.cliches.some((c) => c.phrase === 'en el panorama actual'));
  assert.ok(report.repeatedWords.some((r) => r.word === 'enfoque' && r.count >= 3));
  assert.equal(report.longSentences.length, 1);
  assert.ok(report.longSentences[0].words > 35);

  const docStats = computeDocumentStats(prose);
  assert.ok(docStats.wordCount >= 50);
  assert.equal(docStats.estimatedPages, 1);
  assert.equal(docStats.readingMinutes, 1);
});
