import assert from 'node:assert/strict';
import { test } from 'node:test';
import { authPageHref, getAuthReturnTo } from './return-to';

test('keeps a local page, including its query and fragment', () => {
  const target =
    '/products/septima-5?ref=catalog&search=%D0%B4%D0%BE%D0%BC#reviews';
  assert.equal(getAuthReturnTo(target), target);
  assert.equal(getAuthReturnTo('/account'), '/account');
  assert.equal(getAuthReturnTo('/#products'), '/#products');

  const login = new URL(
    authPageHref('/login', target, true),
    'https://example.test'
  );
  assert.equal(login.searchParams.get('returnTo'), target);
  assert.equal(login.searchParams.get('registered'), '1');
});

test('falls back to the home page for missing, malformed, or external destinations', () => {
  for (const target of [
    undefined,
    ['/account', '/contacts'],
    'https://example.test/contacts',
    'javascript:alert(1)',
    '//example.test',
    '/\\example.test',
    '/%5cexample.test',
    '/%2fexample.test',
    '/catalog/..//example.test',
    '/conta%ZZcts',
    '/a%0ab',
    '/a\tb',
  ]) {
    assert.equal(getAuthReturnTo(target), '/', JSON.stringify(target));
  }
});

test('rejects authentication pages even when the path needs normalization', () => {
  for (const target of [
    '/login',
    '/register/?ref=account',
    '/contacts/../login#form',
    '/contacts/%2e%2e/register',
    '/%6cogin',
  ]) {
    assert.equal(getAuthReturnTo(target), '/', target);
  }
});
