/**
 * The contract between the Talk page and /api/creature.
 * (The Raspberry Pi uses /api/creature-voice, documented in pi/README.md.)
 */

export type Speaker = 'visitor' | 'creature';

export interface ConversationTurn {
  role: Speaker;
  content: string;
}

/** Body of POST /api/creature. */
export interface CreatureRequest {
  message: string;
  /** Earlier turns, oldest first, excluding `message`. */
  history: ConversationTurn[];
}

/** Successful response from POST /api/creature. */
export interface CreatureReply {
  reply: string;
  /** "ai" for a Gemini reply; "offline" when Gemini couldn't be reached and a stored line was used. */
  source: 'ai' | 'offline';
}

export type CreatureErrorCode =
  | 'invalid_request'
  | 'message_too_long'
  | 'rate_limited'
  | 'forbidden'
  | 'not_configured'
  | 'content_refused'
  | 'upstream_error'
  | 'network_error'
  | 'unknown';

/** Error response body from POST /api/creature. */
export interface CreatureErrorBody {
  error: {
    code: CreatureErrorCode;
    message: string;
  };
}

export class CreatureError extends Error {
  readonly code: CreatureErrorCode;
  readonly retryable: boolean;

  constructor(code: CreatureErrorCode, message: string, retryable = false) {
    super(message);
    this.name = 'CreatureError';
    this.code = code;
    this.retryable = retryable;
  }
}

/** Anything that can answer as the creature. The UI depends only on this. */
export interface CreatureAdapter {
  send(request: CreatureRequest, signal?: AbortSignal): Promise<CreatureReply>;
}
