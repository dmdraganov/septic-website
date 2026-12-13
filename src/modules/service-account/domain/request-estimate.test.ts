import assert from 'node:assert/strict';
import { test } from 'node:test';
import { officeCommandSchema } from './office-command';
import { calculateEstimate } from './request-estimate';

test('estimate sums agreed prices in kopecks, including database decimals', () => {
  for (const values of [
    { equipment: '89000', installation: '24000', extras: '5500' },
    { equipment: '89000.00', installation: '24000.00', extras: '5500.00' },
  ]) {
    assert.equal(calculateEstimate(values).total, 11850000);
  }
  assert.equal(
    calculateEstimate({
      equipment: '0,1',
      installation: '0.20',
      extras: '0.01',
    }).total,
    31
  );
  assert.equal(
    calculateEstimate({
      equipment: '9999999999,99',
      installation: '9999999999.99',
      extras: '0',
    }).total,
    1999999999998
  );
});

test('unknown amounts and explicit zero have different totals', () => {
  const empty = { equipment: '', installation: null, extras: '  ' };
  assert.equal(calculateEstimate(empty).total, null);
  const partial = calculateEstimate({ ...empty, installation: '0' });
  assert.equal(partial.total, 0);
  assert.deepEqual(partial.missing, ['Оборудование', 'Допработы']);
  assert.equal(partial.rows[1].kopecks, 0);
});

test('invalid input suppresses the running total and cannot be saved', () => {
  for (const extras of ['-2', '1e2', '1,234', '12.', 'ошибка', '10000000000']) {
    const values = { equipment: '12,30', installation: '0', extras };
    assert.equal(calculateEstimate(values).total, null);
    assert.deepEqual(calculateEstimate(values).invalid, ['Допработы']);
    assert.equal(
      officeCommandSchema.safeParse({
        operation: 'estimate',
        requestId: 10,
        ...values,
      }).success,
      false
    );
  }
});
