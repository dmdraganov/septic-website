import { assert, beforeEach, expect, test, vi } from 'vitest';

const active = new Set<string>();
const admissions: string[][] = [];
const budgetCalls: string[][] = [];
let retryMs: number;
let budgetReset: number;
let redisUnavailable: boolean;
vi.mock('redis', () => ({
  createClient: () => ({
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
  }),
}));

beforeEach(() => {
  vi.stubEnv('TRUSTED_CLIENT_IP_HEADER', 'x-test-client-ip');
  vi.stubEnv('AI_MODEL', 'test-model');
  vi.stubEnv('AI_PROVIDER', 'test-provider');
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

test('production chat rejects input before admission if no policy is published', async () => {
  vi.stubEnv('NODE_ENV', 'production');
  const { db } = await import('@/shared/infra/db/db');
  vi.spyOn(db.query.privacyDocuments, 'findFirst').mockResolvedValue(undefined);

  const { POST } = await import('./route');
  const { POST: handoff } = await import('./handoff/route');
  for (const submit of [POST, handoff]) {
    const response = await submit(request('not JSON'));
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe('CHAT_PRIVACY_UNAVAILABLE');
  }
  expect(admissions.length).toBe(0);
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
  expect(malformed.status).toBe(400);
  expect((await malformed.json()).error.code).toBe('INVALID_JSON');
  expect((await POST(request('x'.repeat(256 * 1024 + 1)))).status).toBe(413);
  expect(
    (await POST(request(JSON.stringify({ messages: Array(101).fill(null) }))))
      .status
  ).toBe(413);
  expect(
    (await POST(request(JSON.stringify({ messages: [null] })))).status
  ).toBe(400);
});

test('chat preserves the UI message stream on a successful provider response', async () => {
  const { POST } = await import('./route');
  const chunk = {
    id: 'chat-1',
    model: 'test-model',
    created: 1,
  };
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
    const body = JSON.parse(String(init?.body));
    expect(String(url)).toBe('https://provider.invalid/v1/chat/completions');
    expect(new Headers(init?.headers).get('authorization')).toBe(
      'Bearer test-key'
    );
    expect(body.model).toBe('test-model');
    expect(body.max_tokens).toBe(768);
    expect(body.stream_options.include_usage).toBe(true);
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
  });
  const response = await POST(request(question));
  expect(response.status).toBe(200);
  assert.ok(response.headers.get('X-Request-Id'));
  expect(response.headers.get('x-vercel-ai-ui-message-stream')).toBe('v1');
  expect(active.size).toBe(1);
  const stream = await response.text();
  expect(stream).toMatch(/"type":"text-delta","id":".+","delta":"Ответ"/);
  expect(stream).toMatch(/data: \[DONE\]/);
  expect(active.size).toBe(0);
  expect(budgetCalls.length).toBe(2);
  expect(budgetCalls[1].slice(1)).toStrictEqual(['50', '5']);
});

test('chat and handoff share admission before reading their bodies', async () => {
  const { POST } = await import('./route');
  const { POST: handoff } = await import('./handoff/route');
  retryMs = 1400;
  for (const handle of [POST, handoff]) {
    const req = request(question);
    const response = await handle(req);
    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toBe('2');
    expect(req.bodyUsed).toBe(false);
  }
  expect(admissions[0][0]).toBe(admissions[1][0]);
  expect(admissions[0][3]).toBe(admissions[1][3]);
  expect(budgetCalls.length).toBe(0);
});

test('verified sessions and IPv6 prefixes keep the same quota keys', async () => {
  const { POST } = await import('./route');
  const first = await POST(request('{', { 'x-test-client-ip': '2001:db8::1' }));
  const cookie = first.headers.get('set-cookie')?.split(';')[0];
  assert.ok(cookie);
  const sameSession = await POST(
    request('{', { 'x-test-client-ip': '2001:db8::2', cookie })
  );
  expect(admissions[0]).toStrictEqual(admissions[1]);
  expect(sameSession.headers.get('set-cookie')).toBe(null);
  await POST(
    request('{', { 'x-test-client-ip': '2001:db8::3', cookie: `${cookie}x` })
  );
  expect(admissions[2][2]).not.toBe(admissions[1][2]);
});

