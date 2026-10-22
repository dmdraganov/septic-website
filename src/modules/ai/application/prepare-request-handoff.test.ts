import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';

const messages = [
  { role: 'user' as const, content: 'Нужен септик для дачи под Истрой.' },
  { role: 'assistant' as const, content: 'Уточните число жильцов.' },
];
const draft = {
  topic: 'Подбор септика',
  town: 'под Истрой',
  model: '',
  summary: 'Нужен подбор септика для дачи под Истрой.',
};

async function loadPrepare() {
  process.env.DB_URL ??= 'postgres://unused';
  process.env.AI_API_KEY ??= 'test-key';
  process.env.AI_API_URL ??= 'https://provider.invalid/v1';
  return (await import('./prepare-request-handoff')).prepareRequestHandoff;
}

function mockProvider(t: TestContext, contents: string[]) {
  const requests: Array<{
    response_format: { type: string };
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
        model: 'deepseek-ai/DeepSeek-V4-Flash',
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
  const prepare = await loadPrepare();
  assert.deepEqual(await prepare(messages), draft);
  assert.equal(requests.length, 1);
  assert.deepEqual(requests[0].response_format, { type: 'json_object' });
  assert.deepEqual(requests[0].messages.slice(1, -1), messages);
  assert.equal(requests[0].messages.at(-1)?.role, 'user');
  assert.match(requests[0].messages.at(-1)?.content ?? '', /черновик/);
  assert.equal(messages.length, 2);
});

test('an empty provider response is rejected', async (t) => {
  const requests = mockProvider(t, ['']);
  const prepare = await loadPrepare();
  await assert.rejects(prepare(messages), {
    name: 'AI_NoObjectGeneratedError',
  });
  assert.equal(requests.length, 1);
});

test('valid JSON with an invalid draft is rejected', async (t) => {
  const requests = mockProvider(t, ['{}']);
  const prepare = await loadPrepare();
  await assert.rejects(prepare(messages), { name: 'ZodError' });
  assert.equal(requests.length, 1);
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
  const prepare = await loadPrepare();
  await assert.rejects(prepare(messages));
  assert.equal(calls, 1);
});
