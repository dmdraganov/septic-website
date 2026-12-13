import assert from 'node:assert/strict';
import { test } from 'node:test';
import { officeFilterSchema, parseOfficeSearch } from '../search-params';
import {
  accessFilters,
  assignmentWarning,
  closureSummary,
  roleChangeResult,
} from './client-profile';

test('access defaults to staff and resets a role within its parent tab', () => {
  assert.equal(accessFilters({}).role, 'staff');
  assert.equal(
    accessFilters(parseOfficeSearch({ accessRole: 'bad' })).role,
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
    assert.equal(search.accessRole, accessRole);
    assert.ok(officeFilterSchema('/admin/access').safeParse(search).success);
    const filters = accessFilters(search);
    assert.equal(filters.reset, `/admin/access?accessRole=${scope}&q=a%2Bb`);
    assert.deepEqual(
      filters.tabs.filter((tab) => tab.current).map((tab) => tab.href),
      [filters.reset]
    );
  }
});

test('closed request summary never substitutes a private cancellation note', () => {
  const cancelled = {
    status: 'cancelled',
    outcome: 'Внутренняя заметка',
    closeReason: 'duplicate',
  };
  assert.equal(closureSummary(cancelled), 'Дубль');
  assert.equal(
    closureSummary({ ...cancelled, closeReason: null }),
    'Причина не указана'
  );
  assert.equal(
    closureSummary({ ...cancelled, status: 'completed', outcome: 'Монтаж' }),
    'Монтаж'
  );
});

test('revocation distinguishes unknown preview from actual zero and carries the result to the account', () => {
  assert.match(assignmentWarning(null), /недоступно/);
  assert.doesNotMatch(assignmentWarning(null), /0/);
  assert.match(assignmentWarning(2), /в общую очередь: 2/);
  assert.match(roleChangeResult('user', false, 0).message ?? '', /заявок: 0/);
  assert.equal(
    roleChangeResult('user', true, 1).href,
    '/account?roleChanged=1&affectedAssignments=1'
  );
  assert.equal(roleChangeResult('manager', true).href, '/admin?roleChanged=1');
  assert.doesNotMatch(
    roleChangeResult('manager', false).message ?? '',
    /очередь/
  );
});
