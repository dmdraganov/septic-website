import { assert, expect, test } from 'vitest';
import { hashPassword, verifyPassword } from './password';

const password = 'Example password! 🔑';

test('Argon2id password hashes use distinct salts and fit the database column', async () => {
  const first = await hashPassword(password);
  const second = await hashPassword(password);

  expect(first).toMatch(/^\$argon2id\$/);
  assert.ok(first.length <= 100);
  expect(first).not.toBe(second);
  expect(await verifyPassword(password, first)).toBe(true);
  expect(await verifyPassword('wrong', first)).toBe(false);
});

test('missing or invalid hashes cannot authenticate', async () => {
  expect(await verifyPassword(password)).toBe(false);
  expect(await verifyPassword(password, '$argon2id$invalid')).toBe(false);
});

test('password checks reject excess concurrency and release capacity', async () => {
  const checks = Array.from({ length: 4 }, () => verifyPassword('password'));
  await expect(verifyPassword('password')).rejects.toMatchObject({
    code: 'rate_limited',
  });
  expect(await Promise.all(checks)).toStrictEqual([false, false, false, false]);
  expect(await verifyPassword('password')).toBe(false);
});
