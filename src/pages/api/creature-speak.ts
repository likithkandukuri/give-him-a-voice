import type { APIRoute } from 'astro';
import type { CreatureErrorBody, CreatureErrorCode } from '../../lib/creature/types';
import { MAX_SPEAK_CHARS, synthesizeRobotVoice } from '../../lib/creature/server/espeak';
import { takeRateLimit } from '../../lib/creature/server/rateLimit';

/**
 * POST /api/creature-speak — { "text": "..." } in, audio/wav out, spoken by espeak-ng with the
 * robot's exact settings (en-us, speed 140, pitch 30, amplitude 200), so the Talk page sounds
 * like the real robot. Text is never logged or stored. If this fails or is slow, the page
 * falls back to the browser's own voice.
 */
export const prerender = false;

/** The browser gives up after about 5 seconds, so there is no point working longer than this. */
const TIMEOUT_MS = 4_000;
/** JSON wrapper plus 600 characters, even if every character is escaped as \uXXXX (about 3.6 KB). */
const MAX_BODY_BYTES = 4_000;

const error = (code: CreatureErrorCode, message: string, status: number, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify({ error: { code, message } } satisfies CreatureErrorBody), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });

function clientId(request: Request, clientAddress: () => string): string {
  try {
    return clientAddress();
  } catch {
    return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  }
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

  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) {
    return error('message_too_long', 'Request body is too large.', 413);
  }
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) {
    return error('message_too_long', 'Request body is too large.', 413);
  }

  let text: unknown;
  try {
    text = (JSON.parse(raw) as { text?: unknown } | null)?.text;
  } catch {
    return error('invalid_request', 'Request body is not valid JSON.', 400);
  }
  if (typeof text !== 'string' || text.trim().length === 0) {
    return error('invalid_request', '“text” must be a non-empty string.', 400);
  }
  if (text.length > MAX_SPEAK_CHARS) {
    return error('message_too_long', `“text” must be ${MAX_SPEAK_CHARS} characters or fewer.`, 413);
  }

  const limit = takeRateLimit('speak', clientId(request, () => context.clientAddress));
  if (!limit.ok) {
    return error('rate_limited', 'Too many requests. Please wait a moment.', 429, {
      'Retry-After': String(limit.retryAfter),
    });
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const wav = await Promise.race([
      synthesizeRobotVoice(text.replace(/\s+/g, ' ').trim()),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), TIMEOUT_MS);
      }),
    ]);
    return new Response(wav, {
      status: 200,
      headers: {
        'Content-Type': 'audio/wav',
        'Content-Length': String(wav.length),
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err) {
    // Log the failure category only, never the text.
    console.error(`[creature-speak] failed: ${err instanceof Error && err.message === 'timeout' ? 'timeout' : 'synthesis error'}`);
    return error('upstream_error', 'The robot voice is unavailable right now.', 503);
  } finally {
    clearTimeout(timer);
  }
};

export const ALL: APIRoute = () => error('invalid_request', 'Use POST to make speech.', 405, { Allow: 'POST' });
