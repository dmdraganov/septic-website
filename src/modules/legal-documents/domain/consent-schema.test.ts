import { assert, expect, test } from 'vitest';
import { consentSchema } from './consent-schema';

test('forms require explicit consent and share the same validation message', () => {
  expect(consentSchema.safeParse(true).success).toBe(true);
  const result = consentSchema.safeParse(false);
  if (result.success) assert.fail('Expected a consent error');
  expect(result.error.issues[0].message).toBe(
    'Дайте согласие на обработку персональных данных'
  );

  for (const value of [undefined, null, 'true', 1]) {
    expect(consentSchema.safeParse(value).success).toBe(false);
  }
});
