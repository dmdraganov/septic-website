import assert from 'node:assert/strict';
import { test } from 'node:test';
import { officeCommandSchema } from '../../domain/office-command';
import { officeProductFormSchema } from '@/modules/products/domain/office-product-form';
import { officeImageFormSchema } from '@/modules/products/domain/office-image-form';
import {
  officeFilterSchema,
  parseOfficeDocumentSearch,
  parseOfficeSearch,
} from './search-params';
import { officeReturnHref } from '@/shared/domain/office-search';
import {
  normalizeRequestQueueFilters,
  switchRequestQueue,
  officeClientPath,
} from '../../domain/office-request';
import { requestAccountSearchSchema } from './office-form-schemas';

test('request account lookup accepts short names and exact account numbers', () => {
  for (const query of ['Ли', '№2', '#2']) {
    assert.equal(
      requestAccountSearchSchema.parse({ query: ` ${query} ` }).query,
      query
    );
  }
  assert.equal(
    requestAccountSearchSchema.safeParse({ query: ' ' }).success,
    false
  );
  assert.equal(
    requestAccountSearchSchema.safeParse({ query: 'а'.repeat(101) }).success,
    false
  );
  assert.equal(
    requestAccountSearchSchema.safeParse({ query: 'клиент@example.test' })
      .success,
    true
  );
  assert.deepEqual(parseOfficeSearch({ account: '№2' }), { account: '№2' });
});

test('office return links retain the list context and stay on allowed routes', () => {
  const allowed = ['/admin/requests', officeClientPath];
  const queue = '/admin/requests?view=overdue#office-results';
  assert.equal(officeReturnHref(queue, allowed), queue);
  const client =
    '/admin/clients/5?back=%2Fadmin%2Fclients%3Fq%3D5#client-requests';
  assert.equal(officeReturnHref(client, allowed), client);
  for (const href of [
    '//example.test/admin/requests',
    '/admin/requests/../../account',
    '/admin/requests%2f..%2faccess',
    '/admin/audit#changes',
  ])
    assert.equal(officeReturnHref(href, allowed), undefined);
});

test('the product editor reports the price and capacity against their fields', () => {
  const input = {
    operation: 'save',
    name: 'ТАНОС 5',
    slug: 'tanos-5',
    price: '0',
    dischargeType: 'gravity',
    heightMm: '1500',
    widthMm: '1000',
    lengthMm: '1000',
    usersMin: '5',
    usersMax: '4',
    weightKg: '150',
    peakFlowL: '200',
    depthInflowCm: '50',
    performanceM3PerDay: '0,8',
    energyConsumptionKwtPerDay: '0,2',
  };
  const invalid = officeProductFormSchema.safeParse(input);
  assert.equal(invalid.success, false);
  assert.deepEqual(
    invalid.error?.issues.map(({ path }) => path[0]),
    ['price', 'usersMax']
  );

  const valid = officeProductFormSchema.parse({
    ...input,
    price: '89990,50',
    usersMax: '6',
  });
  assert.equal(valid.operation, 'save');
  assert.equal(valid.draft.price, '89990.50');
  assert.equal(valid.draft.performanceM3PerDay, 0.8);
});

test('a manual request accepts only the +7 dialing format', () => {
  const input = {
    operation: 'manualRequest',
    key: '7936c994-8300-49c3-85cc-f3bd8cff77a5',
    name: 'Клиент',
    topicId: '1',
    locality: 'Истра',
    address: '',
    text: '',
    source: 'phone',
    evidence: 'Подтверждено по телефону',
    consentVersionId: '1',
    consentAt: '2026-11-17T12:00',
  };
  for (const phone of [
    '+7 (999) 123-45-67',
    '+79991234567',
    '8 999 123-45-67',
  ]) {
    assert.equal(
      officeCommandSchema.safeParse({ ...input, phone }).success,
      true
    );
  }
  const invalid = officeCommandSchema.safeParse({
    ...input,
    phone: '+1 (202) 555-0100',
  });
  assert.equal(invalid.error?.issues[0].path[0], 'phone');
});

test('office catalog search combines publication, draft and recommendation filters', () => {
  const params = {
    q: 'ТАНОС',
    sort: 'name-desc',
    publication: 'published',
    draft: 'yes',
    recommendation: 'yes',
  };
  assert.deepEqual(parseOfficeSearch(params), params);
  assert.deepEqual(officeFilterSchema('/admin/catalog').parse(params), params);
  assert.deepEqual(parseOfficeSearch({ recommendation: 'no' }), {
    recommendation: 'no',
  });
  assert.deepEqual(parseOfficeSearch({ recommendation: 'unknown' }), {});
});

