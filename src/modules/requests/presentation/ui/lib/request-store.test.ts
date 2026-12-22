import { assert, expect, test } from 'vitest';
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
  expect(attempts.length).toBe(1);

  store.dispatch(resetRequest());
  expect(attempts[0].signal.aborted).toBe(true);
  expect(store.getState().status).toBe('idle');

  const second = store.dispatch(submitRequest(input));
  attempts[0].finish({ id: 40, inAccount: true });
  await first;
  expect(attempts[1].signal.aborted).toBe(false);
  expect(store.getState().status).toBe('submitting');

  attempts[1].finish({ id: 42, inAccount: true });
  await second;
  expect(store.getState().status).toBe('success');
  expect(store.getState().receipt).toStrictEqual({ id: 42, inAccount: true });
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
  expect(ids[0]).toBe(ids[1]);
  expect(ids[1]).not.toBe(ids[2]);
});
