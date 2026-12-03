const AI_CONFIG_STORAGE_KEY = 'essais.aiConfig.v1';

export const DEFAULT_AI_BASE_URL = 'https://openrouter.ai/api/v1';
export const DEFAULT_AI_MODEL = 'nvidia/nemotron-3-nano-30b-a3b:free';
export const DEFAULT_AI_TIMEOUT_MS = 20000;

export type AiErrorCode =
  | 'NO_API_KEY'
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
}

export interface ChatCompletionResult {
  content: string;
  model: string;
}

function readEnvValue(key: string): string {
  if (typeof import.meta !== 'undefined') {
    const env = (import.meta as { env?: Record<string, string | boolean | undefined> }).env;
    const val = env?.[key];
    if (typeof val === 'string' && val.trim()) return val.trim();
  }
  return '';
}

function readLocalAiOverrides(): Partial<AiClientConfig> {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(AI_CONFIG_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<AiClientConfig>;
  } catch {
    return {};
  }
}

export function getAiClientConfig(explicit?: Partial<AiClientConfig>): AiClientConfig {
  const local = readLocalAiOverrides();
  const baseUrl =
    explicit?.baseUrl?.trim() ||
    local.baseUrl?.trim() ||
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

  return { baseUrl, apiKey, model };
}

export function saveAiClientConfig(next: Partial<AiClientConfig>): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const clean: Partial<AiClientConfig> = {
      baseUrl: next.baseUrl?.trim() || undefined,
      apiKey: next.apiKey?.trim() || undefined,
      model: next.model?.trim() || undefined,
    };
    if (!clean.baseUrl && !clean.apiKey && !clean.model) {
      localStorage.removeItem(AI_CONFIG_STORAGE_KEY);
      return;
    }
    localStorage.setItem(AI_CONFIG_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage write errors
  }
}

function isLocalEndpoint(baseUrl: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(baseUrl);
}

export function isAiConfigured(explicit?: Partial<AiClientConfig>): boolean {
  const cfg = getAiClientConfig(explicit);
  return Boolean(cfg.apiKey || isLocalEndpoint(cfg.baseUrl));
}

export async function chatCompletion(
  messages: ChatMessage[],
  options: ChatCompletionOptions = {}
): Promise<ChatCompletionResult> {
  const cfg = getAiClientConfig(options.config);
  const fetchImpl = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_AI_TIMEOUT_MS;

  if (!cfg.apiKey && !isLocalEndpoint(cfg.baseUrl)) {
    throw new AiClientError(
      'NO_API_KEY',
      'No hay una clave API de IA configurada. Configura VITE_AI_API_KEY o agrégala en Perfil → Configuración de IA.'
    );
  }

  const endpoint = `${cfg.baseUrl.replace(/\/+$/, '')}/chat/completions`;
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
