import type { ConversationTurn, CreatureRequest } from './types';

/** Shared limits: enforced in the browser for feedback and on the server for safety. */
export const LIMITS = {
  maxMessageChars: 500,
  maxHistoryTurns: 12,
  maxTurnChars: 1200,
  /** Combined size of all history turns, so forged history can't inflate cost. */
  maxHistoryChars: 8000,
  /** Raw request body size accepted by the endpoint, in bytes. */
  maxBodyBytes: 32_000,
} as const;

export type ValidationResult =
  | { ok: true; value: CreatureRequest }
  | { ok: false; code: 'invalid_request' | 'message_too_long'; message: string };

function isTurn(value: unknown): value is ConversationTurn {
  if (typeof value !== 'object' || value === null) return false;
  const turn = value as Record<string, unknown>;
  return (
    (turn.role === 'visitor' || turn.role === 'creature') &&
    typeof turn.content === 'string' &&
    turn.content.length <= LIMITS.maxTurnChars
  );
}

/**
 * Validates an untrusted request body. Used by the /api/creature endpoint so the
 * website and the Raspberry Pi are held to identical rules.
 */
export function validateCreatureRequest(body: unknown): ValidationResult {
  if (typeof body !== 'object' || body === null) {
    return { ok: false, code: 'invalid_request', message: 'Request body must be a JSON object.' };
  }
  const { message, history = [] } = body as Record<string, unknown>;

  if (typeof message !== 'string' || message.trim().length === 0) {
    return { ok: false, code: 'invalid_request', message: '“message” must be a non-empty string.' };
  }
  if (message.length > LIMITS.maxMessageChars) {
    return {
      ok: false,
      code: 'message_too_long',
      message: `Messages are limited to ${LIMITS.maxMessageChars} characters.`,
    };
  }
  if (!Array.isArray(history) || !history.every(isTurn)) {
    return { ok: false, code: 'invalid_request', message: '“history” must be a list of conversation turns.' };
  }

  const recent = history.slice(-LIMITS.maxHistoryTurns);
  if (recent.reduce((total, turn) => total + turn.content.length, 0) > LIMITS.maxHistoryChars) {
    return { ok: false, code: 'message_too_long', message: 'The conversation history is too long. Start over to continue.' };
  }

  return { ok: true, value: { message: message.trim(), history: recent } };
}
