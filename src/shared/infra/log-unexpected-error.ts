import { randomUUID } from 'node:crypto';

function technicalCode(error: unknown): string | undefined {
  if (!error || typeof error !== 'object' || !('code' in error))
    return undefined;
  const { code } = error;
  return typeof code === 'string' && /^[A-Za-z0-9_]{3,40}$/.test(code)
    ? code
    : undefined;
}

export function logUnexpectedError(
  operation: string,
  error: unknown,
  requestId: string = randomUUID()
) {
  const cause = error instanceof Error ? error.cause : undefined;
  const name = error instanceof Error ? error.name : '';
  console.error('Operation failed', {
    operation,
    requestId,
    type: /^[A-Za-z][A-Za-z0-9_]{0,50}$/.test(name) ? name : 'UnknownError',
    code: technicalCode(cause) ?? technicalCode(error) ?? 'UNEXPECTED_ERROR',
  });
  return requestId;
}
