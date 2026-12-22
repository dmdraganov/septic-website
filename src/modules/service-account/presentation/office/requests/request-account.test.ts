import { expect, test } from 'vitest';
import {
  accessConfirmation,
  compareContact,
  needsVerification,
} from './request-account';

const request = { name: 'Вера', phone: '8 (999) 123-45-67' };
const anna = {
  id: 42,
  name: 'Анна',
  phone: '+79991234567',
  email: 'anna@example.test',
};

test('only matching normalized names and phones skip the extra check', () => {
  const vera = { ...anna, name: ' вера ' };
  expect(needsVerification(request, vera)).toBe(false);
  expect(needsVerification(request, anna)).toBe(true);
  expect(needsVerification(request, { ...vera, name: null })).toBe(true);
  expect(needsVerification(request, { ...vera, phone: null })).toBe(true);
  expect(needsVerification(request, { ...vera, phone: '+79991234568' })).toBe(
    true
  );
});

test('phone suggestions compare names independently and do not verify identity', () => {
  expect(compareContact(request, anna)).toBe(
    'Телефон совпадает, имена различаются. Сверьте данные с клиентом.'
  );
  expect(
    compareContact(
      { ...request, name: ' Вера   Петрова ' },
      { ...anna, name: 'вера ПЕТРОВА' }
    )
  ).toBe('Телефон совпадает. Сверьте данные с клиентом.');
  expect(compareContact(request, { ...anna, name: null })).toMatch(
    /Имя в кабинете не указано/
  );
  expect(compareContact(request, { ...anna, phone: null })).toMatch(
    /Телефон в кабинете не указан/
  );
  expect(compareContact(request, { ...anna, phone: '+79991234568' })).toMatch(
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
    expect(initial).toContain(value);
  const changed = accessConfirmation(9, request, vera);
  expect(changed).toMatch(/№43.*vera@example.test/);
  expect(changed).not.toMatch(/Анна|№42|имена различаются|anna@example.test/);
  const transfer = accessConfirmation(9, request, vera, anna);
  expect(transfer).toMatch(/№42.*anna@example.test.*№43.*vera@example.test/);
  expect(transfer).toMatch(/приглашения на отзыв будут отозваны/);
});
