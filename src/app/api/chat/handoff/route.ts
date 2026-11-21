import { prepareRequestHandoff } from '@/modules/ai/application/request-handoff/prepare-request-handoff';
import { handoffInputSchema } from '@/modules/ai/domain/request-handoff';
import { withAiRequest } from '@/modules/ai/presentation/ai-request';

export function POST(request: Request) {
  return withAiRequest(
    request,
    'handoff',
    async ({ signal, requestId, readBody }) => {
      const body = await readBody(128 * 1024);
      if (body.kind === 'too-large') {
        return Response.json(
          { error: 'Переписка слишком длинная' },
          { status: 413 }
        );
      }
      if (body.kind === 'invalid') {
        return Response.json({ error: 'Некорректный JSON' }, { status: 400 });
      }

      let json: unknown;
      try {
        json = JSON.parse(body.bytes.toString('utf8'));
      } catch {
        return Response.json({ error: 'Некорректный JSON' }, { status: 400 });
      }

      const input = handoffInputSchema.safeParse(json);
      if (!input.success) {
        return Response.json(
          { error: 'Некорректный формат переписки' },
          { status: 400 }
        );
      }

      const draft = await prepareRequestHandoff(
        input.data.messages,
        signal,
        requestId
      );
      return Response.json(draft);
    }
  );
}
