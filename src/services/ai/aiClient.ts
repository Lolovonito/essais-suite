const AI_CONFIG_STORAGE_KEY = 'essais.aiConfig.v1';
export const AI_PRIVACY_CONSENT_STORAGE_KEY = 'essais_ai_privacy_consent_v1';

export const DEFAULT_AI_BASE_URL = 'https://openrouter.ai/api/v1';
export const DEFAULT_AI_MODEL = 'nvidia/nemotron-3-nano-30b-a3b:free';
export const DEFAULT_AI_TIMEOUT_MS = 90000;

export interface AiProviderPreset {
  id: 'openrouter' | 'openai' | 'local';
  label: string;
  baseUrl: string;
  defaultModel: string;
  requiresKey: boolean;
}

export const AI_PROVIDER_PRESETS: readonly AiProviderPreset[] = [
  {
    id: 'openrouter',
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: DEFAULT_AI_MODEL,
    requiresKey: true,
  },
  {
    id: 'openai',
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    requiresKey: true,
  },
  {
    id: 'local',
    label: 'Compatible / Local',
    baseUrl: 'http://localhost:11434/v1',
    defaultModel: 'llama3.2',
    requiresKey: false,
  },
] as const;

export type AiRouteMode = 'byok' | 'proxy' | 'local_fallback';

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

export interface ResolvedAiRoute {
  mode: AiRouteMode;
  baseUrl: string;
  apiKey: string;
  model: string;
  proxyUrl?: string;
  attachAuthHeader: boolean;
}

