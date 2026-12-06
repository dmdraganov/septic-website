import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { beforeEach, mock, test } from 'node:test';

process.env.DB_URL ??= 'postgres://unused';
process.env.AI_API_KEY = 'test-key';
process.env.AI_API_URL = 'https://provider.invalid/v1';
process.env.AI_PROVIDER = 'test-provider';
process.env.AI_MODEL = 'test-model';
process.env.TRUSTED_CLIENT_IP_HEADER = 'x-test-client-ip';
process.env.REDIS_HOST = 'localhost';
process.env.REDIS_PORT = '6379';
process.env.REDIS_PASSWORD = 'test-password';

const redis = createRequire(import.meta.url)('redis') as typeof import('redis');
const active = new Set<string>();
const admissions: string[][] = [];
const budgetCalls: string[][] = [];
let retryMs: number;
let budgetReset: number;
let redisUnavailable: boolean;
mock.method(redis, 'createClient', () => ({
  isReady: true,
  on: () => {},
  eval: async (
    _script: string,
    { keys, arguments: args }: { keys: string[]; arguments: string[] }
  ) => {
    if (redisUnavailable) throw new Error('Redis unavailable');
    if (keys[0] === 'ai:rate:global') {
      admissions.push(keys);
      if (retryMs) return retryMs;
      active.add(args[8]);
      return 0;
    }
    if (keys[0] === 'ai:active') return Number(active.delete(args[0]));
    budgetCalls.push(args);
    return args.length === 5 ? budgetReset : 1;
  },
}));

beforeEach(() => {
  admissions.length = 0;
  budgetCalls.length = 0;
  active.clear();
  retryMs = 0;
  budgetReset = 0;
  redisUnavailable = false;
});

function request(body: string, headers?: HeadersInit) {
  return new Request('http://localhost/api/chat', {
    method: 'POST',
    body,
    headers,
  });
}

test('production chat rejects input before admission if policy details are missing', async (t) => {
  const env: Record<string, string | undefined> = process.env;
  const previous = env.NODE_ENV;
  env.NODE_ENV = 'production';
  t.after(() => {
    if (previous === undefined) delete env.NODE_ENV;
    else env.NODE_ENV = previous;
  });
  const { db } = await import('@/shared/infra/db/db');
  t.mock.method(db.query.privacyDocuments, 'findFirst', async () => ({
    text: 'Оператор: [Полное наименование оператора].',
  }));

  const { POST } = await import('./route');
  const { POST: handoff } = await import('./handoff/route');
  for (const submit of [POST, handoff]) {
    const response = await submit(request('not JSON'));
    assert.equal(response.status, 503);
    assert.equal(
      (await response.json()).error.code,
      'CHAT_PRIVACY_UNAVAILABLE'
    );
  }
  assert.equal(admissions.length, 0);
});

const question = JSON.stringify({
  messages: [
    {
      id: 'user-1',
      role: 'user',
      parts: [{ type: 'text', text: 'Подскажите модель.' }],
    },
  ],
});

test('chat returns client errors for malformed and oversized input', async () => {
  const { POST } = await import('./route');
  const malformed = await POST(request('{'));
  assert.equal(malformed.status, 400);
  assert.equal((await malformed.json()).error.code, 'INVALID_JSON');
  assert.equal((await POST(request('x'.repeat(256 * 1024 + 1)))).status, 413);
  assert.equal(
    (await POST(request(JSON.stringify({ messages: Array(101).fill(null) }))))
      .status,
    413
  );
  assert.equal(
    (await POST(request(JSON.stringify({ messages: [null] })))).status,
    400
  );
});

test('chat preserves the UI message stream on a successful provider response', async (t) => {
  const { POST } = await import('./route');
  const chunk = {
    id: 'chat-1',
    model: 'test-model',
    created: 1,
  };
  t.mock.method(
    globalThis,
    'fetch',
    async (url: unknown, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      assert.equal(String(url), 'https://provider.invalid/v1/chat/completions');
      assert.equal(
        new Headers(init.headers).get('authorization'),
        'Bearer test-key'
      );
      assert.equal(body.model, 'test-model');
      assert.equal(body.max_tokens, 768);
      assert.equal(body.stream_options.include_usage, true);
      return new Response(
        [
          'data: ' +
            JSON.stringify({
              ...chunk,
              choices: [
                { index: 0, delta: { content: 'Ответ' }, finish_reason: null },
              ],
            }),
          'data: ' +
            JSON.stringify({
              ...chunk,
              choices: [{ index: 0, delta: {}, finish_reason: 'stop' }],
              usage: {
                prompt_tokens: 50,
                completion_tokens: 5,
                total_tokens: 55,
              },
            }),
          'data: [DONE]',
          '',
        ].join('\n\n'),
        { headers: { 'Content-Type': 'text/event-stream' } }
      );
    }
  );
  const response = await POST(request(question));
  assert.equal(response.status, 200);
  assert.ok(response.headers.get('X-Request-Id'));
  assert.equal(response.headers.get('x-vercel-ai-ui-message-stream'), 'v1');
  assert.equal(active.size, 1);
  const stream = await response.text();
  assert.match(stream, /"type":"text-delta","id":".+","delta":"Ответ"/);
  assert.match(stream, /data: \[DONE\]/);
  assert.equal(active.size, 0);
  assert.equal(budgetCalls.length, 2);
  assert.deepEqual(budgetCalls[1].slice(1), ['50', '5']);
});

