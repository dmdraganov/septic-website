import assert from 'node:assert/strict';
import { test } from 'node:test';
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
    assert.equal(catalogHrefForOverview(overview), '/products');
  }
  for (const overview of [
    { total: 10, recommended: 10 },
    { total: 0, recommended: 0 },
  ]) {
    assert.equal(catalogHrefForOverview(overview), '/#products');
  }
  assert.equal(catalogHrefForOverview(null), '/#products');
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
  assert.equal(parsed.corrected, true);
  const href = catalogHref(parsed.query);
  assert.equal(
    href,
    '/products?q=%D0%A2%D0%90%D0%9D%D0%9E%D0%A1+%25_&sort=price-asc&page=2'
  );
  assert.equal(catalogReturnHref(href), href);
  assert.equal(
    parseCatalogQuery({ q: 'ТАНОС %_', sort: 'price-asc', page: '2' })
      .corrected,
    false
  );
});

test('accepts inclusive bounds and omits the first page', () => {
  const { query } = parseCatalogQuery({
    users: '2147483647',
    minPrice: '0',
    maxPrice: '100000000',
    page: '1',
  });
  assert.equal(
    catalogHref(query),
    '/products?users=2147483647&minPrice=0&maxPrice=100000000'
  );
  const invalid = parseCatalogQuery({
    users: '2147483648',
    minPrice: '-1',
    maxPrice: '100000001',
    page: '10001',
  });
  assert.equal(catalogHref(invalid.query), '/products');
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
    assert.equal(catalogReturnHref(from), undefined, from);
  }
});

test('preserves a custom page size in catalog and product return URLs', () => {
  const { query, corrected } = parseCatalogQuery({ page: '2', pageSize: '20' });
  const href = '/products?page=2&pageSize=20';
  assert.equal(corrected, false);
  assert.equal(catalogHref(query), href);
  assert.equal(catalogReturnHref(href), href);

  for (const pageSize of ['10', '100', ['20', '50']]) {
    const parsed = parseCatalogQuery({ pageSize });
    assert.equal(parsed.corrected, true);
    assert.equal(catalogHref(parsed.query), '/products');
  }
});
