import assert from 'node:assert/strict';
import { test } from 'node:test';
import { officeCommandSchema } from '../../domain/office-command';
import { officeProductFormSchema } from '@/modules/products/domain/office-product-form';
import { officeImageFormSchema } from '@/modules/products/domain/office-image-form';
import {
  officeFilterSchema,
  parseOfficeDocumentComparisonSearch,
  parseOfficeSearch,
} from './search-params';
import { officeReturnHref } from '@/shared/domain/office-search';
import { officeClientPath } from '../../domain/office-request';
import {
  officeAccountSearchSchema,
  requestAccountSearchSchema,
} from './office-form-schemas';

test('request account lookup accepts short names and exact account numbers', () => {
  for (const query of ['Ли', '№2', '#2']) {
    assert.equal(
      requestAccountSearchSchema.parse({ query: ` ${query} ` }).query,
      query
    );
    assert.equal(officeAccountSearchSchema.safeParse({ query }).success, false);
  }
  for (const schema of [
    requestAccountSearchSchema,
    officeAccountSearchSchema,
  ]) {
    assert.equal(schema.safeParse({ query: ' ' }).success, false);
    assert.equal(schema.safeParse({ query: 'а'.repeat(101) }).success, false);
    assert.equal(
      schema.safeParse({ query: 'клиент@example.test' }).success,
      true
    );
  }
  assert.deepEqual(parseOfficeSearch({ account: '№2' }), { account: '№2' });
});

test('office return links retain the list context and stay on allowed routes', () => {
  const allowed = ['/admin/visits', officeClientPath];
  const calendar = '/admin/visits?from=2026-11-17#calendar-visit-2026-11-17-2';
  assert.equal(officeReturnHref(calendar, allowed), calendar);
  const client = '/admin/clients/5?back=%2Fadmin%2Fclients%3Fq%3D5#client-work';
  assert.equal(officeReturnHref(client, allowed), client);
  for (const href of [
    '//example.test/admin/visits',
    '/admin/visits/../../account',
    '/admin/visits%2f..%2faccess',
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

test('equipment accepts a Russian phone number and a model selected from the catalog', () => {
  const input = {
    operation: 'editEquipment',
    productId: '7',
    customerName: 'Клиент',
    contactPhone: '+7 (999) 123-45-67',
    locality: 'Истра',
    address: 'Лесная, 5',
    serialNumber: '',
  };
  const valid = officeCommandSchema.parse(input);
  assert.equal(valid.operation, 'editEquipment');
  assert.equal(valid.externalModel, '');
  const invalid = officeCommandSchema.safeParse({
    ...input,
    contactPhone: '+375 (29) 123-45-67',
  });
  assert.equal(invalid.error?.issues[0].path[0], 'contactPhone');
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

test('office catalog search retains sorting and the recommendation filter', () => {
  const params = { q: 'ТАНОС', sort: 'name-desc', recommendation: 'yes' };
  assert.deepEqual(parseOfficeSearch(params), params);
  assert.deepEqual(officeFilterSchema('/admin/catalog').parse(params), params);
  assert.deepEqual(parseOfficeSearch({ recommendation: 'no' }), {
    recommendation: 'no',
  });
  assert.deepEqual(parseOfficeSearch({ recommendation: 'unknown' }), {});
});

test('reverse table sorting survives both URL parsing and filter form validation', () => {
  for (const [path, sort] of [
    ['/admin/equipment', 'service-desc'],
    ['/admin/equipment', 'oldest'],
    ['/admin/requests', 'contact-desc'],
    ['/admin/notifications/deliveries', 'delivery-desc'],
  ]) {
    const params = { sort, pageSize: '15' };
    assert.deepEqual(parseOfficeSearch(params), params);
    assert.deepEqual(officeFilterSchema(path).parse(params), params);
  }
});

test('date-range filters report errors near the end and revisions use numeric IDs', () => {
  const range = officeFilterSchema('/admin/visits').safeParse({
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
    parseOfficeDocumentComparisonSearch({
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

test('a visit can be scheduled with a time, address and site contact', () => {
  const command = officeCommandSchema.parse({
    operation: 'scheduleVisit',
    requestId: '1',
    startsAt: '2026-11-17T12:00',
    endsAt: '2026-11-17T13:00',
    address: 'Истра, Лесная, 10',
    contact: '+7 999 123-45-67',
    key: '7936c994-8300-49c3-85cc-f3bd8cff77a5',
  });
  assert.equal(command.operation, 'scheduleVisit');
});
