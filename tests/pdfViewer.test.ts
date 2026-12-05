import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildPdfJsWebViewerUrl,
  isLikelyDownloadPdfUrl,
  toWebReadablePdfUrl,
} from '../src/core/academicSearch.ts';
import { isBotChallengeHtml, loadReaderDocument } from '../src/services/reader/hybridFetcher.ts';

test('isLikelyDownloadPdfUrl, toWebReadablePdfUrl, and buildPdfJsWebViewerUrl handle OJS and PDF web URLs', () => {
  const ojsDownload = 'https://revistas.una.ac.cr/index.php/educare/article/download/12345/16789';
  assert.equal(isLikelyDownloadPdfUrl(ojsDownload), true);
  assert.equal(
    toWebReadablePdfUrl(ojsDownload),
    'https://revistas.una.ac.cr/index.php/educare/article/view/12345/16789'
  );

  const plainPdf = 'https://arxiv.org/pdf/2401.00001.pdf';
  assert.equal(isLikelyDownloadPdfUrl(plainPdf), false);
  assert.equal(toWebReadablePdfUrl(plainPdf), plainPdf);

  const pdfJsUrl = buildPdfJsWebViewerUrl(ojsDownload);
  assert.ok(pdfJsUrl.startsWith('https://mozilla.github.io/pdf.js/web/viewer.html?file='));
  assert.ok(pdfJsUrl.includes(encodeURIComponent(ojsDownload)));
});

test('isBotChallengeHtml and loadReaderDocument reject WAF HTML disguised as a PDF URL', async () => {
  const wafHtml =
    '<!DOCTYPE html><html><head></head><body><script>window["bobcmn"] = "TSPD_101";</script></body></html>';
  assert.equal(isBotChallengeHtml(wafHtml), true);
  assert.equal(isBotChallengeHtml('<article><p>Texto real</p></article>'), false);

  const mockFetch: typeof fetch = async () =>
    new Response(wafHtml, {
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    });

  const doc = await loadReaderDocument(
    {
      id: 'src-waf',
      title: 'Los videojuegos en la educación',
      authors: [{ given: 'E.', family: 'Núñez-Barriopedro' }],
      year: 2020,
      venue: 'Revista Electrónica Educare',
      pdfUrl: 'https://revistas.una.ac.cr/index.php/educare/article/download/12345/16789.pdf',
      sourceType: 'article',
    },
    { fetchFn: mockFetch }
  );

  assert.equal(doc.kind, 'fallback');
  assert.ok(doc.warning?.includes('Abrir al lado'));
});
