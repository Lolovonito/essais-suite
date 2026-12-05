import { toRawPdfBytesUrl } from '../../core/academicSearch.ts';
import type { AcademicSource } from '../../core/types.ts';
import { normalizeDoi } from '../search/queryRouter.ts';
import { extractReadableArticle } from './htmlCleaner.ts';
import type { ReaderDocument, ReaderFetchOptions, TauriFetchResponse } from './types.ts';

interface TauriInternalsLike {
  invoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T>;
}

declare global {
  interface Window {
    __TAURI_INTERNALS__?: TauriInternalsLike;
  }
}

const UNPAYWALL_EMAIL = 'essais.estudio@gmail.com';
const PROXY_STORAGE_KEY = 'essais.readerProxyUrl';

export function isTauriEnvironment(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.__TAURI_INTERNALS__?.invoke === 'function'
  );
}

export function getConfiguredReaderProxyUrl(explicitProxy?: string): string | undefined {
  if (explicitProxy?.trim()) return explicitProxy.trim();
  const envProxy =
    typeof import.meta !== 'undefined'
      ? (import.meta as { env?: Record<string, string | boolean | undefined> }).env?.VITE_READER_PROXY_URL
      : undefined;
  if (typeof envProxy === 'string' && envProxy.trim()) return envProxy.trim();
  if (typeof localStorage !== 'undefined') {
    try {
      const saved = localStorage.getItem(PROXY_STORAGE_KEY);
      if (saved?.trim()) return saved.trim();
    } catch {
      // Ignore storage access errors
    }
  }
  return undefined;
}

export function setConfiguredReaderProxyUrl(url: string): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const clean = url.trim();
    if (clean) localStorage.setItem(PROXY_STORAGE_KEY, clean);
    else localStorage.removeItem(PROXY_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}

