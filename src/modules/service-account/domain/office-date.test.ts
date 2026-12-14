import assert from 'node:assert/strict';
import { test } from 'node:test';
import { officeDateRangeError, parseOfficeDate } from './office-date';

test('identifies invalid dates and the end of a reversed range', () => {
  assert.deepEqual(officeDateRangeError('31.02.2026', undefined), {
    field: 'from',
    message: 'Такой даты нет. Проверьте число и месяц.',
  });
  assert.deepEqual(officeDateRangeError('31/02/2026', undefined), {
    field: 'from',
    message: 'Введите дату в формате ДД.ММ.ГГГГ.',
  });
  assert.equal(officeDateRangeError(undefined, '29.02.2026')?.field, 'to');
  assert.equal(
    officeDateRangeError(
      '13.11.2026',
      '12.11.2026',
      '2026-11-13',
      '2026-11-12',
      31
    )?.field,
    'to'
  );
  assert.equal(parseOfficeDate('29.02.2028'), '2028-02-29');
});

test('validates calendar limits inclusively', () => {
  assert.equal(
    officeDateRangeError(undefined, undefined, '2026-11-01', '2026-12-01', 31),
    undefined
  );
  assert.equal(
    officeDateRangeError(undefined, undefined, '2026-11-01', '2026-12-02', 31)
      ?.field,
    'to'
  );
});
