import { REQUEST_TOPICS } from '@/modules/requests/domain/request-topic';
import { expect, test, vi } from 'vitest';

vi.mock('redis', () => ({
  createClient: () => ({
    isReady: true,
    on: () => {},
    eval: async (_script: string, { keys }: { keys: string[] }) =>
      keys.length === 2 ? 0 : 1,
  }),
}));

const messages = [
  { role: 'user' as const, content: 'Нужен септик для дачи под Истрой.' },
  { role: 'assistant' as const, content: 'Уточните число жильцов.' },
];
const draft = {
  topicId: 1,
  locality: 'под Истрой',
  productId: null,
  text: 'Нужен подбор септика для дачи под Истрой.',
};

async function loadPrepare() {
  vi.stubEnv('AI_MODEL', 'test-model');
  const { productCatalogRepository } =
    await import('@/modules/products/infra/product-catalog.repo');
  const { requestTopicRepository } =
    await import('@/modules/requests/infra/repositories/topic.repo');
  vi.spyOn(productCatalogRepository, 'findAll').mockImplementation(
    async () => []
  );
  vi.spyOn(requestTopicRepository, 'findAll').mockImplementation(async () => [
    { id: 1, code: REQUEST_TOPICS.selection, name: 'Подбор септика' },
    { id: 5, code: REQUEST_TOPICS.other, name: 'Другой вопрос' },
  ]);
  const { prepareRequestHandoff } = await import('./prepare-request-handoff');
  return (input: typeof messages) =>
    prepareRequestHandoff(input, new AbortController().signal);
}

function mockProvider(contents: string[]) {
  const requests: Array<{
    model: string;
    response_format: { type: string };
    max_tokens: number;
    messages: Array<{ role: string; content: string }>;
  }> = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
    requests.push(JSON.parse(String(init?.body)));
    return Response.json({
      id: 'test-completion',
      created: 1,
      model: 'test-model',
      choices: [
        {
          index: 0,
          message: { role: 'assistant', content: contents.shift() ?? '' },
          finish_reason: 'stop',
        },
      ],
      usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
    });
  });
  return requests;
}

test('handoff uses JSON mode without a provider schema and requests a draft after the conversation', async () => {
  const requests = mockProvider([JSON.stringify(draft)]);
  const prepare = await loadPrepare();
  expect(await prepare(messages)).toStrictEqual(draft);
  expect(requests.length).toBe(1);
  expect(requests[0].model).toBe('test-model');
  expect(requests[0].response_format).toStrictEqual({ type: 'json_object' });
  expect(requests[0].max_tokens).toBe(512);
  expect(requests[0].messages.slice(1, -1)).toStrictEqual(messages);
  expect(requests[0].messages.at(-1)?.role).toBe('user');
  expect(requests[0].messages.at(-1)?.content ?? '').toMatch(/черновик/);
  expect(messages.length).toBe(2);
});

test('an empty provider response is rejected', async () => {
  const requests = mockProvider(['']);
  const prepare = await loadPrepare();
  await expect(prepare(messages)).rejects.toMatchObject({
    name: 'AI_NoObjectGeneratedError',
  });
  expect(requests.length).toBe(1);
});

test('valid JSON with an invalid draft is rejected', async () => {
  const requests = mockProvider(['{}']);
  const prepare = await loadPrepare();
  await expect(prepare(messages)).rejects.toMatchObject({ name: 'ZodError' });
  expect(requests.length).toBe(1);
});

test('provider responses cannot reference unknown topic or product IDs', async () => {
  mockProvider([
    JSON.stringify({ ...draft, topicId: 999 }),
    JSON.stringify({ ...draft, productId: 999 }),
  ]);
  const prepare = await loadPrepare();
  await expect(prepare(messages)).rejects.toThrow(
    /unavailable topic or product/
  );
  await expect(prepare(messages)).rejects.toThrow(
    /unavailable topic or product/
  );
});

test('provider HTTP failures are not retried', async () => {
  let calls = 0;
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    calls += 1;
    return Response.json(
      { error: { message: 'Unavailable' } },
      { status: 503 }
    );
  });
  const prepare = await loadPrepare();
  await expect(prepare(messages)).rejects.toThrow();
  expect(calls).toBe(1);
});