function decodeBase64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function looksLikePdf(contentType: string, url: string, bytes?: Uint8Array): boolean {
  if (bytes) {
    return (
      bytes.length >= 4 &&
      bytes[0] === 0x25 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x44 &&
      bytes[3] === 0x46
    );
  }
  const lowerCt = contentType.toLowerCase();
  if (lowerCt.includes('text/html') || lowerCt.includes('application/xhtml+xml')) {
    return false;
  }
  if (lowerCt.includes('application/pdf')) return true;
  if (/\.pdf(\?|#|$)/i.test(url)) return true;
  return false;
}

export function isBotChallengeHtml(html: string): boolean {
  if (!html) return false;
  return (
    html.includes('window["bobcmn"]') ||
    html.includes('TSPD_101') ||
    html.includes('cf-browser-verification') ||
    html.includes('/TSPD/')
  );
}

export async function lookupUnpaywallUrl(
  rawDoi?: string,
  fetchImpl: typeof fetch = fetch
): Promise<{ pdfUrl?: string; landingUrl?: string } | null> {
  const doi = rawDoi ? normalizeDoi(rawDoi) : null;
  if (!doi) return null;

  try {
    const res = await fetchImpl(
      `https://api.unpaywall.org/v2/${encodeURIComponent(doi)}?email=${encodeURIComponent(UNPAYWALL_EMAIL)}`,
      {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(6000),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      best_oa_location?: {
        url_for_pdf?: string | null;
        url?: string | null;
      } | null;
    };
    const pdfUrl = data.best_oa_location?.url_for_pdf || undefined;
    const landingUrl = data.best_oa_location?.url || undefined;
    if (!pdfUrl && !landingUrl) return null;
    return { pdfUrl, landingUrl };
  } catch {
    return null;
  }
}

async function fetchViaTauri(url: string): Promise<TauriFetchResponse> {
  const internals = window.__TAURI_INTERNALS__;
  if (!internals) throw new Error('Entorno Tauri no disponible.');
  return internals.invoke<TauriFetchResponse>('fetch_remote_resource', { url });
}

async function fetchViaHttp(
  targetUrl: string,
  proxyUrl: string | undefined,
  timeoutMs: number,
  fetchImpl: typeof fetch
): Promise<{
  status: number;
  contentType: string;
  finalUrl: string;
  bytes?: Uint8Array;
  text?: string;
  mode: 'proxy' | 'direct';
}> {
  const requestUrl = proxyUrl
    ? `${proxyUrl}${proxyUrl.includes('?') ? '&' : '?'}url=${encodeURIComponent(targetUrl)}`
    : targetUrl;

  const res = await fetchImpl(requestUrl, {
    signal: AbortSignal.timeout(timeoutMs),
  });

  const contentType = res.headers.get('content-type') || '';
  const finalUrl = res.url || targetUrl;
  if (!res.ok) {
    return {
      status: res.status,
      contentType,
      finalUrl,
      mode: proxyUrl ? 'proxy' : 'direct',
    };
  }

  if (looksLikePdf(contentType, finalUrl)) {
    const buf = await res.arrayBuffer();
    const bytes = new Uint8Array(buf);
    if (looksLikePdf(contentType, finalUrl, bytes)) {
      return {
        status: res.status,
        contentType: contentType || 'application/pdf',
        finalUrl,
        bytes,
        mode: proxyUrl ? 'proxy' : 'direct',
      };
    }
    const text = new TextDecoder().decode(bytes);
    return {
      status: res.status,
      contentType: contentType || 'text/html',
      finalUrl,
      text,
      mode: proxyUrl ? 'proxy' : 'direct',
    };
  }

  const text = await res.text();
  return {
    status: res.status,
    contentType,
    finalUrl,
    text,
    mode: proxyUrl ? 'proxy' : 'direct',
  };
}

export async function loadReaderDocument(
  source: AcademicSource,
  options: ReaderFetchOptions = {}
): Promise<ReaderDocument> {
  const fetchImpl = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? 9000;
  const rawSourcePdf = source.pdfUrl ? (toRawPdfBytesUrl(source.pdfUrl) || source.pdfUrl) : undefined;
  let targetUrl = rawSourcePdf || source.openAccessUrl || source.doi;
  let unpaywallUrl: string | undefined;

  // Enrich with Unpaywall legal OA link if no direct PDF is present
  if (source.doi && !source.pdfUrl) {
    const oa = await lookupUnpaywallUrl(source.doi, fetchImpl);
    if (oa?.pdfUrl) {
      const normalizedPdf = toRawPdfBytesUrl(oa.pdfUrl) || oa.pdfUrl;
      unpaywallUrl = normalizedPdf;
      targetUrl = normalizedPdf;
    } else if (oa?.landingUrl) {
      unpaywallUrl = oa.landingUrl;
      if (!targetUrl) targetUrl = oa.landingUrl;
    }
  }

  if (!targetUrl) {
    return {
      kind: 'fallback',
      title: source.title,
      textContent: source.abstract,
      mode: 'fallback',
      unpaywallUrl,
      warning: 'Esta fuente no incluye un enlace directo de texto completo.',
    };
  }

  // 1. Tauri v2 native Rust fetcher (bypasses browser CORS cleanly)
  if (isTauriEnvironment()) {
    try {
      const resp = await fetchViaTauri(targetUrl);
      if (resp.status >= 200 && resp.status < 300) {
        const bytes = resp.bodyBase64 ? decodeBase64ToBytes(resp.bodyBase64) : undefined;
        if (looksLikePdf(resp.contentType, resp.finalUrl || targetUrl, bytes) && bytes) {
          return {
            kind: 'pdf',
            title: source.title,
            pdfBytes: bytes,
            sourceUrl: resp.finalUrl || targetUrl,
            unpaywallUrl,
            mode: 'tauri',
          };
        }
        if (resp.bodyText && !isBotChallengeHtml(resp.bodyText)) {
          const cleaned = extractReadableArticle(resp.bodyText, resp.finalUrl || targetUrl);
          if (cleaned.textContent.length > 60) {
            return {
              kind: 'html',
              title: cleaned.title || source.title,
              byline: cleaned.byline,
              siteName: cleaned.siteName,
              htmlContent: cleaned.htmlContent,
              textContent: cleaned.textContent,
              sourceUrl: resp.finalUrl || targetUrl,
              unpaywallUrl,
              mode: 'tauri',
            };
          }
        }
      }
    } catch {
      // Fall through to HTTP/fallback below
    }
  }

  // 2. Web / PWA: configurable proxy or direct CORS fetch
  const proxyUrl = getConfiguredReaderProxyUrl(options.proxyUrl);
  try {
    const httpRes = await fetchViaHttp(targetUrl, proxyUrl, timeoutMs, fetchImpl);
    if (httpRes.status >= 200 && httpRes.status < 300) {
      if (httpRes.bytes && looksLikePdf(httpRes.contentType, httpRes.finalUrl, httpRes.bytes)) {
        return {
          kind: 'pdf',
          title: source.title,
          pdfBytes: httpRes.bytes,
          sourceUrl: httpRes.finalUrl,
          unpaywallUrl,
          mode: httpRes.mode,
        };
      }
      if (httpRes.text && isBotChallengeHtml(httpRes.text)) {
        return {
          kind: 'fallback',
          title: source.title,
          textContent: source.abstract,
          sourceUrl: httpRes.finalUrl,
          unpaywallUrl,
          mode: 'fallback',
          warning:
            'La revista protege la descarga automática; ábrela con «Abrir al lado» o «Nueva pestaña» en su visor web oficial.',
        };
      }
      if (httpRes.text && httpRes.contentType.toLowerCase().includes('html')) {
        const cleaned = extractReadableArticle(httpRes.text, httpRes.finalUrl);
        if (cleaned.textContent.length > 60) {
          return {
            kind: 'html',
            title: cleaned.title || source.title,
            byline: cleaned.byline,
            siteName: cleaned.siteName,
            htmlContent: cleaned.htmlContent,
            textContent: cleaned.textContent,
            sourceUrl: httpRes.finalUrl,
            unpaywallUrl,
            mode: httpRes.mode,
          };
        }
      }
    }

    const blockedReason =
      httpRes.status === 401 || httpRes.status === 403
        ? `El sitio respondió HTTP ${httpRes.status} (acceso restringido o paywall).`
        : 'La editorial no entrega el documento completo directamente en el navegador.';

    return {
      kind: 'fallback',
      title: source.title,
      textContent: source.abstract,
      sourceUrl: targetUrl,
      unpaywallUrl,
      mode: 'fallback',
      warning: blockedReason,
    };
  } catch {
    return {
      kind: 'fallback',
      title: source.title,
      textContent: source.abstract,
      sourceUrl: targetUrl,
      unpaywallUrl,
      mode: 'fallback',
      warning:
        'El repositorio externo bloquea la descarga directa por CORS o requiere abrirse en su propia ventana.',
    };
  }
}
