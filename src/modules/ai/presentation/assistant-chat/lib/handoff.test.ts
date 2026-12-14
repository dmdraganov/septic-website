import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type UIMessage } from 'ai';
import { requestAssistantHandoff } from './handoff';
import { handoffContext } from './messages';

const messages: UIMessage[] = [
  {
    id: '1',
    role: 'user',
    parts: [{ type: 'text', text: 'Нужен септик под Истрой.' }],
  },
  {
    id: '2',
    role: 'assistant',
    parts: [{ type: 'text', text: 'Сколько человек будет проживать?' }],
  },
];

test('handoff sends only conversation text and returns an editable summary with separate transcript', async () => {
  const fetcher: typeof fetch = async (url, init) => {
    assert.equal(url, '/api/chat/handoff');
    assert.equal(init?.method, 'POST');
    assert.equal(init?.signal, undefined);
    assert.deepEqual(JSON.parse(String(init?.body)), {
      messages: [
        { role: 'user', content: 'Нужен септик под Истрой.' },
        { role: 'assistant', content: 'Сколько человек будет проживать?' },
      ],
    });
    return Response.json({
      topicId: 1,
      locality: 'под Истрой',
      productId: null,
      text: 'Нужен подбор септика для участка под Истрой.',
    });
  };
  const result = await requestAssistantHandoff(messages, 19, fetcher);
  assert.equal(result.source, 'summary');
  assert.equal(result.draft.locality, 'под Истрой');
  assert.equal(result.draft.topicId, 1);
  assert.equal(
    result.draft.text,
    'Нужен подбор септика для участка под Истрой.'
  );
  assert.equal(result.transcript, handoffContext(messages));
});

test('provider errors, invalid responses and timeouts fall back to the full transcript', async () => {
  const fetchers: Array<typeof fetch> = [
    async () => Response.json({ error: 'Unavailable' }, { status: 503 }),
    async () => Response.json({ topicId: 'Неверная тема', text: 'Резюме' }),
    async () => new Response('not json'),
    async () => {
      throw new DOMException('Timed out', 'TimeoutError');
    },
  ];
  for (const fetcher of fetchers) {
    const result = await requestAssistantHandoff(messages, 19, fetcher);
    assert.equal(result.source, 'transcript');
    assert.deepEqual(result.draft, {
      topicId: 19,
      locality: '',
      productId: null,
      text: handoffContext(messages),
    });
  }
});

test('oversized conversations use the existing transcript without calling the provider', async () => {
  const longMessages: UIMessage[] = [
    {
      id: 'long',
      role: 'user',
      parts: [{ type: 'text', text: 'а'.repeat(12001) }],
    },
  ];
  const fetcher: typeof fetch = async () => {
    throw new Error('Must not fetch');
  };
  const result = await requestAssistantHandoff(longMessages, 19, fetcher);
  assert.equal(result.source, 'transcript');
  assert.equal(result.draft.text, handoffContext(longMessages));
});
