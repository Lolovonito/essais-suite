const AI_CONFIG_STORAGE_KEY = 'essais.aiConfig.v1';
export const AI_PRIVACY_CONSENT_STORAGE_KEY = 'essais_ai_privacy_consent_v1';

export const DEFAULT_AI_BASE_URL = 'https://openrouter.ai/api/v1';
export const DEFAULT_AI_MODEL = 'nvidia/nemotron-3-nano-30b-a3b:free';
export const DEFAULT_AI_TIMEOUT_MS = 20000;

export type AiErrorCode =
  | 'NO_API_KEY'
  | 'PRIVACY_CONSENT_REQUIRED'
  | 'TIMEOUT'
  | 'HTTP_ERROR'
  | 'NETWORK_ERROR'
  | 'INVALID_RESPONSE';

export class AiClientError extends Error {
  readonly code: AiErrorCode;
  readonly status?: number;

  constructor(code: AiErrorCode, message: string, status?: number) {
    super(message);
    this.name = 'AiClientError';
    this.code = code;
    this.status = status;
  }
}

export interface AiClientConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  proxyUrl?: string;
}

export interface AiPrivacyConsentInfo {
  providerName: string;
  baseUrl: string;
  model: string;
  isFreeTierModel: boolean;
}

export type AiPrivacyConsentRequester = (info: AiPrivacyConsentInfo) => Promise<boolean>;

export interface AiConsentStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatCompletionOptions {
  config?: Partial<AiClientConfig>;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  fetchFn?: typeof fetch;
  consentStorage?: AiConsentStorageLike | null;
  requestPrivacyConsent?: AiPrivacyConsentRequester;
}

export interface ChatCompletionResult {
  content: string;
  model: string;
}

let memoryPrivacyConsent: boolean | null = null;
let activeConsentRequester: AiPrivacyConsentRequester | null = null;
let pendingConsentPromise: Promise<boolean> | null = null;

function readEnvValue(key: string): string {
  if (typeof import.meta !== 'undefined') {
    const env = (import.meta as { env?: Record<string, string | boolean | undefined> }).env;
    const val = env?.[key];
    if (typeof val === 'string' && val.trim()) return val.trim();
  }
  return '';
}

function getSafeLocalStorage(): AiConsentStorageLike | null {
  try {
    if (
      typeof localStorage !== 'undefined' &&
      typeof localStorage.getItem === 'function' &&
      typeof localStorage.setItem === 'function' &&
      typeof localStorage.removeItem === 'function'
    ) {
      return localStorage;
    }
  } catch {
    // Ignore restricted/unavailable localStorage environments (e.g., Node/SSR)
  }
  return null;
}

