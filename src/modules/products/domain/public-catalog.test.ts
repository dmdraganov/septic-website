import { expect, test } from 'vitest';
import {
  catalogHref,
  catalogHrefForOverview,
  catalogReturnHref,
  parseCatalogQuery,
} from './public-catalog';

test('enables the separate catalog only when a public model is outside the homepage selection', () => {
  for (const overview of [
    { total: 3, recommended: 2 },
    { total: 10, recommended: 6 },
    { total: 1, recommended: 0 },
  ]) {
    expect(catalogHrefForOverview(overview)).toBe('/products');
  }
  for (const overview of [
    { total: 10, recommended: 10 },
    { total: 0, recommended: 0 },
  ]) {
    expect(catalogHrefForOverview(overview)).toBe('/#products');
  }
  expect(catalogHrefForOverview(null)).toBe('/#products');
});

test('normalizes recognized values and removes duplicates and reversed price bounds', () => {
  const parsed = parseCatalogQuery({
    q: '  ТАНОС %_  ',
    users: ['3', '5'],
    discharge: 'invalid',
    minPrice: '160000',
    maxPrice: '80000',
    sort: 'price-asc',
    page: '0002',
    other: 'ignored',
  });
  expect(parsed.corrected).toBe(true);
  const href = catalogHref(parsed.query);
  expect(href).toBe(
    '/products?q=%D0%A2%D0%90%D0%9D%D0%9E%D0%A1+%25_&sort=price-asc&page=2'
  );
  expect(catalogReturnHref(href)).toBe(href);
  expect(
    parseCatalogQuery({ q: 'ТАНОС %_', sort: 'price-asc', page: '2' }).corrected
  ).toBe(false);
});

test('accepts inclusive bounds and omits the first page', () => {
  const { query } = parseCatalogQuery({
    users: '2147483647',
    minPrice: '0',
    maxPrice: '100000000',
    page: '1',
  });
  expect(catalogHref(query)).toBe(
    '/products?users=2147483647&minPrice=0&maxPrice=100000000'
  );
  const invalid = parseCatalogQuery({
    users: '2147483648',
    minPrice: '-1',
    maxPrice: '100000001',
    page: '10001',
  });
  expect(catalogHref(invalid.query)).toBe('/products');
});

test('rejects return addresses that cannot be produced by the catalog', () => {
  for (const from of [
    'https://other.example.test/products?page=2',
    '//other.example.test/products?page=2',
    '/products/tanos-5?page=2',
    '/products?q=ТАНОС',
    '/products?sort=price-desc&page=1',
    '/products?page=2&page=2',
    '/products?q=foo&other=bar',
    '/products?minPrice=20&maxPrice=10',
    '/products?page=2#catalog-results',
  ]) {
    expect(catalogReturnHref(from), from).toBe(undefined);
  }
});

test('preserves a custom page size in catalog and product return URLs', () => {
  const { query, corrected } = parseCatalogQuery({ page: '2', pageSize: '20' });
  const href = '/products?page=2&pageSize=20';
  expect(corrected).toBe(false);
  expect(catalogHref(query)).toBe(href);
  expect(catalogReturnHref(href)).toBe(href);

  for (const pageSize of ['10', '100', ['20', '50']]) {
    const parsed = parseCatalogQuery({ pageSize });
    expect(parsed.corrected).toBe(true);
    expect(catalogHref(parsed.query)).toBe('/products');
  }
});
