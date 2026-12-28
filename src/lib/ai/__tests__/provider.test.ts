import { describe, it, expect } from "vitest";
import { z } from "zod";
import {
  AiProviderError,
  buildAnthropicParams,
  createAnthropicProvider,
  getAiProvider,
} from "../provider";

// --- Helpers de fetch simulado ---

interface CapturedRequest {
  url: string;
  body: Record<string, unknown>;
  headers: Headers;
}

function jsonOk(payload: Record<string, unknown>): Response {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

function jsonError(status: number, type: string): Response {
  return new Response(
    JSON.stringify({ type: "error", error: { type, message: "mock error" } }),
    { status, headers: { "content-type": "application/json" } },
  );
}

/** Respuesta SSE completa que el SDK del proveedor sabe reconstruir. */
function sseOk(textChunks: string[], usage = { input_tokens: 100, output_tokens: 50 }): Response {
  const events: Record<string, unknown>[] = [
    {
      type: "message_start",
      message: {
        id: "msg_test",
        type: "message",
        role: "assistant",
        content: [],
        model: "claude-sonnet-5-6",
        usage: { input_tokens: usage.input_tokens, output_tokens: 0 },
      },
    },
    { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
    ...textChunks.map((text) => ({
      type: "content_block_delta",
      index: 0,
      delta: { type: "text_delta", text },
    })),
    { type: "content_block_stop", index: 0 },
    { type: "message_delta", delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: usage.output_tokens } },
    { type: "message_stop" },
  ];
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const ev of events) {
        controller.enqueue(encoder.encode(`event: ${ev.type}\ndata: ${JSON.stringify(ev)}\n\n`));
      }
      controller.close();
    },
  });
  return new Response(stream, { status: 200, headers: { "content-type": "text/event-stream" } });
}

function messageOk(text: string, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: "msg_test",
    type: "message",
    role: "assistant",
    content: [{ type: "text", text }],
    model: "claude-sonnet-5-6",
    stop_reason: "end_turn",
    usage: { input_tokens: 1000, output_tokens: 500 },
    ...extra,
  };
}

const chatOpts = { system: "SYS", messages: [{ role: "user" as const, content: "hola" }] };

// --- buildAnthropicParams (pura) ---

describe("buildAnthropicParams", () => {
  const base = { model: "claude-sonnet-5-6", system: "SYS", messages: [{ role: "user" as const, content: "hola" }], maxTokens: 16000, withServerFallbacks: false };

  it("no envía temperature/top_p/top_k ni thinking (400 en modelos actuales)", () => {
    const params = buildAnthropicParams(base);
    expect(params).not.toHaveProperty("temperature");
    expect(params).not.toHaveProperty("top_p");
    expect(params).not.toHaveProperty("top_k");
    expect(params).not.toHaveProperty("thinking");
  });

  it("incluye model, max_tokens, system y messages con el shape de la API", () => {
    const params = buildAnthropicParams(base);
    expect(params.model).toBe("claude-sonnet-5-6");
    expect(params.max_tokens).toBe(16000);
    expect(params.system).toBe("SYS");
    expect(params.messages).toEqual([{ role: "user", content: "hola" }]);
  });

  it("envía effort explícito en output_config cuando se pide", () => {
    const params = buildAnthropicParams({ ...base, effort: "high" });
    expect(params.output_config).toEqual({ effort: "high" });
    expect(buildAnthropicParams(base)).not.toHaveProperty("output_config");
  });

  it("añade betas + fallbacks 'default' solo con withServerFallbacks", () => {
    const withFb = buildAnthropicParams({ ...base, withServerFallbacks: true });
    expect(withFb.betas).toEqual(["server-side-fallback-2026-07-01"]);
    expect(withFb.fallbacks).toBe("default");
    const without = buildAnthropicParams(base);
    expect(without).not.toHaveProperty("betas");
    expect(without).not.toHaveProperty("fallbacks");
  });
});

// --- createAnthropicProvider con fetch simulado ---

