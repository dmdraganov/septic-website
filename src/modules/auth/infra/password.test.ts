import assert from 'node:assert/strict';
import test from 'node:test';
import { hashPassword, verifyPassword } from './password';

const password = 'Example password! 🔑';

test('Argon2id password hashes use distinct salts and fit the database column', async () => {
  const first = await hashPassword(password);
  const second = await hashPassword(password);

  assert.match(first, /^\$argon2id\$/);
  assert.ok(first.length <= 100);
  assert.notEqual(first, second);
  assert.equal(await verifyPassword(password, first), true);
  assert.equal(await verifyPassword('wrong', first), false);
});

test('missing or invalid hashes cannot authenticate', async () => {
  assert.equal(await verifyPassword(password), false);
  assert.equal(await verifyPassword(password, '$argon2id$invalid'), false);
});

test('password checks reject excess concurrency and release capacity', async () => {
  const checks = Array.from({ length: 4 }, () => verifyPassword('password'));
  await assert.rejects(verifyPassword('password'), { code: 'rate_limited' });
  assert.deepEqual(await Promise.all(checks), [false, false, false, false]);
  assert.equal(await verifyPassword('password'), false);
});
