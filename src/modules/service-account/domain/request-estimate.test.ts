import { expect, test } from 'vitest';
import { officeCommandSchema } from './office-command';
import { calculateEstimate } from './request-estimate';

test('estimate sums agreed prices in kopecks, including database decimals', () => {
  for (const values of [
    { equipment: '89000', installation: '24000', extras: '5500' },
    { equipment: '89000.00', installation: '24000.00', extras: '5500.00' },
  ]) {
    expect(calculateEstimate(values).total).toBe(11850000);
  }
  expect(
    calculateEstimate({
      equipment: '0,1',
      installation: '0.20',
      extras: '0.01',
    }).total
  ).toBe(31);
  expect(
    calculateEstimate({
      equipment: '9999999999,99',
      installation: '9999999999.99',
      extras: '0',
    }).total
  ).toBe(1999999999998);
});

test('unknown amounts and explicit zero have different totals', () => {
  const empty = { equipment: '', installation: null, extras: '  ' };
  expect(calculateEstimate(empty).total).toBe(null);
  const partial = calculateEstimate({ ...empty, installation: '0' });
  expect(partial.total).toBe(0);
  expect(partial.missing).toStrictEqual(['Оборудование', 'Допработы']);
  expect(partial.rows[1].kopecks).toBe(0);
});

test('invalid input suppresses the running total and cannot be saved', () => {
  for (const extras of ['-2', '1e2', '1,234', '12.', 'ошибка', '10000000000']) {
    const values = { equipment: '12,30', installation: '0', extras };
    expect(calculateEstimate(values).total).toBe(null);
    expect(calculateEstimate(values).invalid).toStrictEqual(['Допработы']);
    expect(
      officeCommandSchema.safeParse({
        operation: 'estimate',
        requestId: 10,
        ...values,
      }).success
    ).toBe(false);
  }
});
