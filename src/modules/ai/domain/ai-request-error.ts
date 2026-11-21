export class AiRequestError extends Error {
  constructor(
    readonly status: 408 | 413 | 429,
    readonly code: string,
    message: string,
    readonly retryAfter?: number
  ) {
    super(message);
  }
}