test('reverse table sorting survives both URL parsing and filter form validation', () => {
  for (const [path, sort] of [
    ['/admin/catalog', 'price-desc'],
    ['/admin/requests', 'oldest'],
    ['/admin/requests', 'contact-desc'],
    ['/admin/requests', 'closed-asc'],
    ['/admin/clients', 'open-requests-asc'],
  ]) {
    const params = { sort, pageSize: '15' };
    assert.deepEqual(parseOfficeSearch(params), params);
    assert.deepEqual(officeFilterSchema(path).parse(params), params);
  }
});

test('switching queues keeps ordering and search but drops incompatible time and page', () => {
  const search = {
    view: 'mine',
    q: 'Истра',
    topic: '2',
    pageSize: '15',
    page: '2',
    contactPeriod: 'upcoming-today',
    sort: 'contact-asc',
  };
  const late = switchRequestQueue(search, 'overdue');
  assert.equal(late.contactPeriod, undefined);
  assert.equal(late.page, undefined);
  assert.equal(late.sort, undefined);
  const all = switchRequestQueue(late, '');
  assert.equal(all.sort, 'contact-asc');
  assert.equal(all.pageSize, search.pageSize);
  assert.equal(all.q, search.q);
  assert.equal(all.topic, search.topic);
});

test('contact filters and sorting apply only when the contact column is shown', () => {
  const filters = { contactPeriod: 'today', sort: 'contact-desc' };
  assert.deepEqual(
    parseOfficeSearch(filters, ['contactPeriod', 'sort']),
    filters
  );
  assert.deepEqual(
    officeFilterSchema('/admin/requests').parse(filters),
    filters
  );
  assert.deepEqual(normalizeRequestQueueFilters(filters), filters);

  const closed = normalizeRequestQueueFilters({ ...filters, status: 'closed' });
  assert.equal(closed.contactPeriod, undefined);
  assert.equal(closed.sort, undefined);
  assert.equal(
    normalizeRequestQueueFilters({ sort: 'closed-desc', view: 'mine' }).sort,
    undefined
  );
});

test('the closed request filter survives navigation and clears in open queues', () => {
  const filters = { status: 'closed', reason: 'duplicate' };
  assert.deepEqual(parseOfficeSearch(filters, ['status', 'reason']), filters);
  assert.deepEqual(
    officeFilterSchema('/admin/requests').parse(filters),
    filters
  );
  assert.deepEqual(normalizeRequestQueueFilters(filters), filters);

  const overdue = normalizeRequestQueueFilters({ ...filters, view: 'overdue' });
  assert.equal(overdue.status, undefined);
  assert.equal(overdue.reason, undefined);
});

test('date-range filters report errors near the end and revisions use numeric IDs', () => {
  const range = officeFilterSchema('/admin/requests').safeParse({
    from: '2026-11-18',
    to: '2026-11-16',
  });
  assert.equal(range.error?.issues[0].path[0], 'to');
  assert.equal(
    officeFilterSchema('/admin/documents/consent').safeParse({
      from: '1',
      to: '2',
    }).success,
    true
  );
  assert.deepEqual(
    parseOfficeSearch({ page: '-1', from: '31.02.2026', q: ['two', 'values'] }),
    { from: '31.02.2026' }
  );
  assert.deepEqual(
    parseOfficeDocumentSearch({
      from: '2026-11-18',
      to: '2',
      q: 'a',
    }),
    { to: '2' }
  );
  assert.deepEqual(
    parseOfficeSearch({ page: '2', account: '№2' }, ['account']),
    { account: '№2' }
  );
});

test('document list controls work without a revision comparison', () => {
  const params = {
    revisionStatus: 'archived',
    sort: 'changed-asc',
    page: '2',
    pageSize: '15',
  };
  const schema = officeFilterSchema('/admin/documents/privacy');
  assert.deepEqual(parseOfficeDocumentSearch(params), params);
  assert.deepEqual(schema.parse(params), params);
  assert.equal(
    schema.safeParse({ ...params, from: '2', to: '2' }).success,
    false
  );
});

test('an empty product photo and overlong alt text have distinct field errors', () => {
  const invalid = officeImageFormSchema.safeParse({
    file: new File([], 'photo.png', { type: 'image/png' }),
    alt: 'а'.repeat(251),
  });
  assert.deepEqual(
    invalid.error?.issues.map(({ path }) => path[0]),
    ['file', 'alt']
  );
});
