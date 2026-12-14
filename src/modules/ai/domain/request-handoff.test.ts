import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handoffDraftSchema, handoffInputSchema } from './request-handoff';

const draft = {
  topicId: 19,
  locality: 'под Истрой',
  productId: 31,
  text: 'Нужен монтаж септика на участке под Истрой.',
};

test('handoff rejects invalid topics, oversized input and assistant-only conversations', () => {
  assert.equal(
    handoffDraftSchema.safeParse({ ...draft, topicId: 'Ремонт' }).success,
    false
  );
  assert.equal(
    handoffDraftSchema.safeParse({ ...draft, text: '' }).success,
    false
  );
  assert.equal(
    handoffDraftSchema.safeParse({ ...draft, text: 'а'.repeat(1601) }).success,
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
