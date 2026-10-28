/** Throw from a handler when retrying can't help (bad payload, missing owner, permission). The job fails immediately. */
export class PermanentError extends Error {
  readonly permanent = true;
}
export const isPermanent = (e: unknown): e is PermanentError => e instanceof PermanentError;