test('chat rejects non-text parts and overlong context before invoking the provider', async () => {
  const { POST } = await import('./route');
  const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    throw new Error('Unexpected provider call');
  });
  const file = { role: 'user', parts: [{ type: 'file' }] };
  expect(
    (await POST(request(JSON.stringify({ messages: [file] })))).status
  ).toBe(400);
  const longMessage = {
    role: 'user',
    parts: [{ type: 'text', text: 'т'.repeat(9000) }],
  };
  expect(
    (
      await POST(
        request(JSON.stringify({ messages: [longMessage, longMessage] }))
      )
    ).status
  ).toBe(413);
  expect(fetch).not.toHaveBeenCalled();
  expect(budgetCalls.length).toBe(0);
  expect(active.size).toBe(0);
});

test('budget exhaustion and Redis errors prevent model calls', async () => {
  const { POST } = await import('./route');
  const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    throw new Error('Unexpected provider call');
  });
  vi.spyOn(console, 'error').mockImplementation(() => {});
  budgetReset = Math.floor(Date.now() / 1000) + 15;
  const limited = await POST(request(question));
  expect(limited.status).toBe(429);
  expect((await limited.json()).error.code).toBe('AI_BUDGET_EXHAUSTED');
  expect(active.size).toBe(0);
  redisUnavailable = true;
  expect((await POST(request(question))).status).toBe(503);
  expect(fetch).not.toHaveBeenCalled();
});

test('chat checks the budget again before a tool follow-up', async () => {
  const { POST } = await import('./route');
  const { productCatalogRepository } =
    await import('@/modules/products/infra/product-catalog.repo');
  const search = vi
    .spyOn(productCatalogRepository, 'searchByName')
    .mockImplementation(async () => undefined);
  const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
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
  expect(response.status).toBe(200);
  expect(await response.text()).toMatch(/ИИ-консультант временно недоступен/);
  expect(search).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(budgetCalls.map((args) => args.length)).toStrictEqual([5, 3, 5]);
  expect(active.size).toBe(0);
});

const tanos5 = {
  name: 'ТАНОС 5',
  price: '125000.00',
  usersMin: 3,
  usersMax: 5,
  performanceM3PerDay: 1,
  peakFlowL: 220,
  dischargeType: 'gravity',
  depthInflowCm: 65,
} as const;
const tanos8 = {
  ...tanos5,
  name: 'ТАНОС 8',
  price: '165000.00',
  usersMin: 6,
  usersMax: 8,
  performanceM3PerDay: 1.6,
  peakFlowL: 390,
  dischargeType: 'forced',
} as const;
const createdAt = new Date('2026-10-24T00:00:00Z');
const productDetails = {
  createdAt,
  updatedAt: null,
  deletedAt: null,
  summary: null,
  heightMm: 2100,
  widthMm: 1100,
  lengthMm: 1300,
  weightKg: 150,
  energyConsumptionKwtPerDay: 1.5,
};
const productCard = {
  ...tanos5,
  slug: 'tanos-5',
  description: 'Подробная карточка модели.',
};
const scenarios = [
  {
    question: 'Какие модели у вас есть?',
    toolName: 'getCatalogTool',
    input: {},
    output: [
      { ...tanos5, url: '/products/tanos-5' },
      { ...tanos8, url: '/products/tanos-8' },
    ],
    reply: 'В каталоге есть ТАНОС 5 и ТАНОС 8.',
  },
  {
    question: 'Сколько стоит ТАНОС 5?',
    toolName: 'searchProductTool',
    input: { productName: 'ТАНОС 5' },
    output: productCard,
    reply: 'ТАНОС 5 стоит 125 000 ₽.',
  },
];

