/**
 * SERVER-ONLY. A minimal client for the Gemini Interactions API
 * (POST /v1beta/interactions). Uses fetch, so no SDK is needed.
 * The API key is read only on the server and never logged.
 */
import { GEMINI_API_KEY, GEMINI_MODEL } from 'astro:env/server';

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/interactions';
/** The API revision the Interactions API docs use in their REST examples. */
const API_REVISION = '2026-05-20';

/** Both endpoints give up on Gemini after this long and use an offline line instead. */
export const GEMINI_TIMEOUT_MS = 8_000;

/**
 * Models that accept thinking_level "minimal". Gemini 4 models (including the default,
 * gemini-4-hydrogen) go no lower than "low".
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
  readonly kind: 'not_configured' | 'timeout' | 'upstream' | 'empty';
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

/** Sends one stateless interaction to Gemini and returns its text output. */
export async function askGemini({ input, systemInstruction, jsonSchema, maxOutputTokens = 1024, signal }: AskOptions) {
  if (!GEMINI_API_KEY) throw new GeminiError('not_configured', 'GEMINI_API_KEY is not set.');

  const timeout = AbortSignal.timeout(GEMINI_TIMEOUT_MS);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;

  const body = {
    model: GEMINI_MODEL,
    input,
    system_instruction: systemInstruction,
    // Nothing is kept on Google's side for later retrieval.
    store: false,
    generation_config: {
      thinking_level: lowestThinkingLevel(GEMINI_MODEL),
      max_output_tokens: maxOutputTokens,
    },
    ...(jsonSchema && {
      response_format: { type: 'text', mime_type: 'application/json', schema: jsonSchema },
    }),
  };

  let response: Response;
  try {
    response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': GEMINI_API_KEY,
        'Api-Revision': API_REVISION,
      },
      body: JSON.stringify(body),
      signal: combined,
    });
  } catch (error) {
    if (timeout.aborted) throw new GeminiError('timeout', `Gemini took longer than ${GEMINI_TIMEOUT_MS} ms.`);
    throw error;
  }

  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    // Log the status and Google's error message only: never the conversation.
    // Google sends the error either as an object or wrapped in a one-item array.
    const payload = (Array.isArray(data) ? data[0] : data) as { error?: { message?: unknown } } | null;
    const message = payload?.error?.message;
    throw new GeminiError('upstream', `Gemini returned ${response.status}${typeof message === 'string' ? `: ${message}` : ''}`);
  }

  const status = (data as { status?: unknown } | null)?.status;
  if (status === 'failed' || status === 'cancelled') {
    throw new GeminiError('upstream', `Gemini interaction ${status}.`);
  }

  const text = outputText(data);
  if (!text) throw new GeminiError('empty', 'Gemini returned no text.');
  return text;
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
