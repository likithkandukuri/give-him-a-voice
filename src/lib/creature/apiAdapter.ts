import {
  CreatureError,
  type CreatureAdapter,
  type CreatureErrorBody,
  type CreatureErrorCode,
  type CreatureReply,
  type CreatureRequest,
} from './types';

const RETRYABLE: CreatureErrorCode[] = ['rate_limited', 'upstream_error', 'network_error'];

/** The server stops trying Gemini models after 9.5 seconds; allow a little more for the network. */
const CLIENT_TIMEOUT_MS = 13_000;

function isErrorBody(value: unknown): value is CreatureErrorBody {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as CreatureErrorBody).error?.code === 'string' &&
    typeof (value as CreatureErrorBody).error?.message === 'string'
  );
}

/** Talks to the server-side /api/creature endpoint. No secrets ever live here. */
export function createApiAdapter(endpoint = '/api/creature'): CreatureAdapter {
  return {
    async send(request: CreatureRequest, signal?: AbortSignal): Promise<CreatureReply> {
      // Abort on the caller's signal (Start over) or on our own timeout, and tell them apart.
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, CLIENT_TIMEOUT_MS);
      const onAbort = () => controller.abort();
      signal?.addEventListener('abort', onAbort, { once: true });

      let response: Response;
      try {
        response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(request),
          signal: controller.signal,
        });
      } catch (error) {
        if (timedOut) throw new CreatureError('network_error', 'The creature took too long to answer.', true);
        if (error instanceof DOMException && error.name === 'AbortError') throw error;
        throw new CreatureError('network_error', 'Could not reach the creature. Check your connection.', true);
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener('abort', onAbort);
      }

      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        if (isErrorBody(data)) {
          throw new CreatureError(data.error.code, data.error.message, RETRYABLE.includes(data.error.code));
        }
        throw new CreatureError('unknown', `The server responded with status ${response.status}.`, response.status >= 500);
      }

      if (typeof data === 'object' && data !== null && typeof (data as CreatureReply).reply === 'string') {
        const { reply, source } = data as CreatureReply;
        return { reply, source: source === 'offline' ? 'offline' : 'ai' };
      }
      throw new CreatureError('unknown', 'The server sent an unexpected response.', true);
    },
  };
}
