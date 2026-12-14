import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyDraft } from '../model/request';
import {
  createRequestStore,
  resetRequest,
  submitRequest,
} from './request-store';
import type { RequestReceipt } from './submit-request';

const input = {
  ...emptyDraft,
  name: 'Александр',
  phone: '+7 (999) 123-45-67',
  locality: 'Истра',
  topicId: 17,
  consent: true as const,
  consentVersionId: 23,
};

test('reset aborts the in-flight submission and a late result cannot finish its replacement', async () => {
  const attempts: {
    signal: AbortSignal;
    finish: (receipt: RequestReceipt) => void;
  }[] = [];
  const store = createRequestStore(17, (_input, signal) => {
    return new Promise<RequestReceipt>((finish) =>
      attempts.push({ signal, finish })
    );
  });
  const first = store.dispatch(submitRequest(input));
  await store.dispatch(submitRequest(input));
  assert.equal(attempts.length, 1);

  store.dispatch(resetRequest());
  assert.equal(attempts[0].signal.aborted, true);
  assert.equal(store.getState().status, 'idle');

  const second = store.dispatch(submitRequest(input));
  attempts[0].finish({ id: 40, inAccount: true });
  await first;
  assert.equal(attempts[1].signal.aborted, false);
  assert.equal(store.getState().status, 'submitting');

  attempts[1].finish({ id: 42, inAccount: true });
  await second;
  assert.equal(store.getState().status, 'success');
  assert.deepEqual(store.getState().receipt, { id: 42, inAccount: true });
});

test('a retry keeps the submission ID until the payload changes', async () => {
  const ids: Array<string | undefined> = [];
  const store = createRequestStore(17, async ({ submissionId }) => {
    ids.push(submissionId);
    throw new Error('Response unavailable');
  });
  await store.dispatch(submitRequest(input));
  await store.dispatch(submitRequest(input));
  await store.dispatch(submitRequest({ ...input, text: 'Новый комментарий' }));
  assert.ok(ids[0]);
  assert.equal(ids[0], ids[1]);
  assert.notEqual(ids[1], ids[2]);
});
