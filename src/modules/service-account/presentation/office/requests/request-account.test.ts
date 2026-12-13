import assert from 'node:assert/strict';
import { test } from 'node:test';
import { accessConfirmation, compareContact } from './request-account';

const request = { name: 'Вера', phone: '8 (999) 123-45-67' };
const anna = {
  id: 42,
  name: 'Анна',
  phone: '+79991234567',
  email: 'anna@example.test',
};

test('phone suggestions compare names independently and do not verify identity', () => {
  assert.equal(
    compareContact(request, anna),
    'Телефон совпадает, имена различаются. Сверьте данные с клиентом.'
  );
  assert.equal(
    compareContact(
      { ...request, name: ' Вера   Петрова ' },
      { ...anna, name: 'вера ПЕТРОВА' }
    ),
    'Телефон совпадает. Сверьте данные с клиентом.'
  );
  assert.match(
    compareContact(request, { ...anna, name: null }),
    /Имя в кабинете не указано/
  );
  assert.match(
    compareContact(request, { ...anna, phone: null }),
    /Телефон в кабинете не указан/
  );
  assert.match(
    compareContact(request, { ...anna, phone: '+79991234568' }),
    /Телефон отличается/
  );
});

test('confirmation reflects a new choice and identifies both sides of a transfer', () => {
  const vera = { ...anna, id: 43, name: 'Вера', email: 'vera@example.test' };
  const initial = accessConfirmation(9, request, anna);
  for (const value of [
    'Заявка №9',
    'Вера',
    'Анна',
    '№42',
    anna.email,
    'имена различаются',
  ])
    assert.ok(initial.includes(value));
  const changed = accessConfirmation(9, request, vera);
  assert.match(changed, /№43.*vera@example.test/);
  assert.doesNotMatch(changed, /Анна|№42|имена различаются|anna@example.test/);
  const transfer = accessConfirmation(9, request, vera, anna);
  assert.match(transfer, /№42.*anna@example.test.*№43.*vera@example.test/);
  assert.match(transfer, /приглашения на отзыв будут отозваны/);
});
