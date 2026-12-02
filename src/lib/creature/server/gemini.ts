/**
 * SERVER-ONLY. A minimal client for the Gemini Interactions API
 * (POST /v1beta/interactions). Uses fetch, so no SDK is needed.
 * If a model is overloaded or slow, the next model in GEMINI_FALLBACK_MODELS is tried.
 * The API key is read only on the server and never logged.
 */
import { GEMINI_API_KEY, GEMINI_FALLBACK_MODELS, GEMINI_MODEL } from 'astro:env/server';
import { ModelAttemptError, modelOrder, withModelFallback } from './modelFallback';

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/interactions';
/** The API revision the Interactions API docs use in their REST examples. */
const API_REVISION = '2026-05-20';

/** Longest any one model may take before the next is tried. */
export const PER_MODEL_TIMEOUT_MS = 4_000;
/** Longest all models together may take; after that the creature uses an offline line. */
export const TOTAL_TIMEOUT_MS = 9_500;

/**
 * Models that accept thinking_level "minimal". Gemini 4 models (including the default,
 * gemini-4-hydrogen) and gemini-3.8-flash go no lower than "low".
 */
const MINIMAL_THINKING = new Set([
  'gemini-3.6-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3-flash-preview',
  'gemini-robotics-er-2-preview',
]);

export function lowestThinkingLevel(model: string): 'minimal' | 'low' {
  return MINIMAL_THINKING.has(model) ? 'minimal' : 'low';
}

export type GeminiInput =
  | string
  | Array<{ type: 'text'; text: string } | { type: 'audio'; data: string; mime_type: 'audio/wav' }>;

export class GeminiError extends Error {
  readonly kind: 'not_configured' | 'failed' | 'empty';
  constructor(kind: GeminiError['kind'], message: string) {
    super(message);
    this.name = 'GeminiError';
    this.kind = kind;
  }
}

interface AskOptions {
  input: GeminiInput;
  systemInstruction: string;
  /** When set, Gemini must answer with JSON matching this schema. */
  jsonSchema?: Record<string, unknown>;
  maxOutputTokens?: number;
  signal?: AbortSignal;
  /** Prefix for log lines, e.g. "creature". */
  logLabel: string;
}

/** Pulls the final answer out of an Interaction, skipping thought steps. */
function outputText(data: unknown): string {
  if (typeof data !== 'object' || data === null) return '';
  const interaction = data as { output_text?: unknown; steps?: unknown };
  if (typeof interaction.output_text === 'string') return interaction.output_text.trim();
  const steps = Array.isArray(interaction.steps) ? interaction.steps : [];
  return steps
    .filter((step) => step?.type === 'model_output' && Array.isArray(step.content))
    .flatMap((step) => step.content as Array<{ type?: unknown; text?: unknown }>)
    .filter((block) => block?.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text as string)
    .join('')
    .trim();
}

/** One request to one model. Throws ModelAttemptError so the fallback knows whether to move on. */
async function askModel(model: string, options: AskOptions, apiKey: string, signal: AbortSignal): Promise<string> {
  const body = {
    model,
    input: options.input,
    system_instruction: options.systemInstruction,
    // Nothing is kept on Google's side for later retrieval.
    store: false,
    generation_config: {
      thinking_level: lowestThinkingLevel(model),
      max_output_tokens: options.maxOutputTokens ?? 1024,
    },
    ...(options.jsonSchema && {
      response_format: { type: 'text', mime_type: 'application/json', schema: options.jsonSchema },
    }),
  };

  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey, 'Api-Revision': API_REVISION },
    body: JSON.stringify(body),
    signal,
  });
  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    // Google sends the error either as an object or wrapped in a one-item array.
    const payload = (Array.isArray(data) ? data[0] : data) as { error?: { message?: unknown } } | null;
    const message = typeof payload?.error?.message === 'string' ? payload.error.message : 'no message';
    throw new ModelAttemptError(response.status, message);
  }

  const status = (data as { status?: unknown } | null)?.status;
  if (status === 'failed' || status === 'cancelled') throw new ModelAttemptError(500, `Interaction ${status}.`);

  const text = outputText(data);
  if (!text) throw new ModelAttemptError('empty', 'No text in the reply.');
  return text;
}

/**
 * Asks Gemini, falling back through the configured models. Returns the text and which
 * model answered. Logs model names, statuses, and timings only: never keys, messages, or audio.
 */
export async function askGemini(options: AskOptions): Promise<{ text: string; model: string }> {
  if (!GEMINI_API_KEY) throw new GeminiError('not_configured', 'GEMINI_API_KEY is not set.');
  const apiKey = GEMINI_API_KEY;
  const started = Date.now();

  try {
    const { value, model } = await withModelFallback(
      modelOrder(GEMINI_MODEL, GEMINI_FALLBACK_MODELS),
      (model, signal) => askModel(model, options, apiKey, signal),
      {
        perModelMs: PER_MODEL_TIMEOUT_MS,
        totalMs: TOTAL_TIMEOUT_MS,
        signal: options.signal,
        onFailure: (model, error) =>
          console.warn(`[${options.logLabel}] ${model} failed: ${error.status} (${error.message})`),
      },
    );
    console.info(`[${options.logLabel}] answered by ${model} in ${Date.now() - started} ms`);
    return { text: value, model };
  } catch (error) {
    if (error instanceof ModelAttemptError) {
      throw new GeminiError('failed', `no model answered; last status ${error.status}`);
    }
    throw error;
  }
}

/**
 * Makes a reply safe to read aloud: strips stage directions, markdown, and emoji,
 * and keeps at most three sentences.
 */
export function cleanForSpeech(text: string): string {
  const plain = text
    .replace(/\*[^*]{1,80}\*/g, ' ')
    .replace(/[*_#`>~]/g, '')
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  const sentences = plain.match(/[^.!?]+[.!?]+["”’)]*|[^.!?]+$/g) ?? [plain];
  return sentences.slice(0, 3).join(' ').replace(/\s+/g, ' ').trim().slice(0, 600);
}
