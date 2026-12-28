/**
 * Servicio de IA multi-proveedor — backend únicamente.
 *
 * Interfaz neutral (AiProvider) + implementación Anthropic con el SDK oficial
 * (@anthropic-ai/sdk). El modelo se controla por env (AI_MODEL); nunca hay
 * simulaciones: si falta configuración, getAiProvider() lanza un error honesto.
 *
 * Decisiones de API (verificadas contra el SDK instalado v1.25.0 y la
 * documentación de la API de Claude, dic-2026):
 *  - Se usa client.beta.messages (superficie idéntica a la no-beta: create/
 *    stream/parse) para poder enviar `betas` + `fallbacks` en modelos 5.x.
 *  - No se envían temperature/top_p/top_k (400 en modelos actuales).
 *  - `thinking` se omite (en 5.x el thinking es adaptativo e inseparable).
 *  - `output_config.effort` se envía explícito (default `medium` en 5.6).
 *  - Modelos de generación 5.x llevan `fallbacks: "default"` + beta
 *    server-side-fallback (enrutado por categoría de rechazo, sin lista).
 *  - `stop_reason: "refusal"` se trata como resultado marcado (refusal),
 *    nunca como texto normal.
 *  - Los reintentos los hace el SDK (no se escribe bucle de retry propio).
 */
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";
import { aiModel, aiProvider, anthropicApiKey, isAiConfigured, isAiProviderSupported } from "./config";

// --- Tipos del contrato neutral ---

export interface AiMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AiUsage {
  inputTokens: number;
  outputTokens: number;
  /** Estimación con la tabla de precios del proveedor; null si el modelo es desconocido. */
  costUsd: number | null;
}

export interface AiResult {
  text: string;
  model: string;
  usage: AiUsage;
  /** Categoría de rechazo (stop_reason "refusal"); null si no hubo rechazo. */
  refusal: string | null;
}

export type AiEffort = "low" | "medium" | "high" | "xhigh" | "max";

export interface AiCompleteOptions {
  system: string;
  messages: AiMessage[];
  maxTokens?: number;
  effort?: AiEffort;
}

export type AiStreamEvent =
  | { type: "text"; text: string }
  | { type: "done"; result: AiResult };

export interface AiProvider {
  name: string;
  model: string;
  complete(options: AiCompleteOptions): Promise<AiResult>;
  stream(options: AiCompleteOptions): AsyncGenerator<AiStreamEvent, void, unknown>;
  completeStructured<T>(options: AiCompleteOptions, schema: z.ZodType<T>): Promise<AiResult & { parsed: T }>;
}

// --- Tipos derivados del SDK (sin depender de nombres internos de tipos) ---

type AnthropicClient = InstanceType<typeof Anthropic>;
type AnthropicClientInit = NonNullable<ConstructorParameters<typeof Anthropic>[0]>;
type BetaMessagesClient = AnthropicClient["beta"]["messages"];
type BetaCreateParams = Parameters<BetaMessagesClient["create"]>[0];
type BetaParseParams = Parameters<BetaMessagesClient["parse"]>[0];
type BetaMessageStream = ReturnType<BetaMessagesClient["stream"]>;

/** Shape mínimo de un mensaje de la API que este módulo necesita leer. */
interface RawMessageLike {
  content: Array<{ type: string; text?: string }>;
  model?: string;
  usage?: { input_tokens?: number; output_tokens?: number };
  stop_reason?: string | null;
  stop_details?: { type?: string; category?: string } | null;
}

// --- Errores honestos y tipados ---

export type AiErrorKind =
  | "not_configured"
  | "unsupported_provider"
  | "auth"
  | "rate_limit"
  | "connection"
  | "bad_request"
  | "api"
  | "unknown";

export class AiProviderError extends Error {
  readonly kind: AiErrorKind;
  constructor(kind: AiErrorKind, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "AiProviderError";
    this.kind = kind;
  }
}

// --- Precios (USD por millón de tokens) para estimar coste ---

