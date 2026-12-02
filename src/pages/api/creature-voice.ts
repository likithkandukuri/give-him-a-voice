import type { APIRoute } from 'astro';
import { createHash, timingSafeEqual } from 'node:crypto';
import { DEVICE_KEY } from 'astro:env/server';
import { CREATURE_SYSTEM_PROMPT, VOICE_TASK } from '../../lib/creature/server/persona';
import { askGemini, cleanForSpeech, GeminiError } from '../../lib/creature/server/gemini';
import { takeRateLimit } from '../../lib/creature/server/rateLimit';
import { pickOfflineLine } from '../../lib/creature/offlineLines';

/**
 * POST /api/creature-voice — the Raspberry Pi robot.
 *
 * Body: a 16 kHz mono WAV recording (Content-Type: audio/wav).
 * Header: X-Device-Key, which must match DEVICE_KEY, or the answer is 401.
 * Response: {"heard": "...", "reply": "..."}. The audio goes straight to Gemini,
 * which both hears the question and answers it. Models are tried in order (GEMINI_MODEL,
 * then GEMINI_FALLBACK_MODELS); only if every model fails is the reply an offline creature
 * line with "offline": true, so the robot never goes silent. The X-Creature-Model header
 * names the model that answered. Audio and transcripts are never logged or stored.
 */
export const prerender = false;

/** About 60 seconds of 16 kHz mono 16-bit audio. */
const MAX_AUDIO_BYTES = 2_000_000;

const HEARD_REPLY_SCHEMA = {
  type: 'object',
  properties: {
    heard: { type: 'string', description: 'What the visitor said.' },
    reply: { type: 'string', description: 'The creature’s spoken answer.' },
  },
  required: ['heard', 'reply'],
};

interface VoiceReply {
  heard: string;
  reply: string;
  offline?: true;
}

const json = (body: unknown, status: number, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });

const offline = (heard = '') =>
  json({ heard, reply: pickOfflineLine(), offline: true } satisfies VoiceReply, 200, { 'X-Creature-Model': 'offline' });

function sameSecret(a: string, b: string): boolean {
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}

function isWav(bytes: Uint8Array): boolean {
  const tag = (start: number) => String.fromCharCode(...bytes.subarray(start, start + 4));
  return bytes.length > 44 && tag(0) === 'RIFF' && tag(8) === 'WAVE';
}

export const POST: APIRoute = async ({ request }) => {
  const key = request.headers.get('x-device-key');
  if (!DEVICE_KEY || !key || !sameSecret(key, DEVICE_KEY)) {
    return json({ error: 'Unknown or missing device key.' }, 401);
  }

  if (!takeRateLimit('device', 'robot').ok) return offline();

  if (Number(request.headers.get('content-length') ?? 0) > MAX_AUDIO_BYTES) return offline();

  let audio: Uint8Array;
  try {
    audio = new Uint8Array(await request.arrayBuffer());
  } catch {
    return offline();
  }
  if (audio.length > MAX_AUDIO_BYTES || !isWav(audio)) return offline();

  let heard = '';
  try {
    const { text, model } = await askGemini({
      input: [
        { type: 'text', text: VOICE_TASK },
        { type: 'audio', data: Buffer.from(audio).toString('base64'), mime_type: 'audio/wav' },
      ],
      systemInstruction: CREATURE_SYSTEM_PROMPT,
      jsonSchema: HEARD_REPLY_SCHEMA,
      signal: request.signal,
      logLabel: 'creature-voice',
    });
    const parsed = JSON.parse(text) as Partial<VoiceReply>;
    heard = typeof parsed.heard === 'string' ? parsed.heard.trim().slice(0, 1000) : '';
    const reply = typeof parsed.reply === 'string' ? cleanForSpeech(parsed.reply) : '';
    if (!reply) throw new GeminiError('empty', 'No reply in the JSON.');
    return json({ heard, reply } satisfies VoiceReply, 200, { 'X-Creature-Model': model });
  } catch (err) {
    console.error(`[creature-voice] offline line used: ${err instanceof GeminiError ? `${err.kind}: ${err.message}` : 'unexpected failure'}`);
    return offline(heard);
  }
};

export const ALL: APIRoute = () =>
  new Response(JSON.stringify({ error: 'Use POST with a WAV recording.' }), {
    status: 405,
    headers: { 'Content-Type': 'application/json; charset=utf-8', Allow: 'POST' },
  });
