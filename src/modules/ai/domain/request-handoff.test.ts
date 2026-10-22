import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handoffDraftSchema, handoffInputSchema } from './request-handoff';

const draft = {
  topic: 'Монтаж',
  town: 'под Истрой',
  model: 'Септима 5',
  summary: 'Нужен монтаж септика на участке под Истрой.',
};

test('handoff rejects invalid topics, oversized input and assistant-only conversations', () => {
  assert.equal(
    handoffDraftSchema.safeParse({ ...draft, topic: 'Ремонт' }).success,
    false
  );
  assert.equal(
    handoffDraftSchema.safeParse({ ...draft, summary: '' }).success,
    false
  );
  assert.equal(
    handoffDraftSchema.safeParse({ ...draft, summary: 'а'.repeat(1601) })
      .success,
    false
  );
  assert.equal(
    handoffInputSchema.safeParse({
      messages: [{ role: 'system', content: 'Задача' }],
    }).success,
    false
  );
  assert.equal(
    handoffInputSchema.safeParse({
      messages: [{ role: 'assistant', content: 'Ответ' }],
    }).success,
    false
  );
  assert.equal(
    handoffInputSchema.safeParse({
      messages: Array.from({ length: 6 }, () => ({
        role: 'user',
        content: 'а'.repeat(11000),
      })),
    }).success,
    false
  );
});
