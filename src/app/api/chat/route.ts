import { randomUUID } from 'node:crypto';
import { chatWithAi } from '@/modules/ai/application/chat-with-ai';
import { tools } from '@/modules/ai/application/tools';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';
import { readRequestBody } from '@/shared/presentation/http/read-request-body';
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  safeValidateUIMessages,
  toUIMessageStream,
  type UIMessageChunk,
} from 'ai';
import z from 'zod';

const chatSchema = z.object({
  messages: z.array(z.unknown()).min(1).max(100),
});

function chatError(status: number, code: string, message: string) {
  return Response.json({ error: { code, message } }, { status });
}

export async function POST(request: Request) {
  const body = await readRequestBody(request, 256 * 1024);
  if (body.kind === 'too-large')
    return chatError(
      413,
      'CHAT_TOO_LARGE',
      'Диалог слишком длинный. Начните новый диалог.'
    );
  if (body.kind === 'invalid')
    return chatError(400, 'INVALID_JSON', 'Некорректный JSON.');

  let json: unknown;
  try {
    json = JSON.parse(body.bytes.toString('utf8'));
  } catch {
    return chatError(400, 'INVALID_JSON', 'Некорректный JSON.');
  }
  const input = chatSchema.safeParse(json);
  if (!input.success) {
    if (input.error.issues.some(({ code }) => code === 'too_big'))
      return chatError(
        413,
        'CHAT_TOO_LARGE',
        'Диалог слишком длинный. Начните новый диалог.'
      );
    return chatError(400, 'VALIDATION_ERROR', 'Некорректный формат данных.');
  }

  const requestId = randomUUID();
  try {
    const validation = await safeValidateUIMessages({
      messages: input.data.messages,
      tools,
    });
    if (!validation.success)
      return chatError(
        400,
        'INVALID_MESSAGES',
        'Некорректный формат сообщений.'
      );

    const messages = await convertToModelMessages(validation.data);
    const result = chatWithAi(messages, request.signal, requestId);
    const stream = toUIMessageStream({
      stream: result.stream,
      tools,
      onError: () => 'Не удалось получить ответ. Попробуйте ещё раз.',
    }).pipeThrough(
      new TransformStream<UIMessageChunk, UIMessageChunk>({
        transform(chunk, controller) {
          if (chunk.type === 'abort' && !request.signal.aborted) {
            logUnexpectedError(
              'chat.stream',
              { code: 'CHAT_TIMEOUT' },
              requestId
            );
            controller.enqueue({
              type: 'error',
              errorText: 'Не удалось дождаться ответа. Попробуйте ещё раз.',
            });
            return;
          }
          controller.enqueue(chunk);
        },
      })
    );
    return createUIMessageStreamResponse({
      stream,
      headers: { 'X-Request-Id': requestId },
    });
  } catch (error) {
    logUnexpectedError('chat.start', error, requestId);
    const response = chatError(
      503,
      'CHAT_UNAVAILABLE',
      'Чат временно недоступен. Попробуйте позже.'
    );
    response.headers.set('X-Request-Id', requestId);
    return response;
  }
}