const PRICE_PER_MTOK: Record<string, { input: number; output: number }> = {
  "claude-sonnet-5-6": { input: 2, output: 10 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
  "claude-sonnet-5": { input: 2, output: 10 },
  "claude-opus-5-6": { input: 4, output: 20 },
  "claude-opus-5-5": { input: 4, output: 20 },
  "claude-opus-5": { input: 5, output: 25 },
  "claude-fable-5-2": { input: 8, output: 40 },
  "claude-fable-5-1": { input: 10, output: 50 },
  "claude-fable-5": { input: 10, output: 50 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
};

/** IDs de modelos 5.x que aceptan el beta de server-side fallbacks. */
const SERVER_FALLBACK_MODELS = new Set([
  "claude-fable-5-2",
  "claude-fable-5-1",
  "claude-fable-5",
  "claude-mythos-5-2",
  "claude-mythos-5-1",
  "claude-opus-5-6",
  "claude-opus-5-5",
  "claude-opus-5",
  "claude-sonnet-5-6",
  "claude-sonnet-5-5",
  "claude-sonnet-5",
]);

const SERVER_FALLBACK_BETA = "server-side-fallback-2026-07-01";

function estimateCostUsd(model: string, usage: { input_tokens: number; output_tokens: number }): number | null {
  const price = PRICE_PER_MTOK[model];
  if (!price) return null;
  // Se estiman solo input/output de lista; los cache reads (más baratos) no se
  // descuentan para no subestimar el gasto si cambia la hit-rate.
  const cost = (usage.input_tokens / 1e6) * price.input + (usage.output_tokens / 1e6) * price.output;
  return Math.round(cost * 1e6) / 1e6;
}

// --- Construcción de parámetros (pura, testeable) ---

export interface AnthropicParamsInput {
  model: string;
  system: string;
  messages: AiMessage[];
  maxTokens: number;
  effort?: AiEffort;
  /** true → añade betas + fallbacks "default" (modelos 5.x). */
  withServerFallbacks: boolean;
}

export function buildAnthropicParams(input: AnthropicParamsInput): Record<string, unknown> {
  const params: Record<string, unknown> = {
    model: input.model,
    max_tokens: input.maxTokens,
    system: input.system,
    // Messages del contrato neutral → shape de la API (solo user/assistant).
    messages: input.messages.map((m) => ({ role: m.role, content: m.content })),
  };
  // output_config.effort explícito (default medium en 5.6).
  if (input.effort) params.output_config = { effort: input.effort };
  // Server-side fallbacks solo en modelos 5.x (beta requerido).
  if (input.withServerFallbacks) {
    params.betas = [SERVER_FALLBACK_BETA];
    params.fallbacks = "default";
  }
  // NO se envían temperature/top_p/top_k (400 en modelos actuales) ni thinking
  // (en 5.x es adaptativo e inseparable; omitir = adaptive).
  return params;
}

function mapSdkError(error: unknown): AiProviderError {
  if (error instanceof Anthropic.AuthenticationError) {
    return new AiProviderError("auth", "La clave de la API de Claude no es válida. Revisa ANTHROPIC_API_KEY en .env.local.", { cause: error });
  }
  if (error instanceof Anthropic.RateLimitError) {
    return new AiProviderError("rate_limit", "Límite de peticiones alcanzado en el proveedor de IA. Inténtalo de nuevo en un momento.", { cause: error });
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return new AiProviderError("connection", "No se puede conectar con la API de Claude. Comprueba la conexión del servidor.", { cause: error });
  }
  if (error instanceof Anthropic.APIError) {
    const kind: AiErrorKind = error.status === 400 ? "bad_request" : "api";
    return new AiProviderError(kind, `El proveedor de IA respondió con un error (HTTP ${error.status ?? "?"}).`, { cause: error });
  }
  return new AiProviderError("unknown", "Error inesperado del proveedor de IA.", { cause: error });
}

function extractText(message: RawMessageLike): string {
  return message.content
    .filter((block) => block.type === "text" && typeof block.text === "string")
    .map((block) => block.text as string)
    .join("");
}

function refusalCategory(message: RawMessageLike): string | null {
  if (message.stop_reason !== "refusal") return null;
  return message.stop_details?.category ?? "refusal";
}

function toResult(message: RawMessageLike): AiResult {
  const usage = message.usage ?? { input_tokens: 0, output_tokens: 0 };
  const inputTokens = usage.input_tokens ?? 0;
  const outputTokens = usage.output_tokens ?? 0;
  return {
    text: extractText(message),
    model: message.model ?? "",
    usage: {
      inputTokens,
      outputTokens,
      costUsd: estimateCostUsd(message.model ?? "", { input_tokens: inputTokens, output_tokens: outputTokens }),
    },
    refusal: refusalCategory(message),
  };
}

// --- Implementación Anthropic ---

let clientCache: { apiKey: string; client: Anthropic } | null = null;

export function createAnthropicClient(apiKey: string, fetchImpl?: typeof globalThis.fetch): Anthropic {
  if (!clientCache || clientCache.apiKey !== apiKey) {
    clientCache = {
      apiKey,
      client: new Anthropic({
        apiKey,
        maxRetries: 2,
        ...(fetchImpl ? { fetch: fetchImpl as AnthropicClientInit["fetch"] } : {}),
      }),
    };
  }
  return clientCache.client;
}

export interface AnthropicProviderOptions {
  apiKey?: string;
  model?: string;
  /** Inyección para tests (fetch simulado). */
  fetchImpl?: typeof globalThis.fetch;
}

export function createAnthropicProvider(options: AnthropicProviderOptions = {}): AiProvider {
  const apiKey = options.apiKey ?? anthropicApiKey;
  const model = options.model ?? aiModel;
  const client = apiKey.length > 0 ? createAnthropicClient(apiKey, options.fetchImpl) : null;
  const withServerFallbacks = SERVER_FALLBACK_MODELS.has(model);

  function requireClient(): Anthropic {
    if (!client) {
      throw new AiProviderError("not_configured", "Falta ANTHROPIC_API_KEY: la IA no está configurada en el servidor.");
    }
    return client;
  }

  function baseParams(opts: AiCompleteOptions): Record<string, unknown> {
    return buildAnthropicParams({
      model,
      system: opts.system,
      messages: opts.messages,
      maxTokens: opts.maxTokens ?? 16000,
      effort: opts.effort,
      withServerFallbacks,
    });
  }

  return {
    name: "anthropic",
    model,

    async complete(opts: AiCompleteOptions): Promise<AiResult> {
      try {
        const message = await requireClient().beta.messages.create(baseParams(opts) as unknown as BetaCreateParams);
        return toResult(message as unknown as RawMessageLike);
      } catch (error) {
        throw mapSdkError(error);
      }
    },

    async *stream(opts: AiCompleteOptions): AsyncGenerator<AiStreamEvent, void, unknown> {
      let anthropicStream: BetaMessageStream;
      try {
        anthropicStream = requireClient().beta.messages.stream(baseParams(opts) as unknown as BetaCreateParams);
      } catch (error) {
        throw mapSdkError(error);
      }
      try {
        for await (const event of anthropicStream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            yield { type: "text", text: event.delta.text };
          }
        }
        const message = await anthropicStream.finalMessage();
        yield { type: "done", result: toResult(message as unknown as RawMessageLike) };
      } catch (error) {
        throw mapSdkError(error);
      }
    },

    async completeStructured<T>(opts: AiCompleteOptions, schema: z.ZodType<T>): Promise<AiResult & { parsed: T }> {
      const params: Record<string, unknown> = { ...baseParams(opts), stream: false };
      params.output_config = {
        ...((params.output_config as Record<string, unknown>) ?? {}),
        format: zodOutputFormat(schema),
      };
      try {
        const message = await requireClient().beta.messages.parse(params as unknown as BetaParseParams);
        const result = toResult(message as unknown as RawMessageLike);
        const parsed = (message as unknown as { parsed_output?: T }).parsed_output;
        if (parsed == null) {
          // schema_enforcement_failed o salida no validada: nunca simular éxito.
          throw new AiProviderError("api", "El proveedor de IA no devolvió una salida válida para el esquema solicitado.");
        }
        return { ...result, parsed };
      } catch (error) {
        if (error instanceof AiProviderError) throw error;
        throw mapSdkError(error);
      }
    },
  };
}

/**
 * Devuelve el proveedor activo según env. Lanza AiProviderError honesto si no
 * hay configuración o el proveedor no está implementado. Sin simulaciones.
 */
export function getAiProvider(): AiProvider {
  if (!isAiProviderSupported()) {
    throw new AiProviderError("unsupported_provider", `Proveedor de IA no soportado: "${aiProvider}". Implementados: anthropic.`);
  }
  if (!isAiConfigured()) {
    throw new AiProviderError("not_configured", "La IA no está configurada: faltan variables de entorno (AI_PROVIDER, AI_MODEL, ANTHROPIC_API_KEY).");
  }
  return createAnthropicProvider();
}