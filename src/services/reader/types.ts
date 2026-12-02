export type ReaderFetchMode = 'tauri' | 'proxy' | 'direct' | 'fallback';

export interface ReaderDocument {
  kind: 'html' | 'pdf' | 'fallback';
  title: string;
  byline?: string;
  siteName?: string;
  htmlContent?: string;
  textContent?: string;
  pdfBytes?: Uint8Array;
  sourceUrl?: string;
  unpaywallUrl?: string;
  mode: ReaderFetchMode;
  warning?: string;
}

export interface ReaderFetchOptions {
  proxyUrl?: string;
  timeoutMs?: number;
  fetchFn?: typeof fetch;
}

export interface TauriFetchResponse {
  status: number;
  contentType: string;
  finalUrl: string;
  bodyText?: string | null;
  bodyBase64?: string | null;
}
