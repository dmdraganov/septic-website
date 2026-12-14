import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { getAiConfig } from '@/shared/config/env-config';
import { getCurrentPrivacyDocument } from '@/modules/legal-documents/application/read-legal-documents';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';
import { getClientIpPrefix } from '@/shared/presentation/http/client-ip';
import { readRequestBody } from '@/shared/presentation/http/read-request-body';
import { AiRequestError } from '../domain/ai-request-error';
import { admitAiRequest, type AiRoute } from '../infra/ai-admission';

type AiRequestContext = {
  signal: AbortSignal;
  requestId: string;
  readBody: (limit: number) => ReturnType<typeof readRequestBody>;
};

function getClientBucket(request: Request) {
  const address = getClientIpPrefix(request.headers);
  if (!address) return 'unknown';
  return createHmac('sha256', getAiConfig().AI_API_KEY)
    .update(`ai-limit-ip:${address}`)
    .digest('hex');
}

function getSession(request: Request) {
  const secure = process.env.NODE_ENV === 'production';
  const name = secure ? '__Secure-ai-session' : 'ai-session';
  const cookie = request.headers
    .get('cookie')
    ?.split(';')
    .map((item) => item.trim())
    .find((item) => item.startsWith(`${name}=`));
  const sign = (id: string) =>
    createHmac('sha256', getAiConfig().AI_API_KEY)
      .update(`ai-limit-session:${id}`)
      .digest('base64url');
  const match = /^([a-f0-9-]{36})\.([A-Za-z0-9_-]{43})$/.exec(
    cookie?.slice(name.length + 1) ?? ''
  );
  if (
    match &&
    timingSafeEqual(Buffer.from(match[2]), Buffer.from(sign(match[1])))
  ) {
    return { id: match[1] };
  }

  const id = randomUUID();
  return {
    id,
    cookie: `${name}=${id}.${sign(id)}; Path=/api/chat; Max-Age=86400; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}`,
  };
}

function monitorStream(
  body: ReadableStream<Uint8Array>,
  finish: () => Promise<void>,
  cancel: () => void
) {
  const reader = body.getReader();
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const next = await reader.read();
        if (next.done) {
          await finish();
          controller.close();
        } else controller.enqueue(next.value);
      } catch (error) {
        await finish();
        controller.error(error);
      }
    },
    async cancel(reason) {
      cancel();
      try {
        await reader.cancel(reason);
      } finally {
        await finish();
      }
    },
  });
}

export async function withAiRequest(
  request: Request,
  route: AiRoute,
  handle: (context: AiRequestContext) => Promise<Response>
) {
  const requestId = randomUUID();
  const disconnect = new AbortController();
  const signal = AbortSignal.any([
    request.signal,
    disconnect.signal,
    AbortSignal.timeout(route === 'chat' ? 45_000 : 20_000),
  ]);
  let cookie: string | undefined;
  let release: Awaited<ReturnType<typeof admitAiRequest>> | undefined;
  let finishInStream = false;
  const finish = async () => {
    const free = release;
    release = undefined;
    try {
      await free?.();
    } catch (error) {
      logUnexpectedError('ai.admission.release', error, requestId);
    }
  };
  const readBody = async (limit: number) => {
    const deadline = AbortSignal.timeout(8_000);
    const body = await readRequestBody(
      request,
      limit,
      AbortSignal.any([signal, deadline])
    );
    signal.throwIfAborted();
    if (deadline.aborted)
      throw new AiRequestError(
        408,
        'AI_BODY_TIMEOUT',
        'Не удалось прочитать запрос вовремя.'
      );
    return body;
  };
  const addHeaders = (response: Response) => {
    response.headers.set('X-Request-Id', requestId);
    if (cookie) response.headers.append('Set-Cookie', cookie);
    return response;
  };

  try {
    if (
      process.env.NODE_ENV === 'production' &&
      !(await getCurrentPrivacyDocument())
    )
      throw new AiRequestError(
        503,
        'CHAT_PRIVACY_UNAVAILABLE',
        'Консультант пока недоступен. Вы можете связаться со специалистом через раздел «Контакты».'
      );
    const session = getSession(request);
    cookie = session.cookie;
    signal.throwIfAborted();
    release = await admitAiRequest(
      route,
      getClientBucket(request),
      session.id,
      requestId
    );
    signal.throwIfAborted();
    const response = addHeaders(await handle({ signal, requestId, readBody }));
    if (
      !response.body ||
      !response.headers.get('Content-Type')?.startsWith('text/event-stream')
    ) {
      return response;
    }

    const stream = monitorStream(response.body, finish, () =>
      disconnect.abort()
    );
    const result = new Response(stream, {
      status: response.status,
      headers: response.headers,
    });
    finishInStream = true;
    return result;
  } catch (error) {
    if (error instanceof AiRequestError) {
      return addHeaders(
        Response.json(
          { error: { code: error.code, message: error.message } },
          {
            status: error.status,
            headers: error.retryAfter
              ? { 'Retry-After': String(error.retryAfter) }
              : undefined,
          }
        )
      );
    }
    if (!request.signal.aborted)
      logUnexpectedError(`ai.${route}`, error, requestId);
    return addHeaders(
      Response.json(
        {
          error: {
            code: 'CHAT_UNAVAILABLE',
            message:
              'ИИ-консультант временно недоступен. Вы можете обратиться к специалисту.',
          },
        },
        { status: 503 }
      )
    );
  } finally {
    if (!finishInStream) await finish();
  }
}
