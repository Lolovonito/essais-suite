import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildGoogleDrivePdfViewerUrl,
  buildPdfJsWebViewerUrl,
  isLikelyDownloadPdfUrl,
  toRawPdfBytesUrl,
  toWebReadablePdfUrl,
} from '../src/core/academicSearch.ts';
import { isBotChallengeHtml, loadReaderDocument } from '../src/services/reader/hybridFetcher.ts';

test('isLikelyDownloadPdfUrl, toWebReadablePdfUrl, toRawPdfBytesUrl, and viewers handle OJS slug/numeric and arXiv URLs', () => {
  const ojsDownloadNumeric =
    'https://revistas.una.ac.cr/index.php/educare/article/download/12345/16789';
  const ojsViewNumeric =
    'https://revistas.una.ac.cr/index.php/educare/article/view/12345/16789';
  assert.equal(isLikelyDownloadPdfUrl(ojsDownloadNumeric), true);
  assert.equal(toWebReadablePdfUrl(ojsDownloadNumeric), ojsViewNumeric);
  assert.equal(toRawPdfBytesUrl(ojsViewNumeric), ojsDownloadNumeric);

  const ojsViewSlug =
    'https://palabraclave.unisabana.edu.co/index.php/palabraclave/article/view/10223/pdf';
  const ojsDownloadSlug =
    'https://palabraclave.unisabana.edu.co/index.php/palabraclave/article/download/10223/pdf';
  assert.equal(toRawPdfBytesUrl(ojsViewSlug), ojsDownloadSlug);
  assert.equal(toWebReadablePdfUrl(ojsDownloadSlug), ojsViewSlug);

  // 1-segment article landing pages remain unchanged
  const ojsLanding = 'https://palabraclave.unisabana.edu.co/index.php/palabraclave/article/view/10223';
  assert.equal(toRawPdfBytesUrl(ojsLanding), ojsLanding);

  // arXiv abstract rewrites to raw PDF
  assert.equal(
    toRawPdfBytesUrl('https://arxiv.org/abs/2401.00001'),
    'https://arxiv.org/pdf/2401.00001.pdf'
  );

  const plainPdf = 'https://arxiv.org/pdf/2401.00001.pdf';
  assert.equal(isLikelyDownloadPdfUrl(plainPdf), false);
  assert.equal(toWebReadablePdfUrl(plainPdf), plainPdf);

  const pdfJsUrl = buildPdfJsWebViewerUrl(ojsDownloadNumeric);
  assert.ok(pdfJsUrl.startsWith('https://mozilla.github.io/pdf.js/web/viewer.html?file='));
  assert.ok(pdfJsUrl.includes(encodeURIComponent(ojsDownloadNumeric)));

  const driveUrl = buildGoogleDrivePdfViewerUrl(ojsDownloadSlug);
  assert.ok(driveUrl.startsWith('https://drive.google.com/viewerng/viewer?embedded=true&url='));
  assert.ok(driveUrl.includes(encodeURIComponent(ojsDownloadSlug)));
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
