// ─── One interface for every AI provider (bring-your-own-key spec) ───────────
//
// The three API routes call `callAi` and never touch an SDK. This is the only
// file that imports @anthropic-ai/sdk or openai. The user's key arrives in the
// request body, is used for one call here, and is never stored or logged.

import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import type { AiProvider } from "./types";

export type { AiProvider } from "./types";

/**
 * Who answers a call: one of the four user-selectable providers, or "custom",
 * the server's own OpenAI-compatible service (AI_BASE_URL / AI_MODEL / AI_API_KEY),
 * for example a DeepSeek model hosted by an inference cloud.
 */
export type AiBackend = AiProvider | "custom";

export interface AiAdapterRequest {
  model: string;
  system: string;
  userMessage: string;
  maxTokens: number;
  /** Only for the "custom" backend: its OpenAI-compatible base URL */
  baseURL?: string;
  tool?: {
    name: string;
    description: string;
    schema: Record<string, unknown>; // JSON Schema object
  };
}

export type AiAdapterResponse =
  | { type: "tool_result"; result: unknown }
  | { type: "text"; text: string };

export const AI_PROVIDERS: AiProvider[] = ["anthropic", "openai", "gemini", "deepseek"];

/**
 * Model per provider. The spec named gpt-4o, gemini-2.0-flash and deepseek-chat;
 * DeepSeek switched deepseek-chat off on 24 July 2026 and OpenAI switches gpt-4o
 * off on 14 January 2027, during judging, so these follow Hiro's current models.
 * Claude is the current Sonnet: strong enough for an autopsy, and kinder to a
 * user paying with their own key than Opus.
 * The Gemini entry is a fallback: the newest stable Flash model the key can use
 * is looked up on each call (see geminiModelFor), because Google retires names fast.
 */
export const DEFAULT_MODEL: Record<AiProvider, string> = {
  anthropic: "claude-sonnet-5-5",
  openai: "gpt-5",
  gemini: "gemini-2.5-flash",
  deepseek: "deepseek-flash",
};

/** Coroner-voice messages for provider failures (coroner-voice.md) */
export const CORONER_MESSAGES = {
  auth: "The coroner's credentials were refused. Check that your API key is correct, then try again.",
  rateLimit: "The coroner is overwhelmed with bodies. Wait a minute and try again.",
  server: "The morgue is closed for repairs. Try again in a few minutes.",
  generic: "The coroner's quill ran dry. Check your connection and try again.",
} as const;

/** An error whose message is safe to show the user, with the HTTP status to send */
export class CoronerError extends Error {
  constructor(message: string, readonly status: number = 500) {
    super(message);
    this.name = "CoronerError";
  }
}

// ─── Key and provider choice (pure) ──────────────────────────────────────────

/** The user's key when present, otherwise the server's, otherwise null */
export function resolveApiKey(
  userKey: string | undefined,
  serverKey: string | undefined
): string | null {
  if (userKey && userKey.length > 0) return userKey;
  if (serverKey && serverKey.length > 0) return serverKey;
  return null;
}

/** The requested provider, but only with a user key; the server key is always Anthropic */
export function selectProvider(
  bodyProvider: string | undefined,
  hasUserKey: boolean
): AiProvider {
  if (hasUserKey && bodyProvider && AI_PROVIDERS.includes(bodyProvider as AiProvider)) {
    return bodyProvider as AiProvider;
  }
  return "anthropic";
}

/** Everything a route needs to make one call */
export interface AiTarget {
  provider: AiBackend;
  apiKey: string;
  model: string;
  baseURL?: string;
}

/**
 * Picks who answers a request (pure). In order:
 * 1. the user's own key, with the provider they chose;
 * 2. the server's OpenAI-compatible service, when AI_BASE_URL, AI_MODEL and
 *    AI_API_KEY are all set;
 * 3. the server's ANTHROPIC_API_KEY;
 * otherwise null (the route answers with missingKeyResponse).
 */
export function resolveAiTarget(
  userKey: string | undefined,
  bodyProvider: string | undefined,
  env: Record<string, string | undefined>
): AiTarget | null {
  const custom = env.AI_BASE_URL && env.AI_MODEL && env.AI_API_KEY ? env : null;
  const key = resolveApiKey(userKey, custom ? custom.AI_API_KEY : env.ANTHROPIC_API_KEY);
  if (!key) return null;

  if (userKey) {
    const provider = selectProvider(bodyProvider, true);
    return { provider, apiKey: key, model: DEFAULT_MODEL[provider] };
  }
  if (custom) {
    return { provider: "custom", apiKey: key, model: custom.AI_MODEL!, baseURL: custom.AI_BASE_URL };
  }
  return { provider: "anthropic", apiKey: key, model: DEFAULT_MODEL.anthropic };
}

