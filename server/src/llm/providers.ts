import { z } from "zod";

export interface LLMRequestOptions {
  system?: string;
  prompt: string;
  temperature?: number;
  maxTokens?: number;
}

export interface LLMProvider {
  readonly name: string;
  isConfigured(): boolean;
  generateText(opts: LLMRequestOptions): Promise<string>;
}

/** Extract a JSON object/array from an LLM response that may include markdown fences. */
export function extractJsonString(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) return fenced[1].trim();
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

export class RateLimitError extends Error {
  constructor(
    message: string,
    public retryAfterMs = 1500,
  ) {
    super(message);
    this.name = "RateLimitError";
  }
}

export class GeminiProvider implements LLMProvider {
  readonly name = "gemini";

  private get apiKey(): string {
    return process.env.GEMINI_API_KEY?.trim() ?? "";
  }

  private get model(): string {
    return process.env.GEMINI_MODEL?.trim() || "gemini-3.1-flash-lite";
  }

  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  async generateText(opts: LLMRequestOptions): Promise<string> {
    if (!this.isConfigured()) {
      throw new Error("GEMINI_API_KEY is not configured");
    }
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      this.model,
    )}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

    const body: Record<string, unknown> = {
      contents: [{ role: "user", parts: [{ text: opts.prompt }] }],
      generationConfig: {
        temperature: opts.temperature ?? 0.2,
        maxOutputTokens: opts.maxTokens ?? 2048,
        responseMimeType: "application/json",
      },
    };
    if (opts.system) {
      body.systemInstruction = { parts: [{ text: opts.system }] };
    }

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (res.status === 429) {
      throw new RateLimitError("Gemini rate limit exceeded (429)");
    }
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`Gemini API error (${res.status}): ${txt.slice(0, 300)}`);
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error("Gemini returned empty response");
    return text;
  }
}

export class GroqProvider implements LLMProvider {
  readonly name = "groq";

  private get apiKey(): string {
    return process.env.GROQ_API_KEY?.trim() ?? "";
  }

  private get model(): string {
    return process.env.GROQ_MODEL?.trim() || "llama-3.3-70b-versatile";
  }

  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  async generateText(opts: LLMRequestOptions): Promise<string> {
    if (!this.isConfigured()) {
      throw new Error("GROQ_API_KEY is not configured");
    }

    const messages: Array<{ role: string; content: string }> = [];
    if (opts.system) messages.push({ role: "system", content: opts.system });
    messages.push({ role: "user", content: opts.prompt });

    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages,
        temperature: opts.temperature ?? 0.2,
        max_tokens: opts.maxTokens ?? 2048,
        response_format: { type: "json_object" },
      }),
    });

    if (res.status === 429) {
      throw new RateLimitError("Groq rate limit exceeded (429)");
    }
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`Groq API error (${res.status}): ${txt.slice(0, 300)}`);
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data.choices?.[0]?.message?.content;
    if (!text) throw new Error("Groq returned empty response");
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Simple serial request queue with exponential backoff on 429 and automatic provider fallback.
 */
export class LLMRouter {
  private providers: LLMProvider[];
  private queue: Promise<void> = Promise.resolve();

  constructor(providers?: LLMProvider[]) {
    this.providers = providers ?? [new GeminiProvider(), new GroqProvider()];
  }

  hasConfiguredProvider(): boolean {
    return this.providers.some((p) => p.isConfigured());
  }

  getStatus() {
    return this.providers.map((p) => ({ name: p.name, configured: p.isConfigured() }));
  }

  async generateJson<T>(
    opts: LLMRequestOptions,
    schema: z.ZodType<T>,
    options: { maxRetriesPerProvider?: number; baseDelayMs?: number } = {},
  ): Promise<{ data: T; provider: string }> {
    const active = this.providers.filter((p) => p.isConfigured());
    if (active.length === 0) {
      throw new Error("No LLM provider configured (set GEMINI_API_KEY or GROQ_API_KEY).");
    }

    const maxRetries = options.maxRetriesPerProvider ?? 2;
    const baseDelayMs = options.baseDelayMs ?? 400;

    let resultValue!: { data: T; provider: string };
    let lastError: unknown;

    const run = async () => {
      for (const provider of active) {
        for (let attempt = 0; attempt <= maxRetries; attempt++) {
          try {
            const raw = await provider.generateText(opts);
            const jsonStr = extractJsonString(raw);
            const parsedJson = JSON.parse(jsonStr) as unknown;
            const validated = schema.safeParse(parsedJson);
            if (!validated.success) {
              throw new Error(`Schema validation failed: ${validated.error.message}`);
            }
            resultValue = { data: validated.data, provider: provider.name };
            return;
          } catch (err) {
            lastError = err;
            const is429 = err instanceof RateLimitError;
            if (attempt < maxRetries && is429) {
              const delay = baseDelayMs * Math.pow(2, attempt) + Math.floor(Math.random() * 150);
              await sleep(delay);
              continue;
            }
            // Retry once on transient/invalid JSON, otherwise fall back to next provider
            if (attempt === 0 && !is429) {
              await sleep(200);
              continue;
            }
            break;
          }
        }
      }
      throw lastError instanceof Error ? lastError : new Error("All LLM providers failed");
    };

    // Serialize through queue to avoid bursting free-tier quotas
    const ticket = this.queue.then(run, run);
    this.queue = ticket.catch(() => {});
    await ticket;
    return resultValue;
  }
}

export const defaultLlmRouter = new LLMRouter();

export interface WhisperResult {
  transcript: string;
  wordTimestamps: Array<{ word: string; start: number; end: number }>;
  durationSec?: number;
}

/**
 * Transcribe audio buffer via Groq Whisper API.
 */
export async function transcribeWithGroqWhisper(
  audioBuffer: Buffer,
  mimeType: string,
  filename = "recording.webm",
): Promise<WhisperResult> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is not configured for Whisper transcription");
  }
  const model = process.env.GROQ_WHISPER_MODEL?.trim() || "whisper-large-v3";

  const form = new FormData();
  const blob = new Blob([new Uint8Array(audioBuffer)], { type: mimeType || "audio/webm" });
  form.append("file", blob, filename);
  form.append("model", model);
  form.append("language", "en");
  form.append("response_format", "verbose_json");
  form.append("timestamp_granularities[]", "word");

  const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });

  if (res.status === 429) {
    throw new RateLimitError("Groq Whisper rate limit exceeded (429)");
  }
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`Groq Whisper error (${res.status}): ${txt.slice(0, 300)}`);
  }

  const data = (await res.json()) as {
    text?: string;
    duration?: number;
    words?: Array<{ word: string; start: number; end: number }>;
  };

  return {
    transcript: (data.text ?? "").trim(),
    wordTimestamps: data.words ?? [],
    durationSec: data.duration,
  };
}
