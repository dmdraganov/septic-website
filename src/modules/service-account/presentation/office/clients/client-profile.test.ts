import { assert, expect, test } from 'vitest';
import { officeFilterSchema, parseOfficeSearch } from '../search-params';
import {
  accessFilters,
  assignmentWarning,
  closureSummary,
  roleChangeResult,
} from './client-profile';

test('access defaults to staff and resets a role within its parent tab', () => {
  expect(accessFilters({}).role).toBe('staff');
  expect(accessFilters(parseOfficeSearch({ accessRole: 'bad' })).role).toBe(
    'staff'
  );
  for (const [accessRole, scope] of [
    ['staff', 'staff'],
    ['manager', 'staff'],
    ['admin', 'staff'],
    ['user', 'all'],
    ['all', 'all'],
  ]) {
    const search = parseOfficeSearch({ accessRole, page: '3', q: 'a+b' });
    expect(search.accessRole).toBe(accessRole);
    assert.ok(officeFilterSchema('/admin/access').safeParse(search).success);
    const filters = accessFilters(search);
    expect(filters.reset).toBe(`/admin/access?accessRole=${scope}&q=a%2Bb`);
    expect(
      filters.tabs.filter((tab) => tab.current).map((tab) => tab.href)
    ).toStrictEqual([filters.reset]);
  }
});

test('closed request summary never substitutes a private cancellation note', () => {
  const cancelled = {
    status: 'cancelled',
    outcome: 'Внутренняя заметка',
    closeReason: 'duplicate',
  };
  expect(closureSummary(cancelled)).toBe('Дубль');
  expect(closureSummary({ ...cancelled, closeReason: null })).toBe(
    'Причина не указана'
  );
  expect(
    closureSummary({ ...cancelled, status: 'completed', outcome: 'Монтаж' })
  ).toBe('Монтаж');
});

test('revocation distinguishes unknown preview from actual zero and carries the result to the account', () => {
  expect(assignmentWarning(null)).toMatch(/недоступно/);
  expect(assignmentWarning(null)).not.toMatch(/0/);
  expect(assignmentWarning(2)).toMatch(/в общую очередь: 2/);
  expect(roleChangeResult('user', false, 0).message ?? '').toMatch(/заявок: 0/);
  expect(roleChangeResult('user', true, 1).href).toBe(
    '/account?roleChanged=1&affectedAssignments=1'
  );
  expect(roleChangeResult('manager', true).href).toBe('/admin?roleChanged=1');
  expect(roleChangeResult('manager', false).message ?? '').not.toMatch(
    /очередь/
  );
});