// ─── OpenAI-compatible request building (pure, tested) ───────────────────────

type OpenAiCompatible = Exclude<AiBackend, "anthropic">;

export const OPENAI_COMPATIBLE_BASE_URL: Record<Exclude<AiProvider, "anthropic">, string | undefined> = {
  openai: undefined, // the SDK's default, https://api.openai.com/v1
  gemini: "https://generativelanguage.googleapis.com/v1beta/openai/",
  deepseek: "https://api.deepseek.com",
};

/**
 * Chat Completions parameters for an OpenAI-compatible provider, with each
 * provider's quirks (the same ones Hiro handles in its openai.js):
 * - OpenAI reasoning models (gpt-5, o-series) take max_completion_tokens, spend
 *   part of it thinking, and reject max_tokens.
 * - DeepSeek's current models think unless told not to, and the thinking counts
 *   against max_tokens, so it is switched off.
 * - Gemini Flash thinks by default too; a short budget can be used up before it
 *   answers, so it gets at least 8,192 tokens.
 * - A custom service gets exactly 8,192: enough for a model that thinks first,
 *   and within the output cap most hosts set. No provider-specific fields are sent.
 */
export function buildOpenAiCompatibleParams(
  provider: OpenAiCompatible,
  model: string,
  request: AiAdapterRequest
): Record<string, unknown> {
  const params: Record<string, unknown> = {
    model,
    messages: [
      { role: "system", content: request.system },
      { role: "user", content: request.userMessage },
    ],
  };

  if (request.tool) {
    params.tools = [
      {
        type: "function",
        function: {
          name: request.tool.name,
          description: request.tool.description,
          parameters: request.tool.schema,
        },
      },
    ];
    params.tool_choice = { type: "function", function: { name: request.tool.name } };
  }

  if (provider === "openai" && /^(gpt-5|o\d)/i.test(model)) {
    params.max_completion_tokens = request.maxTokens + 4000;
    params.reasoning_effort = "low";
  } else if (provider === "deepseek") {
    params.max_tokens = Math.min(request.maxTokens, 8192);
    params.thinking = { type: "disabled" };
  } else if (provider === "gemini") {
    params.max_tokens = Math.max(request.maxTokens, 8192);
  } else if (provider === "custom") {
    params.max_tokens = 8192;
  } else {
    params.max_tokens = request.maxTokens;
  }

  return params;
}

/**
 * The newest stable "gemini-N(.N)-flash" model in a list of model ids, or ""
 * (ported from Hiro's pickGeminiDefault). Versions compare part by part, so
 * 3.10 beats 3.8.
 */
export function pickGeminiModel(ids: string[]): string {
  const version = (id: string) =>
    ((id.match(/^gemini-(\d+(?:\.\d+)*)/) || [])[1] || "0").split(".").map(Number);
  const newerFirst = (a: string, b: string) => {
    const [va, vb] = [version(a), version(b)];
    for (let i = 0; i < Math.max(va.length, vb.length); i++) {
      const diff = (vb[i] ?? 0) - (va[i] ?? 0);
      if (diff !== 0) return diff;
    }
    return 0;
  };
  const stable = ids.filter((id) => /^gemini-\d+(\.\d+)*-flash$/.test(id));
  return stable.sort(newerFirst)[0] ?? "";
}

// ─── The call ────────────────────────────────────────────────────────────────

/**
 * The same request with the tool replaced by an instruction to reply with JSON,
 * for hosts that don't support (forced) tool calls. Routes read the reply with parseModelJson.
 */
export function jsonInsteadOfTool(request: AiAdapterRequest): AiAdapterRequest {
  if (!request.tool) return request;
  return {
    ...request,
    tool: undefined,
    system: `${request.system}\n\nReply with one JSON object and nothing else. It must match this JSON Schema:\n${JSON.stringify(request.tool.schema)}`,
  };
}

/** Calls the provider; every failure becomes a CoronerError with a user-safe message */
export async function callAi(
  provider: AiBackend,
  apiKey: string,
  request: AiAdapterRequest
): Promise<AiAdapterResponse> {
  try {
    return provider === "anthropic"
      ? await callAnthropic(apiKey, request)
      : await callOpenAiCompatible(provider, apiKey, request);
  } catch (err) {
    throw toCoronerError(err, provider);
  }
}

