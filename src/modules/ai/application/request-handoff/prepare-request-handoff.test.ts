import { REQUEST_TOPICS } from '@/modules/requests/domain/request-topic';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mock, test, type TestContext } from 'node:test';

const redis = createRequire(import.meta.url)('redis') as typeof import('redis');
mock.method(redis, 'createClient', () => ({
  isReady: true,
  on: () => {},
  eval: async (_script: string, { keys }: { keys: string[] }) =>
    keys.length === 2 ? 0 : 1,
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

async function loadPrepare(t: TestContext) {
  process.env.DB_URL ??= 'postgres://unused';
  process.env.REDIS_HOST ??= 'localhost';
  process.env.REDIS_PORT ??= '6379';
  process.env.REDIS_PASSWORD ??= 'test-password';
  process.env.AI_API_KEY ??= 'test-key';
  process.env.AI_API_URL ??= 'https://provider.invalid/v1';
  process.env.AI_MODEL = 'test-model';
  const { productCatalogRepository } =
    await import('@/modules/products/infra/product-catalog.repo');
  const { requestTopicRepository } =
    await import('@/modules/requests/infra/repositories/topic.repo');
  t.mock.method(productCatalogRepository, 'findAll', async () => []);
  t.mock.method(requestTopicRepository, 'findAll', async () => [
    { id: 1, code: REQUEST_TOPICS.selection, name: 'Подбор септика' },
    { id: 5, code: REQUEST_TOPICS.other, name: 'Другой вопрос' },
  ]);
  const { prepareRequestHandoff } = await import('./prepare-request-handoff');
  return (input: typeof messages) =>
    prepareRequestHandoff(input, new AbortController().signal);
}

function mockProvider(t: TestContext, contents: string[]) {
  const requests: Array<{
    model: string;
    response_format: { type: string };
    max_tokens: number;
    messages: Array<{ role: string; content: string }>;
  }> = [];
  t.mock.method(
    globalThis,
    'fetch',
    async (_url: unknown, init: RequestInit) => {
      requests.push(JSON.parse(String(init.body)));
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
    }
  );
  return requests;
}

test('handoff uses JSON mode without a provider schema and requests a draft after the conversation', async (t) => {
  const requests = mockProvider(t, [JSON.stringify(draft)]);
  const prepare = await loadPrepare(t);
  assert.deepEqual(await prepare(messages), draft);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].model, 'test-model');
  assert.deepEqual(requests[0].response_format, { type: 'json_object' });
  assert.equal(requests[0].max_tokens, 512);
  assert.deepEqual(requests[0].messages.slice(1, -1), messages);
  assert.equal(requests[0].messages.at(-1)?.role, 'user');
  assert.match(requests[0].messages.at(-1)?.content ?? '', /черновик/);
  assert.equal(messages.length, 2);
});

test('an empty provider response is rejected', async (t) => {
  const requests = mockProvider(t, ['']);
  const prepare = await loadPrepare(t);
  await assert.rejects(prepare(messages), {
    name: 'AI_NoObjectGeneratedError',
  });
  assert.equal(requests.length, 1);
});

test('valid JSON with an invalid draft is rejected', async (t) => {
  const requests = mockProvider(t, ['{}']);
  const prepare = await loadPrepare(t);
  await assert.rejects(prepare(messages), { name: 'ZodError' });
  assert.equal(requests.length, 1);
});

test('provider responses cannot reference unknown topic or product IDs', async (t) => {
  mockProvider(t, [
    JSON.stringify({ ...draft, topicId: 999 }),
    JSON.stringify({ ...draft, productId: 999 }),
  ]);
  const prepare = await loadPrepare(t);
  await assert.rejects(prepare(messages), /unavailable topic or product/);
  await assert.rejects(prepare(messages), /unavailable topic or product/);
});

test('provider HTTP failures are not retried', async (t) => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    return Response.json(
      { error: { message: 'Unavailable' } },
      { status: 503 }
    );
  });
  const prepare = await loadPrepare(t);
  await assert.rejects(prepare(messages));
  assert.equal(calls, 1);
});