function readLocalAiOverrides(): Partial<AiClientConfig> {
  const store = getSafeLocalStorage();
  if (!store) return {};
  try {
    const raw = store.getItem(AI_CONFIG_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<AiClientConfig>;
  } catch {
    return {};
  }
}

export function hasAiPrivacyConsent(storage?: Pick<AiConsentStorageLike, 'getItem'> | null): boolean {
  if (storage) {
    try {
      return storage.getItem(AI_PRIVACY_CONSENT_STORAGE_KEY) === 'accepted';
    } catch {
      return false;
    }
  }
  const store = getSafeLocalStorage();
  if (store) {
    try {
      const raw = store.getItem(AI_PRIVACY_CONSENT_STORAGE_KEY);
      if (raw === 'accepted') return true;
      if (raw !== null) return false;
      return false;
    } catch {
      return memoryPrivacyConsent === true;
    }
  }
  return memoryPrivacyConsent === true;
}

export function setAiPrivacyConsent(
  accepted: boolean,
  storage?: Pick<AiConsentStorageLike, 'setItem' | 'removeItem'> | null
): void {
  memoryPrivacyConsent = accepted;
  const target = storage ?? getSafeLocalStorage();
  if (!target) return;
  try {
    if (accepted) {
      target.setItem(AI_PRIVACY_CONSENT_STORAGE_KEY, 'accepted');
    } else {
      target.removeItem(AI_PRIVACY_CONSENT_STORAGE_KEY);
    }
  } catch {
    // Ignore storage write errors
  }
}

export function resetAiPrivacyConsent(
  storage?: Pick<AiConsentStorageLike, 'setItem' | 'removeItem'> | null
): void {
  setAiPrivacyConsent(false, storage);
}

export function registerAiPrivacyConsentRequester(
  requester: AiPrivacyConsentRequester | null
): () => void {
  activeConsentRequester = requester;
  return () => {
    if (activeConsentRequester === requester) {
      activeConsentRequester = null;
    }
  };
}

function inferProviderDisplayName(baseUrl: string): string {
  if (baseUrl.toLowerCase().includes('openrouter.ai')) return 'OpenRouter';
  try {
    const parsed = new URL(baseUrl);
    return parsed.hostname || 'proveedor externo de IA';
  } catch {
    return 'proveedor externo de IA';
  }
}

export function getAiClientConfig(explicit?: Partial<AiClientConfig>): AiClientConfig {
  const local = readLocalAiOverrides();
  const proxyUrl = explicit?.proxyUrl?.trim() || readEnvValue('VITE_AI_PROXY_URL') || undefined;
  const baseUrl =
    explicit?.baseUrl?.trim() ||
    local.baseUrl?.trim() ||
    proxyUrl ||
    readEnvValue('VITE_AI_BASE_URL') ||
    DEFAULT_AI_BASE_URL;
  const apiKey =
    explicit?.apiKey?.trim() ||
    local.apiKey?.trim() ||
    readEnvValue('VITE_AI_API_KEY') ||
    '';
  const model =
    explicit?.model?.trim() ||
    local.model?.trim() ||
    readEnvValue('VITE_AI_MODEL') ||
    DEFAULT_AI_MODEL;

  return { baseUrl, apiKey, model, proxyUrl };
}

export function saveAiClientConfig(next: Partial<AiClientConfig>): void {
  const store = getSafeLocalStorage();
  if (!store) return;
  try {
    const clean: Partial<AiClientConfig> = {
      baseUrl: next.baseUrl?.trim() || undefined,
      apiKey: next.apiKey?.trim() || undefined,
      model: next.model?.trim() || undefined,
    };
    if (!clean.baseUrl && !clean.apiKey && !clean.model) {
      store.removeItem(AI_CONFIG_STORAGE_KEY);
      return;
    }
    store.setItem(AI_CONFIG_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage write errors
  }
}

function isLocalEndpoint(baseUrl: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(baseUrl);
}

function isConfiguredProxyEndpoint(cfg: AiClientConfig): boolean {
  if (!cfg.proxyUrl) return false;
  return cfg.baseUrl.replace(/\/+$/, '') === cfg.proxyUrl.replace(/\/+$/, '');
}

export function isAiConfigured(explicit?: Partial<AiClientConfig>): boolean {
  const cfg = getAiClientConfig(explicit);
  return Boolean(cfg.apiKey || isLocalEndpoint(cfg.baseUrl) || isConfiguredProxyEndpoint(cfg));
}

async function ensureAiPrivacyConsent(
  cfg: AiClientConfig,
  options: ChatCompletionOptions
): Promise<boolean> {
  if (isLocalEndpoint(cfg.baseUrl)) return true;
  if (hasAiPrivacyConsent(options.consentStorage)) return true;

  const customRequester = options.requestPrivacyConsent;
  const requester = customRequester ?? activeConsentRequester;
  if (!requester) return false;

  const info: AiPrivacyConsentInfo = {
    providerName: inferProviderDisplayName(cfg.baseUrl),
    baseUrl: cfg.baseUrl,
    model: cfg.model,
    isFreeTierModel: /:free\b/i.test(cfg.model),
  };

  let approved = false;
  if (customRequester) {
    approved = Boolean(await customRequester(info));
  } else {
    if (!pendingConsentPromise) {
      pendingConsentPromise = Promise.resolve(requester(info))
        .then(Boolean)
        .finally(() => {
          pendingConsentPromise = null;
        });
    }
    approved = await pendingConsentPromise;
  }

  if (approved) {
    setAiPrivacyConsent(true, options.consentStorage);
  }
  return approved;
}

export async function chatCompletion(
  messages: ChatMessage[],
  options: ChatCompletionOptions = {}
): Promise<ChatCompletionResult> {
  const cfg = getAiClientConfig(options.config);
  const fetchImpl = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_AI_TIMEOUT_MS;

  if (!cfg.apiKey && !isLocalEndpoint(cfg.baseUrl) && !isConfiguredProxyEndpoint(cfg)) {
    throw new AiClientError(
      'NO_API_KEY',
      'No hay una clave API ni proxy de IA configurado. Agrega tu propia clave (BYOK) en Perfil → Configuración de IA, define VITE_AI_PROXY_URL, o continúa con el modo local.'
    );
  }

  const consentGranted = await ensureAiPrivacyConsent(cfg, options);
  if (!consentGranted) {
    throw new AiClientError(
      'PRIVACY_CONSENT_REQUIRED',
      'Envío cancelado: se requiere tu consentimiento de privacidad antes de enviar fragmentos de texto a un proveedor externo de IA. Puedes continuar usando las herramientas locales sin IA.'
    );
  }

  const cleanBase = cfg.baseUrl.replace(/\/+$/, '');
  const endpoint = /\/chat\/completions$/i.test(cleanBase)
    ? cleanBase
    : `${cleanBase}/chat/completions`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (cfg.apiKey) {
    headers.Authorization = `Bearer ${cfg.apiKey}`;
  }
  if (cfg.baseUrl.includes('openrouter.ai')) {
    headers['HTTP-Referer'] =
      typeof window !== 'undefined' ? window.location.origin : 'https://essais-estudio.web.app';
    headers['X-Title'] = 'Essais Estudio Academico';
  }

  let response: Response;
  try {
    response = await fetchImpl(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: cfg.model,
        messages,
        temperature: options.temperature ?? 0.35,
        max_tokens: options.maxTokens ?? 1100,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    if (
      err instanceof Error &&
      (err.name === 'TimeoutError' ||
        err.name === 'AbortError' ||
        /aborted|timeout/i.test(err.message))
    ) {
      throw new AiClientError(
        'TIMEOUT',
        'La solicitud al asistente de IA excedió el tiempo de espera (20 s). Intenta nuevamente.'
      );
    }
    throw new AiClientError(
      'NETWORK_ERROR',
      err instanceof Error
        ? `Error de conexión con el proveedor de IA: ${err.message}`
        : 'No fue posible conectar con el proveedor de IA.'
    );
  }

  if (!response.ok) {
    let detail = '';
    try {
      const errBody = await response.text();
      detail = errBody.slice(0, 180);
    } catch {
      // ignore body read error
    }
    throw new AiClientError(
      'HTTP_ERROR',
      `El proveedor de IA respondió con estado ${response.status}${detail ? `: ${detail}` : ''}`,
      response.status
    );
  }

  let data: {
    model?: string;
    choices?: Array<{ message?: { content?: string | null } }>;
  };
  try {
    data = (await response.json()) as typeof data;
  } catch {
    throw new AiClientError(
      'INVALID_RESPONSE',
      'La respuesta del proveedor de IA no tiene un formato JSON válido.'
    );
  }

  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new AiClientError(
      'INVALID_RESPONSE',
      'El modelo respondió sin contenido aprovechable.'
    );
  }

  return {
    content,
    model: data.model || cfg.model,
  };
}