async function callAnthropic(
  apiKey: string,
  request: AiAdapterRequest
): Promise<AiAdapterResponse> {
  const client = new Anthropic({ apiKey });
  const response = await client.messages.create({
    model: request.model,
    max_tokens: request.maxTokens,
    system: request.system,
    messages: [{ role: "user", content: request.userMessage }],
    ...(request.tool
      ? {
          tools: [
            {
              name: request.tool.name,
              description: request.tool.description,
              input_schema: request.tool.schema as Anthropic.Tool.InputSchema,
            },
          ],
          tool_choice: { type: "auto" as const },
        }
      : {}),
  });

  if (request.tool) {
    const toolUse = response.content.find((b) => b.type === "tool_use");
    if (toolUse && toolUse.type === "tool_use") {
      return { type: "tool_result", result: toolUse.input };
    }
  }
  const text = response.content.find((b) => b.type === "text");
  return { type: "text", text: text && text.type === "text" ? text.text : "" };
}

async function callOpenAiCompatible(
  provider: OpenAiCompatible,
  apiKey: string,
  request: AiAdapterRequest
): Promise<AiAdapterResponse> {
  const baseURL = provider === "custom" ? request.baseURL : OPENAI_COMPATIBLE_BASE_URL[provider];
  if (provider === "custom" && !baseURL) {
    throw new CoronerError(
      "The coroner's address is missing. Set AI_BASE_URL on the server, then try again."
    );
  }
  const client = new OpenAI({ apiKey, ...(baseURL ? { baseURL } : {}) });
  const model =
    provider === "gemini" ? await geminiModelFor(apiKey, request.model) : request.model;
  const create = (req: AiAdapterRequest) =>
    client.chat.completions.create(
      buildOpenAiCompatibleParams(provider, model, req) as unknown as OpenAI.ChatCompletionCreateParamsNonStreaming
    );

  let completion;
  try {
    completion = await create(request);
  } catch (err) {
    // Some hosts reject tool calls (or forcing one) with a 400. Ask once for
    // plain JSON instead; a bad key (Google answers 400 for that too) is not retried.
    const toolRejected =
      request.tool && err instanceof OpenAI.BadRequestError && !/api key/i.test(err.message);
    if (!toolRejected) throw err;
    completion = await create(jsonInsteadOfTool(request));
  }
  const message = completion.choices[0]?.message;

  if (request.tool) {
    const call = message?.tool_calls?.[0];
    if (call && call.type === "function") {
      try {
        return { type: "tool_result", result: JSON.parse(call.function.arguments) };
      } catch {
        // Malformed arguments: fall through to the text, which the route validates
      }
    }
  }
  return { type: "text", text: message?.content ?? "" };
}

/**
 * The newest stable Flash model this Gemini key can use, or the fallback.
 * Listing models is free; nothing is cached, so the key is never kept.
 */
async function geminiModelFor(apiKey: string, fallback: string): Promise<string> {
  try {
    const res = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000",
      { headers: { "x-goog-api-key": apiKey } }
    );
    if (!res.ok) return fallback;
    const body = (await res.json()) as {
      models?: { name?: string; supportedGenerationMethods?: string[] }[];
    };
    const ids = (body.models ?? [])
      .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
      .map((m) => String(m.name ?? "").replace(/^models\//, ""));
    return pickGeminiModel(ids) || fallback;
  } catch {
    return fallback;
  }
}

/**
 * Maps any SDK or network failure to a CoronerError. Logs only the error name
 * and status: some providers echo part of a rejected key in their message.
 */
function toCoronerError(err: unknown, provider: AiBackend): CoronerError {
  if (err instanceof CoronerError) return err;

  const status =
    err instanceof Anthropic.APIError || err instanceof OpenAI.APIError
      ? err.status
      : undefined;
  const message = err instanceof Error ? err.message : "";

  // Google answers a bad key with 400 "API key not valid"
  if (status === 401 || status === 403 || (status === 400 && /api key/i.test(message))) {
    return new CoronerError(CORONER_MESSAGES.auth, 401);
  }
  if (status === 429) return new CoronerError(CORONER_MESSAGES.rateLimit, 429);
  if (status !== undefined && status >= 500) {
    return new CoronerError(CORONER_MESSAGES.server, 503);
  }

  console.error(
    `AI provider error (${provider}):`,
    err instanceof Error ? err.name : typeof err,
    status ?? ""
  );
  return new CoronerError(CORONER_MESSAGES.generic, 500);
}
