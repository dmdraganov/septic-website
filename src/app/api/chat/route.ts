import { chatWithAi } from '@/modules/ai/application/chat-with-ai';
import { tools } from '@/modules/ai/application/tools';
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  safeValidateUIMessages,
  toUIMessageStream,
} from 'ai';
import z, { ZodError } from 'zod';

const chatSchema = z.object({
  messages: z.array(z.unknown()).min(1),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const validationResult = await safeValidateUIMessages({
      messages: chatSchema.parse(body).messages,
      tools,
    });
    if (!validationResult.success) {
      return Response.json(
        {
          error: {
            code: 'INVALID_MESSAGES',
            message: 'Некорректный формат сообщений',
          },
        },
        { status: 400 }
      );
    }
    const modelMessages = await convertToModelMessages(validationResult.data);
    const result = await chatWithAi(modelMessages);
    const uiMessageStream = toUIMessageStream(result);
    return createUIMessageStreamResponse({
      stream: uiMessageStream,
    });
  } catch (e: unknown) {
    if (e instanceof ZodError) {
      console.error(e.message, e.issues);

      return Response.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Некорректный формат данных',
          },
        },
        { status: 400 }
      );
    }
    if (e instanceof Error) console.error(`[${e.name}]: ${e.message}`);

    return Response.json(
      {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Внутренняя ошибка сервера',
        },
      },
      { status: 500 }
    );
  }
}
