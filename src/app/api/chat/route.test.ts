import assert from 'node:assert/strict';
import { test } from 'node:test';

function request(body: string) {
  return new Request('http://localhost/api/chat', { method: 'POST', body });
}

test('chat returns client errors for malformed and oversized input', async () => {
  process.env.DB_URL ??= 'postgres://unused';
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
  process.env.DB_URL ??= 'postgres://unused';
  process.env.AI_API_KEY = 'test-key';
  process.env.AI_API_URL = 'https://provider.invalid/v1';
  const { POST } = await import('./route');
  const chunk = {
    id: 'chat-1',
    model: 'test-model',
    created: 1,
  };
  t.mock.method(
    globalThis,
    'fetch',
    async () =>
      new Response(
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
            }),
          'data: [DONE]',
          '',
        ].join('\n\n'),
        { headers: { 'Content-Type': 'text/event-stream' } }
      )
  );
  const response = await POST(
    request(
      JSON.stringify({
        messages: [
          {
            id: 'user-1',
            role: 'user',
            parts: [{ type: 'text', text: 'Подскажите модель.' }],
          },
        ],
      })
    )
  );
  assert.equal(response.status, 200);
  assert.ok(response.headers.get('X-Request-Id'));
  assert.equal(response.headers.get('x-vercel-ai-ui-message-stream'), 'v1');
  const stream = await response.text();
  assert.match(stream, /"type":"text-delta","id":".+","delta":"Ответ"/);
  assert.match(stream, /data: \[DONE\]/);
});