export interface AiResolveOptions {
  configStorage?: AiConsentStorageLike | null;
  envProxyUrl?: string;
  envModel?: string;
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

export interface ChatCompletionOptions extends AiResolveOptions {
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

function readLocalAiOverrides(storage?: AiConsentStorageLike | null): Partial<AiClientConfig> {
  const store = storage === undefined ? getSafeLocalStorage() : storage;
  if (!store) return {};
  try {
    const raw = store.getItem(AI_CONFIG_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<AiClientConfig>;
  } catch {
    return {};
  }
}

export function getLocalByokConfig(
  storage?: AiConsentStorageLike | null
): { baseUrl: string; apiKey: string; model: string } {
  const local = readLocalAiOverrides(storage);
  return {
    baseUrl: local.baseUrl?.trim() || '',
    apiKey: local.apiKey?.trim() || '',
    model: local.model?.trim() || '',
  };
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

export function isLocalEndpoint(baseUrl: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(baseUrl);
}

function inferProviderDisplayName(route: ResolvedAiRoute): string {
  if (route.mode === 'proxy') {
    return 'Servidor seguro de Essais';
  }
  if (route.baseUrl.toLowerCase().includes('openrouter.ai')) return 'OpenRouter';
  if (route.baseUrl.toLowerCase().includes('api.openai.com')) return 'OpenAI';
  try {
    const parsed = new URL(route.baseUrl);
    return parsed.hostname || 'proveedor externo de IA';
  } catch {
    return 'proveedor externo de IA';
  }
}

/**
 * Orden estricto de resolución del enrutador de IA:
 * 1. Proveedor personalizado del usuario (BYOK en localStorage o config explícita)
 * 2. Proxy seguro por defecto (VITE_AI_PROXY_URL, sin exigir ni adjuntar Authorization en el navegador)
 * 3. Respaldo local determinista (sin red ni fallos)
 */
export function resolveAiRoute(
  explicit?: Partial<AiClientConfig>,
  opts?: AiResolveOptions
): ResolvedAiRoute {
  const local = readLocalAiOverrides(opts?.configStorage);
  const envProxy =
    opts?.envProxyUrl !== undefined ? opts.envProxyUrl.trim() : readEnvValue('VITE_AI_PROXY_URL');
  const proxyUrl = explicit?.proxyUrl?.trim() || envProxy || undefined;
  const envModel =
    opts?.envModel !== undefined ? opts.envModel.trim() : readEnvValue('VITE_AI_MODEL');

  const explicitApiKeyDefined = explicit !== undefined && explicit.apiKey !== undefined;
  const explicitApiKey = explicit?.apiKey?.trim() || '';
  const explicitBaseUrl = explicit?.baseUrl?.trim() || '';
  const localApiKey = local.apiKey?.trim() || '';
  const localBaseUrl = local.baseUrl?.trim() || '';

  const model =
    explicit?.model?.trim() || local.model?.trim() || envModel || DEFAULT_AI_MODEL;

  // 1. BYOK (proveedor personalizado del usuario o config explícita con clave / endpoint local)
  if (explicitApiKeyDefined) {
    if (explicitApiKey) {
      return {
        mode: 'byok',
        baseUrl: explicitBaseUrl || localBaseUrl || DEFAULT_AI_BASE_URL,
        apiKey: explicitApiKey,
        model,
        proxyUrl,
        attachAuthHeader: true,
      };
    }
    if (explicitBaseUrl && isLocalEndpoint(explicitBaseUrl)) {
      return {
        mode: 'byok',
        baseUrl: explicitBaseUrl,
        apiKey: '',
        model,
        proxyUrl,
        attachAuthHeader: false,
      };
    }
  } else {
    if (explicitBaseUrl && isLocalEndpoint(explicitBaseUrl)) {
      return {
        mode: 'byok',
        baseUrl: explicitBaseUrl,
        apiKey: '',
        model,
        proxyUrl,
        attachAuthHeader: false,
      };
    }
    if (localApiKey) {
      return {
        mode: 'byok',
        baseUrl: explicitBaseUrl || localBaseUrl || DEFAULT_AI_BASE_URL,
        apiKey: localApiKey,
        model,
        proxyUrl,
        attachAuthHeader: true,
      };
    }
    if (localBaseUrl && isLocalEndpoint(localBaseUrl)) {
      return {
        mode: 'byok',
        baseUrl: localBaseUrl,
        apiKey: '',
        model,
        proxyUrl,
        attachAuthHeader: false,
      };
    }
  }

  // 2. Proxy seguro por defecto (VITE_AI_PROXY_URL) — sin header Authorization desde el navegador
  if (proxyUrl) {
    return {
      mode: 'proxy',
      baseUrl: proxyUrl,
      apiKey: '',
      model: explicit?.model?.trim() || envModel || DEFAULT_AI_MODEL,
      proxyUrl,
      attachAuthHeader: false,
    };
  }

  // 3. Respaldo local determinista
  return {
    mode: 'local_fallback',
    baseUrl: '',
    apiKey: '',
    model,
    proxyUrl: undefined,
    attachAuthHeader: false,
  };
}

export function getAiClientConfig(
  explicit?: Partial<AiClientConfig>,
  opts?: AiResolveOptions
): AiClientConfig {
  const route = resolveAiRoute(explicit, opts);
  return {
    baseUrl: route.baseUrl || DEFAULT_AI_BASE_URL,
    apiKey: route.apiKey,
    model: route.model,
    proxyUrl: route.proxyUrl,
  };
}

/**
 * Guarda la configuración BYOK exclusivamente en `localStorage` del navegador.
 * Nunca se sincroniza a Firestore ni se exporta en archivos `.essai`.
 */
export function saveAiClientConfig(
  next: Partial<AiClientConfig>,
  storage?: AiConsentStorageLike | null
): void {
  const store = storage === undefined ? getSafeLocalStorage() : storage;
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

export function resetAiClientConfig(storage?: AiConsentStorageLike | null): void {
  const store = storage === undefined ? getSafeLocalStorage() : storage;
  if (!store) return;
  try {
    store.removeItem(AI_CONFIG_STORAGE_KEY);
  } catch {
    // Ignore storage write errors
  }
}

export function isAiConfigured(
  explicit?: Partial<AiClientConfig>,
  opts?: AiResolveOptions
): boolean {
  return resolveAiRoute(explicit, opts).mode !== 'local_fallback';
}

async function ensureAiPrivacyConsent(
  route: ResolvedAiRoute,
  options: ChatCompletionOptions
): Promise<boolean> {
  if (isLocalEndpoint(route.baseUrl)) return true;
  if (hasAiPrivacyConsent(options.consentStorage)) return true;

  const customRequester = options.requestPrivacyConsent;
  const requester = customRequester ?? activeConsentRequester;
  if (!requester) return false;

  const info: AiPrivacyConsentInfo = {
    providerName: inferProviderDisplayName(route),
    baseUrl: route.baseUrl,
    model: route.model,
    isFreeTierModel: /:free\b/i.test(route.model),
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
  const route = resolveAiRoute(options.config, {
    configStorage: options.configStorage,
    envProxyUrl: options.envProxyUrl,
    envModel: options.envModel,
  });
  const fetchImpl = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_AI_TIMEOUT_MS;

  if (route.mode === 'local_fallback' || !route.baseUrl) {
    throw new AiClientError(
      'NO_API_KEY',
      'No hay proveedor personalizado (BYOK) ni proxy seguro configurado. Agrega tu proveedor en Ajustes o continúa en modo local determinista.'
    );
  }

  const consentGranted = await ensureAiPrivacyConsent(route, options);
  if (!consentGranted) {
    throw new AiClientError(
      'PRIVACY_CONSENT_REQUIRED',
      'Envío cancelado: se requiere tu consentimiento de privacidad antes de enviar fragmentos de texto a un proveedor externo de IA. Puedes continuar usando las herramientas locales sin IA.'
    );
  }

  const cleanBase = route.baseUrl.replace(/\/+$/, '');
  const endpoint = /\/chat\/completions$/i.test(cleanBase)
    ? cleanBase
    : `${cleanBase}/chat/completions`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  // Solo adjunta Authorization cuando se usa BYOK con clave del usuario;
  // en modo proxy el secreto vive en el servidor/Worker y jamás sale del navegador.
  if (route.attachAuthHeader && route.apiKey) {
    headers.Authorization = `Bearer ${route.apiKey}`;
  }
  if (route.mode === 'byok' && route.baseUrl.includes('openrouter.ai')) {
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
        model: route.model,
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
        'La solicitud al asistente de IA excedió el tiempo de espera (90 s). Intenta nuevamente.'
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
    model: data.model || route.model,
  };
}
