import { ConsentRevisionChanged } from '@/modules/legal-documents/domain/consent-revision';
import { consentRevisionResponse } from '@/modules/legal-documents/presentation/consent-revision-response';
import { getRequestUser } from '@/modules/auth/presentation/http-session';
import { isSessionStoreUnavailable } from '@/modules/auth/domain/auth-error';
import { sessionUnavailableResponse } from '@/modules/auth/presentation/session-failure';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';
import { requestSubmissionSchema } from '@/modules/requests/presentation/contracts/request-submission';
import { createPublicRequest } from '@/modules/requests/application/create-request';
import { PublicSubmissionConflict } from '@/modules/requests/domain/public-submission';
import { rateLimitRetryAfter } from '@/shared/infra/redis/rate-limit';
import { getClientIpBucket } from '@/shared/presentation/http/client-ip';
import { readRequestBody } from '@/shared/presentation/http/read-request-body';
import type { NextRequest } from 'next/server';

const maxBodyBytes = 8 * 1024;
const windowMs = 60_000;

export async function POST(request: NextRequest) {
  try {
    const source = getClientIpBucket(request.headers);
    const limits = [{ key: 'requests:submit:global', max: 60, windowMs }];
    if (source)
      limits.push({ key: `requests:submit:ip:${source}`, max: 5, windowMs });
    const retryAfter = await rateLimitRetryAfter(limits);
    if (retryAfter) {
      return Response.json(
        { error: 'Слишком много заявок. Попробуйте ещё раз позже.' },
        { status: 429, headers: { 'Retry-After': String(retryAfter) } }
      );
    }

    const deadline = AbortSignal.timeout(5_000);
    const body = await readRequestBody(
      request,
      maxBodyBytes,
      AbortSignal.any([request.signal, deadline])
    );
    if (deadline.aborted) {
      return Response.json(
        { error: 'Не удалось прочитать заявку вовремя.' },
        { status: 408 }
      );
    }
    if (body.kind === 'too-large') {
      return Response.json(
        { error: 'Заявка слишком большая.' },
        { status: 413 }
      );
    }
    if (body.kind === 'invalid')
      return Response.json({ error: 'Некорректный JSON' }, { status: 400 });
    let json: unknown;
    try {
      json = JSON.parse(body.bytes.toString('utf8'));
    } catch {
      return Response.json({ error: 'Некорректный JSON' }, { status: 400 });
    }

    const input = requestSubmissionSchema.safeParse(json);
    if (!input.success) {
      return Response.json(
        { error: input.error.issues[0].message },
        { status: 400 }
      );
    }

    const user = await getRequestUser(request);
    const result = await createPublicRequest(input.data, user?.id ?? null);
    if (result.kind === 'saved')
      return Response.json(
        { id: result.id, ...(user && { inAccount: true }) },
        { status: 201 }
      );
    return Response.json(
      {
        error:
          result.kind === 'topic-unavailable'
            ? 'Тема обращения недоступна. Обновите страницу и попробуйте снова.'
            : 'Выбранная модель недоступна. Обновите страницу и выберите другую.',
      },
      { status: 400 }
    );
  } catch (error) {
    if (isSessionStoreUnavailable(error))
      return sessionUnavailableResponse('requests.submit', error);
    if (error instanceof PublicSubmissionConflict) {
      return Response.json({ error: error.message }, { status: 409 });
    }
    if (error instanceof ConsentRevisionChanged)
      return consentRevisionResponse(
        error,
        'Не удалось отправить заявку. Попробуйте позже.'
      );
    const requestId = logUnexpectedError('requests.submit', error);
    return Response.json(
      { error: 'Не удалось отправить заявку. Попробуйте ещё раз.' },
      { status: 503, headers: { 'X-Request-Id': requestId } }
    );
  }
}