test('chat and handoff share admission before reading their bodies', async () => {
  const { POST } = await import('./route');
  const { POST: handoff } = await import('./handoff/route');
  retryMs = 1400;
  for (const handle of [POST, handoff]) {
    const req = request(question);
    const response = await handle(req);
    assert.equal(response.status, 429);
    assert.equal(response.headers.get('retry-after'), '2');
    assert.equal(req.bodyUsed, false);
  }
  assert.equal(admissions[0][0], admissions[1][0]);
  assert.equal(admissions[0][3], admissions[1][3]);
  assert.equal(budgetCalls.length, 0);
});

test('verified sessions and IPv6 prefixes keep the same quota keys', async () => {
  const { POST } = await import('./route');
  const first = await POST(request('{', { 'x-test-client-ip': '2001:db8::1' }));
  const cookie = first.headers.get('set-cookie')?.split(';')[0];
  assert.ok(cookie);
  const sameSession = await POST(
    request('{', { 'x-test-client-ip': '2001:db8::2', cookie })
  );
  assert.deepEqual(admissions[0], admissions[1]);
  assert.equal(sameSession.headers.get('set-cookie'), null);
  await POST(
    request('{', { 'x-test-client-ip': '2001:db8::3', cookie: `${cookie}x` })
  );
  assert.notEqual(admissions[2][2], admissions[1][2]);
});

test('chat rejects non-text parts and overlong context before invoking the provider', async (t) => {
  const { POST } = await import('./route');
  const fetch = t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('Unexpected provider call');
  });
  const file = { role: 'user', parts: [{ type: 'file' }] };
  assert.equal(
    (await POST(request(JSON.stringify({ messages: [file] })))).status,
    400
  );
  const longMessage = {
    role: 'user',
    parts: [{ type: 'text', text: 'т'.repeat(9000) }],
  };
  assert.equal(
    (
      await POST(
        request(JSON.stringify({ messages: [longMessage, longMessage] }))
      )
    ).status,
    413
  );
  assert.equal(fetch.mock.callCount(), 0);
  assert.equal(budgetCalls.length, 0);
  assert.equal(active.size, 0);
});

test('budget exhaustion and Redis errors prevent model calls', async (t) => {
  const { POST } = await import('./route');
  const fetch = t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('Unexpected provider call');
  });
  t.mock.method(console, 'error', () => {});
  budgetReset = Math.floor(Date.now() / 1000) + 15;
  const limited = await POST(request(question));
  assert.equal(limited.status, 429);
  assert.equal((await limited.json()).error.code, 'AI_BUDGET_EXHAUSTED');
  assert.equal(active.size, 0);
  redisUnavailable = true;
  assert.equal((await POST(request(question))).status, 503);
  assert.equal(fetch.mock.callCount(), 0);
});

test('chat checks the budget again before a tool follow-up', async (t) => {
  const { POST } = await import('./route');
  const { productCatalogRepository } =
    await import('@/modules/products/infra/product-catalog.repo');
  const search = t.mock.method(
    productCatalogRepository,
    'searchByName',
    async () => undefined
  );
  const fetch = t.mock.method(globalThis, 'fetch', async () => {
    budgetReset = Math.floor(Date.now() / 1000) + 15;
    const chunk = { id: 'tool-step', model: 'test-model', created: 1 };
    return new Response(
      [
        `data: ${JSON.stringify({
          ...chunk,
          choices: [
            {
              index: 0,
              delta: {
                tool_calls: [
                  {
                    index: 0,
                    id: 'product-lookup',
                    type: 'function',
                    function: {
                      name: 'searchProductTool',
                      arguments: JSON.stringify({ productName: 'ТАНОС 5' }),
                    },
                  },
                ],
              },
              finish_reason: null,
            },
          ],
        })}`,
        `data: ${JSON.stringify({
          ...chunk,
          choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }],
          usage: { prompt_tokens: 50, completion_tokens: 20, total_tokens: 70 },
        })}`,
        'data: [DONE]',
        '',
      ].join('\n\n'),
      { headers: { 'Content-Type': 'text/event-stream' } }
    );
  });
  const response = await POST(request(question));
  assert.equal(response.status, 200);
  assert.match(await response.text(), /ИИ-консультант временно недоступен/);
  assert.equal(search.mock.callCount(), 1);
  assert.equal(fetch.mock.callCount(), 1);
  assert.deepEqual(
    budgetCalls.map((args) => args.length),
    [5, 3, 5]
  );
  assert.equal(active.size, 0);
});

test('handoff bounds the raw body before parsing it', async () => {
  const { POST } = await import('./handoff/route');
  const response = await POST(request(' '.repeat(128 * 1024 + 1)));
  assert.equal(response.status, 413);
  assert.equal(budgetCalls.length, 0);
  assert.equal(active.size, 0);
});

test('canceling the response aborts the provider and releases its slot', async (t) => {
  const { POST } = await import('./route');
  let providerSignal: AbortSignal | undefined;
  t.mock.method(
    globalThis,
    'fetch',
    async (_url: unknown, init: RequestInit) => {
      providerSignal = init.signal ?? undefined;
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          providerSignal?.addEventListener('abort', () => controller.close(), {
            once: true,
          });
        },
      });
      return new Response(body, {
        headers: { 'Content-Type': 'text/event-stream' },
      });
    }
  );
  const response = await POST(request(question));
  assert.equal(response.status, 200);
  for (let attempt = 0; attempt < 10 && !providerSignal; attempt++) {
    await new Promise<void>((resolve) => setImmediate(resolve));
  }
  assert.ok(providerSignal);
  await response.body?.cancel();
  assert.equal(providerSignal.aborted, true);
  assert.equal(active.size, 0);
  assert.equal(budgetCalls.length, 1);
});
