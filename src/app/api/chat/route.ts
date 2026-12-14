import { chatWithAi } from '@/modules/ai/application/chat-with-ai';
import { AiRequestError } from '@/modules/ai/domain/ai-request-error';
import { withAiRequest } from '@/modules/ai/presentation/ai-request';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';
import {
  createUIMessageStreamResponse,
  toUIMessageStream,
  type UIMessageChunk,
} from 'ai';
import z from 'zod';

const chatSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        parts: z
          .array(
            z.object({
              type: z.literal('text'),
              text: z.string().trim().min(1).max(12_000),
            })
          )
          .min(1)
          .max(16),
      })
    )
    .min(1)
    .max(100)
    .refine((messages) => messages.at(-1)?.role === 'user'),
});

function chatError(status: number, code: string, message: string) {
  return Response.json({ error: { code, message } }, { status });
}

function tooLarge() {
  return chatError(
    413,
    'CHAT_TOO_LARGE',
    'Диалог слишком длинный. Начните новый диалог.'
  );
}

export function POST(request: Request) {
  return withAiRequest(
    request,
    'chat',
    async ({ signal, requestId, readBody }) => {
      const body = await readBody(256 * 1024);
      if (body.kind === 'too-large') return tooLarge();
      if (body.kind === 'invalid') {
        return chatError(400, 'INVALID_JSON', 'Некорректный JSON.');
      }

      let json: unknown;
      try {
        json = JSON.parse(body.bytes.toString('utf8'));
      } catch {
        return chatError(400, 'INVALID_JSON', 'Некорректный JSON.');
      }
      const input = chatSchema.safeParse(json);
      if (!input.success) {
        if (input.error.issues.some(({ code }) => code === 'too_big'))
          return tooLarge();
        return chatError(
          400,
          'INVALID_MESSAGES',
          'Некорректный формат сообщений.'
        );
      }

      const messages = input.data.messages.map(({ role, parts }) => ({
        role,
        content: parts.map(({ text }) => text).join('\n'),
      }));
      const { result, tools } = await chatWithAi(messages, signal, requestId);
      const stream = toUIMessageStream({
        stream: result.stream,
        tools,
        onError: (error) =>
          error instanceof AiRequestError
            ? error.message
            : 'Не удалось получить ответ. Попробуйте ещё раз.',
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
      return createUIMessageStreamResponse({ stream });
    }
  );
}
