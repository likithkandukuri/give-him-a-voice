import type { APIRoute } from 'astro';
import { LIMITS, validateCreatureRequest } from '../../lib/creature/validation';
import type { ConversationTurn, CreatureErrorBody, CreatureErrorCode, CreatureReply } from '../../lib/creature/types';
import { CREATURE_SYSTEM_PROMPT } from '../../lib/creature/server/persona';
import { askGemini, cleanForSpeech, GeminiError } from '../../lib/creature/server/gemini';
import { takeRateLimit } from '../../lib/creature/server/rateLimit';
import { pickOfflineLine } from '../../lib/creature/offlineLines';

/**
 * POST /api/creature — the Talk page. Text in, the creature's reply out, from Google Gemini.
 * Models are tried in order (GEMINI_MODEL, then GEMINI_FALLBACK_MODELS). Only if every model
 * fails within the time limit is the reply an offline creature line (source "offline").
 * The X-Creature-Model header names the model that answered. Conversation content is never logged.
 */
export const prerender = false;

const json = (body: unknown, status: number, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });

const error = (code: CreatureErrorCode, message: string, status: number, headers?: Record<string, string>) =>
  json({ error: { code, message } } satisfies CreatureErrorBody, status, headers);

function clientId(request: Request, clientAddress: () => string): string {
  try {
    return clientAddress();
  } catch {
    return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  }
}

/** The conversation so far, written out as one prompt (the API call itself is stateless). */
function buildInput(message: string, history: ConversationTurn[]): string {
  const transcript = history
    .map((turn) => `${turn.role === 'visitor' ? 'Visitor' : 'Creature'}: ${turn.content}`)
    .join('\n');
  return transcript
    ? `The conversation so far:\n${transcript}\n\nThe visitor now says: ${message}`
    : `The visitor says: ${message}`;
}

export const POST: APIRoute = async (context) => {
  const { request } = context;

  // Browsers must call from this site.
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) {
    return error('forbidden', 'Requests from other websites are not allowed.', 403);
  }

  if (!request.headers.get('content-type')?.includes('application/json')) {
    return error('invalid_request', 'Send the request as application/json.', 415);
  }

  // Reject oversized bodies, whether or not Content-Length is declared.
  if (Number(request.headers.get('content-length') ?? 0) > LIMITS.maxBodyBytes) {
    return error('message_too_long', 'Request body is too large.', 413);
  }
  const raw = await request.text();
  if (raw.length > LIMITS.maxBodyBytes) {
    return error('message_too_long', 'Request body is too large.', 413);
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return error('invalid_request', 'Request body is not valid JSON.', 400);
  }

  const result = validateCreatureRequest(body);
  if (!result.ok) {
    return error(result.code, result.message, result.code === 'message_too_long' ? 413 : 400);
  }

  const limit = takeRateLimit('visitor', clientId(request, () => context.clientAddress));
  if (!limit.ok) {
    return error('rate_limited', 'The creature needs a moment before answering again.', 429, {
      'Retry-After': String(limit.retryAfter),
    });
  }

  try {
    const { text, model } = await askGemini({
      input: buildInput(result.value.message, result.value.history),
      systemInstruction: CREATURE_SYSTEM_PROMPT,
      signal: request.signal,
      logLabel: 'creature',
    });
    const reply = cleanForSpeech(text);
    if (!reply) throw new GeminiError('empty', 'Reply was empty after cleaning.');
    return json({ reply, source: 'ai' } satisfies CreatureReply, 200, { 'X-Creature-Model': model });
  } catch (err) {
    // Log the failure category only, never the conversation.
    console.error(`[creature] offline line used: ${err instanceof GeminiError ? `${err.kind}: ${err.message}` : 'unexpected failure'}`);
    return json({ reply: pickOfflineLine(), source: 'offline' } satisfies CreatureReply, 200, { 'X-Creature-Model': 'offline' });
  }
};

export const ALL: APIRoute = () => error('invalid_request', 'Use POST to talk to the creature.', 405, { Allow: 'POST' });
