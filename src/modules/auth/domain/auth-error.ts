type AuthErrorCode =
  | 'invalid_code'
  | 'code_incorrect'
  | 'code_expired'
  | 'code_attempts_exhausted'
  | 'rate_limited'
  | 'email_unavailable'
  | 'consent_unavailable'
  | 'consent_changed'
  | 'email_taken'
  | 'unchanged'
  | 'invalid_credentials'
  | 'unauthenticated'
  | 'forbidden'
  | 'session_store_unavailable';

export class AuthError extends Error {
  readonly currentConsentVersionId?: number;

  constructor(
    readonly code: AuthErrorCode,
    options?: ErrorOptions & { currentConsentVersionId?: number }
  ) {
    super(code, options);
    this.name = 'AuthError';
    this.currentConsentVersionId = options?.currentConsentVersionId;
  }
}

export function isSessionStoreUnavailable(
  error: unknown
): error is AuthError & { code: 'session_store_unavailable' } {
  return (
    error instanceof AuthError && error.code === 'session_store_unavailable'
  );
}
