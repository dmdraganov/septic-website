import { prepareRequestHandoff } from '@/modules/ai/application/request-handoff/prepare-request-handoff';
import { handoffInputSchema } from '@/modules/ai/domain/request-handoff';
import { APICallError, NoObjectGeneratedError } from 'ai';

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Некорректный JSON' }, { status: 400 });
  }

  const input = handoffInputSchema.safeParse(body);
  if (!input.success) {
    return Response.json(
      { error: 'Некорректный формат переписки' },
      { status: 400 }
    );
  }

  try {
    const draft = await prepareRequestHandoff(input.data.messages);
    return Response.json(draft);
  } catch (error) {
    // Do not log the transcript or provider response containing client data.
    console.error('Request handoff failed', {
      name: error instanceof Error ? error.name : 'UnknownError',
      statusCode: APICallError.isInstance(error) ? error.statusCode : undefined,
      finishReason: NoObjectGeneratedError.isInstance(error)
        ? error.finishReason
        : undefined,
    });
    return Response.json(
      { error: 'Не удалось подготовить черновик' },
      { status: 503 }
    );
  }
}