test.each(scenarios)(
  'chat answers "$question" using $toolName',
  async (scenario) => {
    const { POST } = await import('./route');
    const { productCatalogRepository } =
      await import('@/modules/products/infra/product-catalog.repo');
    const findAll = vi
      .spyOn(productCatalogRepository, 'findAll')
      .mockResolvedValue([
        { ...productDetails, ...productCard, id: 5, images: [] },
        {
          ...productDetails,
          ...tanos8,
          id: 8,
          description: null,
          slug: 'tanos-8',
          images: [],
        },
      ]);
    const search = vi
      .spyOn(productCatalogRepository, 'searchByName')
      .mockResolvedValue({
        ...productDetails,
        ...productCard,
        id: 5,
        publishedAt: createdAt,
        recommended: false,
        officeRevision: 0,
      });

    const toolCall = {
      index: 0,
      id: 'tool-call-1',
      type: 'function',
      function: {
        name: scenario.toolName,
        arguments: JSON.stringify(scenario.input),
      },
    };
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (_url, init) => {
        const body = JSON.parse(String(init?.body)) as {
          messages: { role: string; content: string }[];
          tools: { function: { name: string } }[];
        };
        expect(body.messages.find(({ role }) => role === 'user')?.content).toBe(
          scenario.question
        );
        expect(
          body.messages.find(({ role }) => role === 'system')?.content
        ).toContain(scenario.toolName);
        assert.ok(
          body.tools.some(
            ({ function: tool }) => tool.name === scenario.toolName
          )
        );
        const toolResult = body.messages.find(({ role }) => role === 'tool');
        if (toolResult) {
          const output = JSON.parse(toolResult.content);
          if (scenario.toolName === 'getCatalogTool') {
            expect(output).toStrictEqual(scenario.output);
          } else {
            expect(output).toMatchObject(scenario.output);
          }
        }

        const delta = toolResult
          ? { content: scenario.reply }
          : { tool_calls: [toolCall] };
        const chunk = { id: 'chat-tools', model: 'test-model', created: 1 };
        return new Response(
          [
            `data: ${JSON.stringify({ ...chunk, choices: [{ index: 0, delta, finish_reason: null }] })}`,
            `data: ${JSON.stringify({
              ...chunk,
              choices: [
                {
                  index: 0,
                  delta: {},
                  finish_reason: toolResult ? 'stop' : 'tool_calls',
                },
              ],
              usage: {
                prompt_tokens: 50,
                completion_tokens: 20,
                total_tokens: 70,
              },
            })}`,
            'data: [DONE]',
            '',
          ].join('\n\n'),
          { headers: { 'Content-Type': 'text/event-stream' } }
        );
      });

    const response = await POST(
      request(
        JSON.stringify({
          messages: [
            {
              role: 'user',
              parts: [{ type: 'text', text: scenario.question }],
            },
          ],
        })
      )
    );
    expect(response.status).toBe(200);
    expect(await response.text()).toContain(
      `"delta":${JSON.stringify(scenario.reply)}`
    );
    expect(fetch).toHaveBeenCalledTimes(2);

    if (scenario.toolName === 'getCatalogTool') {
      expect(findAll).toHaveBeenCalledWith(undefined);
      expect(search).not.toHaveBeenCalled();
    } else {
      expect(search).toHaveBeenCalledWith('ТАНОС 5');
      expect(findAll).not.toHaveBeenCalled();
    }
  }
);

test('catalog handles empty results, cancellation and the shared search limit', async () => {
  const { createChatTools } = await import('@/modules/ai/application/tools');
  const { productCatalogRepository } =
    await import('@/modules/products/infra/product-catalog.repo');
  const findAll = vi
    .spyOn(productCatalogRepository, 'findAll')
    .mockImplementation(async () => []);
  vi.spyOn(productCatalogRepository, 'searchByName').mockImplementation(
    async () => undefined
  );
  const { getCatalogTool, searchProductTool } = createChatTools();
  const options = {
    toolCallId: 'tool-call-1',
    messages: [],
    context: {},
  };
  const abortSignal = AbortSignal.abort();

  await expect(
    Promise.resolve().then(async () =>
      getCatalogTool.execute({}, { ...options, abortSignal })
    )
  ).rejects.toMatchObject({ name: 'AbortError' });
  expect(findAll).not.toHaveBeenCalled();

  await searchProductTool.execute({ productName: 'ТАНОС 5' }, options);
  for (let call = 0; call < 5; call++) {
    expect(await getCatalogTool.execute({}, options)).toStrictEqual([]);
  }
  expect(await getCatalogTool.execute({}, options)).toStrictEqual({
    error: 'Лимит поисков для ответа исчерпан.',
  });
  expect(findAll).toHaveBeenCalledTimes(5);
});

test('handoff bounds the raw body before parsing it', async () => {
  const { POST } = await import('./handoff/route');
  const response = await POST(request(' '.repeat(128 * 1024 + 1)));
  expect(response.status).toBe(413);
  expect(budgetCalls.length).toBe(0);
  expect(active.size).toBe(0);
});

test('canceling the response aborts the provider and releases its slot', async () => {
  const { POST } = await import('./route');
  const providerStarted = Promise.withResolvers<AbortSignal>();
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
    const providerSignal = init?.signal;
    assert.ok(providerSignal);
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        providerSignal.addEventListener('abort', () => controller.close(), {
          once: true,
        });
      },
    });
    providerStarted.resolve(providerSignal);
    return new Response(body, {
      headers: { 'Content-Type': 'text/event-stream' },
    });
  });
  const response = await POST(request(question));
  expect(response.status).toBe(200);
  const providerSignal = await providerStarted.promise;
  await response.body?.cancel();
  expect(providerSignal.aborted).toBe(true);
  expect(active.size).toBe(0);
  expect(budgetCalls.length).toBe(1);
});
