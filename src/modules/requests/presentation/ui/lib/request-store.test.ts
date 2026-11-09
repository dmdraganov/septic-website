import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyDraft } from '../model/request';
import {
  createRequestStore,
  resetRequest,
  submitRequest,
} from './request-store';

test('reset aborts the in-flight submission and a late result cannot finish its replacement', async () => {
  const attempts: { signal: AbortSignal; finish: () => void }[] = [];
  const store = createRequestStore(17, (_input, signal) => {
    return new Promise<void>((finish) => attempts.push({ signal, finish }));
  });
  const input = {
    ...emptyDraft,
    name: 'Александр',
    phone: '+7 (999) 123-45-67',
    locality: 'Истра',
    topicId: 17,
    consent: true as const,
    consentVersionId: 23,
  };

  const first = store.dispatch(submitRequest(input));
  await store.dispatch(submitRequest(input));
  assert.equal(attempts.length, 1);

  store.dispatch(resetRequest());
  assert.equal(attempts[0].signal.aborted, true);
  assert.equal(store.getState().status, 'idle');

  const second = store.dispatch(submitRequest(input));
  attempts[0].finish();
  await first;
  assert.equal(attempts[1].signal.aborted, false);
  assert.equal(store.getState().status, 'submitting');

  attempts[1].finish();
  await second;
  assert.equal(store.getState().status, 'success');
});
