import { expect, test } from 'vitest';
import { officeCommandSchema } from '../../../domain/office-command';
import { parseOfficeSearch } from '../search-params';
import {
  manualRequestBack,
  manualRequestContext,
  matchDeadline,
  matchSummary,
} from './manual-request';

test('manual intake only accepts a single client ID and known return paths', () => {
  const back =
    '/admin/clients/15?status=closed&back=%2Fadmin%2Fclients%3Fpage%3D2';
  expect(
    manualRequestContext({
      back,
      clientId: '15',
      name: 'Подмена',
      phone: '123',
      consentVersionId: '9',
    })
  ).toStrictEqual({ back, clientId: 15 });
  for (const clientId of ['0', '-1', '2147483648', '1e2', ['1', '2']]) {
    expect(manualRequestContext({ clientId }).clientId).toBe(undefined);
  }
  for (const path of [
    '/admin?from=2026-01-01',
    '/admin/requests?status=open&page=2',
    back,
  ]) {
    expect(manualRequestBack(path)).toBe(path);
  }
  for (const path of [
    '//example.com',
    '/admin/requests/new',
    '/admin/access/1',
    '/admin/clients/1/..',
    ['/admin'],
  ]) {
    expect(manualRequestBack(path)).toBe('/admin/requests');
  }
});

test('manual intake describes each missing field, including topic', () => {
  const result = officeCommandSchema.safeParse({
    operation: 'manualRequest',
    key: '7936c994-8300-49c3-85cc-f3bd8cff77a5',
    name: '',
    phone: '',
    source: 'messenger',
    sourceContact: '',
    topicId: '',
    locality: '',
    address: '',
    text: '',
    consentVersionId: '1',
    consentAt: '',
    evidence: '',
  });
  expect(
    Object.fromEntries(
      (result.error?.issues ?? [])
        .slice()
        .reverse()
        .map((issue) => [issue.path[0], issue.message])
    )
  ).toStrictEqual({
    name: 'Укажите имя клиента.',
    phone: 'Укажите телефон для связи',
    topicId: 'Выберите тему заявки',
    locality: 'Укажите населённый пункт.',
    evidence: 'Укажите, как клиент подтвердил согласие.',
    consentAt: 'Укажите дату и время',
    sourceContact: 'Укажите имя или номер в мессенджере.',
  });
});

test('duplicate preview distinguishes counts, Moscow deadlines and exact search', () => {
  expect(matchSummary(0, 0)).toBe('Открытых заявок по этому телефону нет.');
  expect(matchSummary(1, 1)).toBe('По номеру найдена 1 открытая заявка.');
  expect(matchSummary(5, 5)).toBe('По номеру найдено 5 открытых заявок.');
  expect(matchSummary(8, 5)).toBe(
    'По номеру найдено 8 открытых заявок. Показаны 5.'
  );
  const now = new Date('2026-10-25T21:15:00Z');
  expect(matchDeadline(new Date('2026-10-26T12:00:00Z'), now)).toBe(
    'Срок сегодня, 15:00 МСК'
  );
  expect(matchDeadline(null, now)).toBe('Срок не назначен');
  const filters = { exactPhone: '+76581234567', status: 'open' };
  expect(parseOfficeSearch(filters)).toStrictEqual(filters);
  expect(parseOfficeSearch({ exactPhone: '+7658' })).toStrictEqual({});
});
