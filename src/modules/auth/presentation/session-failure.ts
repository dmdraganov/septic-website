import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';

export const sessionUnavailableMessage =
  'Не удалось проверить сессию. Попробуйте ещё раз через несколько секунд.';

export function sessionUnavailableResponse(operation: string, error: unknown) {
  const requestId = logUnexpectedError(operation, error);
  return Response.json(
    { code: 'SESSION_UNAVAILABLE', error: sessionUnavailableMessage },
    { status: 503, headers: { 'X-Request-Id': requestId } }
  );
}
