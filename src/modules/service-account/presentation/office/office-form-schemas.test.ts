import { assert, expect, test } from 'vitest';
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
    expect(
      requestAccountSearchSchema.parse({ query: ` ${query} ` }).query
    ).toBe(query);
  }
  expect(requestAccountSearchSchema.safeParse({ query: ' ' }).success).toBe(
    false
  );
  expect(
    requestAccountSearchSchema.safeParse({ query: 'а'.repeat(101) }).success
  ).toBe(false);
  expect(
    requestAccountSearchSchema.safeParse({ query: 'клиент@example.test' })
      .success
  ).toBe(true);
  expect(parseOfficeSearch({ account: '№2' })).toStrictEqual({ account: '№2' });
});

test('office return links retain the list context and stay on allowed routes', () => {
  const allowed = ['/admin/requests', officeClientPath];
  const queue = '/admin/requests?view=overdue#office-results';
  expect(officeReturnHref(queue, allowed)).toBe(queue);
  const client =
    '/admin/clients/5?back=%2Fadmin%2Fclients%3Fq%3D5#client-requests';
  expect(officeReturnHref(client, allowed)).toBe(client);
  for (const href of [
    '//example.test/admin/requests',
    '/admin/requests/../../account',
    '/admin/requests%2f..%2faccess',
    '/admin/audit#changes',
  ])
    expect(officeReturnHref(href, allowed)).toBe(undefined);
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
  expect(invalid.success).toBe(false);
  expect(invalid.error?.issues.map(({ path }) => path[0])).toStrictEqual([
    'price',
    'usersMax',
  ]);

  const valid = officeProductFormSchema.parse({
    ...input,
    price: '89990,50',
    usersMax: '6',
  });
  assert.ok(valid.operation === 'save');
  expect(valid.draft.price).toBe('89990.50');
  expect(valid.draft.performanceM3PerDay).toBe(0.8);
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
    expect(officeCommandSchema.safeParse({ ...input, phone }).success).toBe(
      true
    );
  }
  const invalid = officeCommandSchema.safeParse({
    ...input,
    phone: '+1 (202) 555-0100',
  });
  expect(invalid.error?.issues[0].path[0]).toBe('phone');
});

test('office catalog search combines publication, draft and recommendation filters', () => {
  const params = {
    q: 'ТАНОС',
    sort: 'name-desc',
    publication: 'published',
    draft: 'yes',
    recommendation: 'yes',
  };
  expect(parseOfficeSearch(params)).toStrictEqual(params);
  expect(officeFilterSchema('/admin/catalog').parse(params)).toStrictEqual(
    params
  );
  expect(parseOfficeSearch({ recommendation: 'no' })).toStrictEqual({
    recommendation: 'no',
  });
  expect(parseOfficeSearch({ recommendation: 'unknown' })).toStrictEqual({});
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
    expect(parseOfficeSearch(params)).toStrictEqual(params);
    expect(officeFilterSchema(path).parse(params)).toStrictEqual(params);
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
  expect(late.contactPeriod).toBe(undefined);
  expect(late.page).toBe(undefined);
  expect(late.sort).toBe(undefined);
  const all = switchRequestQueue(late, '');
  expect(all.sort).toBe('contact-asc');
  expect(all.pageSize).toBe(search.pageSize);
  expect(all.q).toBe(search.q);
  expect(all.topic).toBe(search.topic);
});

test('contact filters and sorting apply only when the contact column is shown', () => {
  const filters = { contactPeriod: 'today', sort: 'contact-desc' };
  expect(parseOfficeSearch(filters, ['contactPeriod', 'sort'])).toStrictEqual(
    filters
  );
  expect(officeFilterSchema('/admin/requests').parse(filters)).toStrictEqual(
    filters
  );
  expect(normalizeRequestQueueFilters(filters)).toStrictEqual(filters);

  const closed = normalizeRequestQueueFilters({ ...filters, status: 'closed' });
  expect(closed.contactPeriod).toBe(undefined);
  expect(closed.sort).toBe(undefined);
  expect(
    normalizeRequestQueueFilters({ sort: 'closed-desc', view: 'mine' }).sort
  ).toBe(undefined);
});

test('the closure reason only applies to requests closed without a result', () => {
  const filters = { status: 'cancelled', reason: 'duplicate' };
  expect(parseOfficeSearch(filters, ['status', 'reason'])).toStrictEqual(
    filters
  );
  expect(officeFilterSchema('/admin/requests').parse(filters)).toStrictEqual(
    filters
  );
  expect(normalizeRequestQueueFilters(filters)).toStrictEqual(filters);

  for (const status of [undefined, 'closed', 'completed', 'in_progress']) {
    expect(normalizeRequestQueueFilters({ ...filters, status }).reason).toBe(
      undefined
    );
  }

  const overdue = normalizeRequestQueueFilters({ ...filters, view: 'overdue' });
  expect(overdue.status).toBe(undefined);
  expect(overdue.reason).toBe(undefined);
});

test('review presence is preserved across queues and validated at the URL boundary', () => {
  for (const reviewPresence of ['yes', 'no']) {
    const filters = { reviewPresence };
    expect(parseOfficeSearch(filters, ['reviewPresence'])).toStrictEqual(
      filters
    );
    expect(officeFilterSchema('/admin/requests').parse(filters)).toStrictEqual(
      filters
    );
    expect(switchRequestQueue(filters, 'overdue').reviewPresence).toBe(
      reviewPresence
    );
  }
  expect(parseOfficeSearch({ reviewPresence: 'published' })).toStrictEqual({});
});

test('date-range filters report errors near the end and revisions use numeric IDs', () => {
  const range = officeFilterSchema('/admin/requests').safeParse({
    from: '2026-11-18',
    to: '2026-11-16',
  });
  expect(range.error?.issues[0].path[0]).toBe('to');
  expect(
    officeFilterSchema('/admin/documents/consent').safeParse({
      from: '1',
      to: '2',
    }).success
  ).toBe(true);
  expect(
    parseOfficeSearch({ page: '-1', from: '31.02.2026', q: ['two', 'values'] })
  ).toStrictEqual({ from: '31.02.2026' });
  expect(
    parseOfficeDocumentSearch({
      from: '2026-11-18',
      to: '2',
      q: 'a',
    })
  ).toStrictEqual({ to: '2' });
  expect(
    parseOfficeSearch({ page: '2', account: '№2' }, ['account'])
  ).toStrictEqual({ account: '№2' });
});

test('document list controls work without a revision comparison', () => {
  const params = {
    revisionStatus: 'archived',
    sort: 'changed-asc',
    page: '2',
    pageSize: '15',
  };
  const schema = officeFilterSchema('/admin/documents/privacy');
  expect(parseOfficeDocumentSearch(params)).toStrictEqual(params);
  expect(schema.parse(params)).toStrictEqual(params);
  expect(schema.safeParse({ ...params, from: '2', to: '2' }).success).toBe(
    false
  );
});

test('an empty product photo and overlong alt text have distinct field errors', () => {
  const invalid = officeImageFormSchema.safeParse({
    file: new File([], 'photo.png', { type: 'image/png' }),
    alt: 'а'.repeat(251),
  });
  expect(invalid.error?.issues.map(({ path }) => path[0])).toStrictEqual([
    'file',
    'alt',
  ]);
});
