import assert from 'node:assert/strict';
import { test } from 'node:test';
import { consentSchema } from './consent-schema';

test('forms require explicit consent and share the same validation message', () => {
  assert.equal(consentSchema.safeParse(true).success, true);
  const result = consentSchema.safeParse(false);
  if (result.success) assert.fail('Expected a consent error');
  assert.equal(
    result.error.issues[0].message,
    'Дайте согласие на обработку персональных данных'
  );

  for (const value of [undefined, null, 'true', 1]) {
    assert.equal(consentSchema.safeParse(value).success, false);
  }
});
