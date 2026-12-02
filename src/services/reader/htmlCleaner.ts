import { Readability } from '@mozilla/readability';
import DOMPurify from 'dompurify';

export interface CleanedArticle {
  title: string;
  byline?: string;
  siteName?: string;
  htmlContent: string;
  textContent: string;
}

export function resolveRelativeUrls(doc: Document, baseUrl: string): void {
  if (!baseUrl) return;

  const resolveAttr = (selector: string, attr: string) => {
    doc.querySelectorAll(selector).forEach((el) => {
      const raw = el.getAttribute(attr);
      if (!raw || raw.startsWith('data:') || raw.startsWith('mailto:') || raw.startsWith('#')) {
        return;
      }
      try {
        const resolved = new URL(raw, baseUrl).toString();
        el.setAttribute(attr, resolved);
      } catch {
        // Ignore malformed relative attribute
      }
    });
  };

  resolveAttr('a[href]', 'href');
  resolveAttr('img[src]', 'src');
  resolveAttr('source[src]', 'src');

  doc.querySelectorAll('a[href]').forEach((a) => {
    a.setAttribute('target', '_blank');
    a.setAttribute('rel', 'noopener noreferrer');
  });
}

export function sanitizeReaderHtml(rawHtml: string): string {
  return DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'button'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'style'],
  });
}

export function extractReadableArticle(rawHtml: string, baseUrl: string): CleanedArticle {
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, 'text/html');

  // Remove noisy elements before Readability extraction
  doc.querySelectorAll('script, style, noscript, iframe').forEach((node) => node.remove());

  if (baseUrl) {
    const baseEl = doc.createElement('base');
    baseEl.setAttribute('href', baseUrl);
    doc.head?.prepend(baseEl);
  }

  resolveRelativeUrls(doc, baseUrl);

  const reader = new Readability(doc);
  const parsed = reader.parse();

  if (parsed && parsed.content) {
    const cleanHtml = sanitizeReaderHtml(parsed.content);
    const tmp = parser.parseFromString(cleanHtml, 'text/html');
    const cleanText = (tmp.body?.textContent ?? parsed.textContent ?? '').replace(/\s+\n/g, '\n').trim();
    return {
      title: parsed.title?.trim() || doc.title?.trim() || 'Artículo abierto',
      byline: parsed.byline?.trim() || undefined,
      siteName: parsed.siteName?.trim() || undefined,
      htmlContent: cleanHtml,
      textContent: cleanText,
    };
  }

  const fallbackHtml = sanitizeReaderHtml(doc.body?.innerHTML ?? '');
  const fallbackText = (doc.body?.textContent ?? '').replace(/\s+/g, ' ').trim();
  return {
    title: doc.title?.trim() || 'Artículo abierto',
    htmlContent: fallbackHtml,
    textContent: fallbackText,
  };
}
