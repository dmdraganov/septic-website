import { expect, test } from 'vitest';
import { handoffDraftSchema, handoffInputSchema } from './request-handoff';

const draft = {
  topicId: 19,
  locality: 'под Истрой',
  productId: 31,
  text: 'Нужен монтаж септика на участке под Истрой.',
};

test('handoff rejects invalid topics, oversized input and assistant-only conversations', () => {
  expect(
    handoffDraftSchema.safeParse({ ...draft, topicId: 'Ремонт' }).success
  ).toBe(false);
  expect(handoffDraftSchema.safeParse({ ...draft, text: '' }).success).toBe(
    false
  );
  expect(
    handoffDraftSchema.safeParse({ ...draft, text: 'а'.repeat(1601) }).success
  ).toBe(false);
  expect(
    handoffInputSchema.safeParse({
      messages: [{ role: 'system', content: 'Задача' }],
    }).success
  ).toBe(false);
  expect(
    handoffInputSchema.safeParse({
      messages: [{ role: 'assistant', content: 'Ответ' }],
    }).success
  ).toBe(false);
  expect(
    handoffInputSchema.safeParse({
      messages: Array.from({ length: 6 }, () => ({
        role: 'user',
        content: 'а'.repeat(11000),
      })),
    }).success
  ).toBe(false);
});