describe("createAnthropicProvider — complete()", () => {
  it("extrae texto, uso y coste estimado del modelo", async () => {
    const provider = createAnthropicProvider({
      apiKey: "test-key-1",
      model: "claude-sonnet-5-6",
      fetchImpl: async () => jsonOk(messageOk("respuesta de prueba")),
    });
    const result = await provider.complete(chatOpts);
    expect(result.text).toBe("respuesta de prueba");
    expect(result.usage.inputTokens).toBe(1000);
    expect(result.usage.outputTokens).toBe(500);
    // sonnet-5-6: 2/10 USD por MTok → 1000*2/1e6 + 500*10/1e6 = 0.007
    expect(result.usage.costUsd).toBe(0.007);
    expect(result.refusal).toBeNull();
  });

  it("marca refusal cuando stop_reason es 'refusal'", async () => {
    const provider = createAnthropicProvider({
      apiKey: "test-key-2",
      model: "claude-sonnet-5-6",
      fetchImpl: async () =>
        jsonOk(messageOk("", { stop_reason: "refusal", stop_details: { type: "refusal", category: "disallowed_content" } })),
    });
    const result = await provider.complete(chatOpts);
    expect(result.refusal).toBe("disallowed_content");
  });

  it("coste null para modelos desconocidos de la tabla de precios", async () => {
    const provider = createAnthropicProvider({
      apiKey: "test-key-3",
      model: "claude-modelo-inexistente",
      fetchImpl: async () =>
        jsonOk({ ...messageOk("x"), model: "claude-modelo-inexistente" }),
    });
    const result = await provider.complete(chatOpts);
    expect(result.usage.costUsd).toBeNull();
  });

  it("mapea 401 → auth y 429 → rate_limit (con reintentos del SDK)", async () => {
    let calls401 = 0;
    const authProvider = createAnthropicProvider({
      apiKey: "test-key-4",
      model: "claude-sonnet-5-6",
      fetchImpl: async () => {
        calls401 += 1;
        return jsonError(401, "authentication_error");
      },
    });
    await expect(authProvider.complete(chatOpts)).rejects.toMatchObject({ kind: "auth" });
    expect(calls401).toBe(1); // 401 no se reintenta

    let calls429 = 0;
    const rateProvider = createAnthropicProvider({
      apiKey: "test-key-5",
      model: "claude-sonnet-5-6",
      fetchImpl: async () => {
        calls429 += 1;
        return jsonError(429, "rate_limit_error");
      },
    });
    await expect(rateProvider.complete(chatOpts)).rejects.toMatchObject({ kind: "rate_limit" });
    expect(calls429).toBe(3); // maxRetries: 2 → 3 intentos
  });

  it("los modelos 5.x envían el beta de fallbacks; los modelos antiguos no", async () => {
    const captured5x: CapturedRequest[] = [];
    const provider5x = createAnthropicProvider({
      apiKey: "test-key-6",
      model: "claude-sonnet-5-6",
      fetchImpl: async (_url: unknown, init?: RequestInit) => {
        captured5x.push({ url: "", body: JSON.parse(String(init?.body)), headers: new Headers(init?.headers ?? undefined) });
        return jsonOk(messageOk("ok"));
      },
    });
    await provider5x.complete(chatOpts);
    expect(captured5x[0].body.fallbacks).toBe("default");
    expect(String(captured5x[0].headers.get("anthropic-beta") ?? "")).toContain("server-side-fallback-2026-07-01");

    const capturedOld: CapturedRequest[] = [];
    const providerOld = createAnthropicProvider({
      apiKey: "test-key-7",
      model: "claude-sonnet-4-6",
      fetchImpl: async (_url: unknown, init?: RequestInit) => {
        capturedOld.push({ url: "", body: JSON.parse(String(init?.body)), headers: new Headers(init?.headers ?? undefined) });
        return jsonOk(messageOk("ok"));
      },
    });
    await providerOld.complete(chatOpts);
    expect(capturedOld[0].body).not.toHaveProperty("fallbacks");
    expect(String(capturedOld[0].headers.get("anthropic-beta") ?? "")).not.toContain("server-side-fallback");
  });
});

describe("createAnthropicProvider — stream()", () => {
  it("emite deltas de texto y un evento done con el resultado final", async () => {
    const provider = createAnthropicProvider({
      apiKey: "test-key-8",
      model: "claude-sonnet-5-6",
      fetchImpl: async () => sseOk(["hola ", "mundo"]),
    });
    const events: { type: string; text?: string }[] = [];
    let finalResult: { text: string } | null = null;
    for await (const ev of provider.stream(chatOpts)) {
      events.push(ev as { type: string; text?: string });
      if (ev.type === "done") finalResult = ev.result;
    }
    expect(events.filter((e) => e.type === "text").map((e) => e.text)).toEqual(["hola ", "mundo"]);
    expect(finalResult).not.toBeNull();
    expect(finalResult!.text).toBe("hola mundo");
  });
});

describe("createAnthropicProvider — completeStructured()", () => {
  it("valida la salida contra el Zod schema y expone parsed", async () => {
    const schema = z.object({ hypotheses: z.array(z.string()), recommendations: z.array(z.string()), data_gaps: z.array(z.string()) });
    const payload = { hypotheses: ["h1"], recommendations: ["r1"], data_gaps: [] };
    const provider = createAnthropicProvider({
      apiKey: "test-key-9",
      model: "claude-sonnet-5-6",
      fetchImpl: async () => jsonOk(messageOk(JSON.stringify(payload))),
    });
    const { parsed } = await provider.completeStructured(chatOpts, schema);
    expect(parsed).toEqual(payload);
  });
});

describe("getAiProvider", () => {
  it("lanza not_configured honesto cuando faltan variables de entorno", () => {
    // En los tests no hay AI_MODEL/ANTHROPIC_API_KEY → debe fallar sin simular.
    expect(() => getAiProvider()).toThrow(AiProviderError);
    try {
      getAiProvider();
    } catch (error) {
      expect((error as AiProviderError).kind).toBe("not_configured");
    }
  });
});