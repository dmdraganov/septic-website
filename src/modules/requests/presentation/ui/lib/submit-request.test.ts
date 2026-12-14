import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyDraft } from '../model/request';
import { ConsentVersionConflict, submitRequest } from './submit-request';

const input = {
  ...emptyDraft,
  name: 'Александр',
  phone: '+7 999 123 45 67',
  locality: 'Истра',
  topicId: 17,
  consent: true as const,
  consentVersionId: 23,
  submissionId: '746b39df-2405-4bd7-97a1-87f768f06d65',
};

test('submission posts validated form data and waits for a saved request ID', async () => {
  const controller = new AbortController();
  const receipt = await submitRequest(
    input,
    controller.signal,
    async (url, init) => {
      assert.equal(url, '/api/requests');
      assert.equal(init?.method, 'POST');
      assert.equal(init?.signal?.aborted, false);
      controller.abort();
      assert.equal(init?.signal?.aborted, true);
      assert.deepEqual(JSON.parse(String(init?.body)), input);
      return Response.json({ id: 42 }, { status: 201 });
    }
  );
  assert.deepEqual(receipt, { id: 42, inAccount: false });
});

test('server failures, invalid confirmations and network errors never report success', async () => {
  for (const fetcher of [
    async () =>
      Response.json({ error: 'Выбранная модель недоступна' }, { status: 400 }),
    async () => Response.json({}),
    async () => Response.json({ id: 0 }),
    async () => new Response('Invalid JSON'),
    async () => {
      throw new TypeError('Failed to fetch');
    },
  ]) {
    await assert.rejects(
      submitRequest(input, new AbortController().signal, fetcher)
    );
  }
  await assert.rejects(
    submitRequest(input, new AbortController().signal, async () =>
      Response.json({ error: 'Сервер недоступен' }, { status: 503 })
    ),
    /Сервер недоступен/
  );
});

test('a version conflict exposes the current ID to the form', async () => {
  await assert.rejects(
    submitRequest(input, new AbortController().signal, async () =>
      Response.json(
        { error: 'Согласие обновилось.', currentConsentVersionId: 24 },
        { status: 409 }
      )
    ),
    (error) =>
      error instanceof ConsentVersionConflict &&
      error.currentConsentVersionId === 24
  );
});
