import { expect, test } from 'vitest';
import { authPageHref, getAuthReturnTo } from './return-to';

test('keeps a local page, including its query and fragment', () => {
  const target =
    '/products/tanos-5?ref=catalog&search=%D0%B4%D0%BE%D0%BC#reviews';
  expect(getAuthReturnTo(target)).toBe(target);
  expect(getAuthReturnTo('/account')).toBe('/account');
  expect(getAuthReturnTo('/#products')).toBe('/#products');

  const login = new URL(
    authPageHref('/login', target, true),
    'https://example.test'
  );
  expect(login.searchParams.get('returnTo')).toBe(target);
  expect(login.searchParams.get('registered')).toBe('1');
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
    expect(getAuthReturnTo(target), JSON.stringify(target)).toBe('/');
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
    expect(getAuthReturnTo(target), target).toBe('/');
  }
});
