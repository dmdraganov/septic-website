import { expect, test } from 'vitest';
import { officeDateRangeError, parseOfficeDate } from './office-date';

test('identifies invalid dates and the end of a reversed range', () => {
  expect(officeDateRangeError('31.02.2026', undefined)).toStrictEqual({
    field: 'from',
    message: 'Такой даты нет. Проверьте число и месяц.',
  });
  expect(officeDateRangeError('31/02/2026', undefined)).toStrictEqual({
    field: 'from',
    message: 'Введите дату в формате ДД.ММ.ГГГГ.',
  });
  expect(officeDateRangeError(undefined, '29.02.2026')?.field).toBe('to');
  expect(
    officeDateRangeError(
      '13.11.2026',
      '12.11.2026',
      '2026-11-13',
      '2026-11-12',
      31
    )?.field
  ).toBe('to');
  expect(parseOfficeDate('29.02.2028')).toBe('2028-02-29');
});

test('validates calendar limits inclusively', () => {
  expect(
    officeDateRangeError(undefined, undefined, '2026-11-01', '2026-12-01', 31)
  ).toBe(undefined);
  expect(
    officeDateRangeError(undefined, undefined, '2026-11-01', '2026-12-02', 31)
      ?.field
  ).toBe('to');
});
