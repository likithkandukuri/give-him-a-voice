/**
 * SERVER-ONLY. Tries one Gemini model after another until one answers.
 * Kept free of Astro imports so the retry rules can be tested on their own.
 */

/** A failed attempt. `retryable` decides whether the next model is tried. */
export class ModelAttemptError extends Error {
  /** HTTP status, or a word for failures that have none. */
  readonly status: number | 'timeout' | 'network' | 'empty';
  readonly retryable: boolean;
  constructor(status: ModelAttemptError['status'], message: string) {
    super(message);
    this.name = 'ModelAttemptError';
    this.status = status;
    // Overloaded, rate-limited, server-side, or missing model: another model may well answer.
    // A bad key or a malformed request (400, 401, 403) would fail the same way on every model.
    this.retryable = typeof status !== 'number' || [404, 429, 500, 502, 503, 504].includes(status);
  }
}

export interface FallbackOptions {
  /** Longest any single model may take, in ms. */
  perModelMs: number;
  /** Longest all attempts together may take, in ms. */
  totalMs: number;
  /** Don't start another model with less time than this left, in ms. */
  minAttemptMs?: number;
  /** The caller's signal (e.g. the visitor disconnected). */
  signal?: AbortSignal;
  /** Called after each failed attempt, for logging. */
  onFailure?: (model: string, error: ModelAttemptError) => void;
}

/**
 * Calls `attempt` with each model in order until one succeeds, giving each its own
 * time budget within an overall deadline. Throws the last failure if none succeed.
 */
export async function withModelFallback<T>(
  models: string[],
  attempt: (model: string, signal: AbortSignal) => Promise<T>,
  { perModelMs, totalMs, minAttemptMs = 1_000, signal, onFailure }: FallbackOptions,
): Promise<{ value: T; model: string }> {
  const started = Date.now();
  let lastError = new ModelAttemptError('empty', 'No models to try.');

  for (const model of models) {
    const remaining = totalMs - (Date.now() - started);
    if (remaining < minAttemptMs) break;

    const timeout = AbortSignal.timeout(Math.min(perModelMs, remaining));
    const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
    try {
      return { value: await attempt(model, combined), model };
    } catch (error) {
      if (signal?.aborted) throw error;
      lastError =
        error instanceof ModelAttemptError
          ? error
          : timeout.aborted
            ? new ModelAttemptError('timeout', `${model} took too long.`)
            : new ModelAttemptError('network', `${model} could not be reached.`);
      onFailure?.(model, lastError);
      if (!lastError.retryable) break;
    }
  }
  throw lastError;
}

/** The main model first, then the fallbacks, without duplicates or blanks. */
export function modelOrder(main: string, fallbacks: string): string[] {
  const list = [main, ...fallbacks.split(',')].map((model) => model.trim()).filter(Boolean);
  return [...new Set(list)];
}
