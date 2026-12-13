import assert from 'node:assert/strict';
import { test } from 'node:test';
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
  assert.deepEqual(
    manualRequestContext({
      back,
      clientId: '15',
      name: 'Подмена',
      phone: '123',
      consentVersionId: '9',
    }),
    { back, clientId: 15 }
  );
  for (const clientId of ['0', '-1', '2147483648', '1e2', ['1', '2']]) {
    assert.equal(manualRequestContext({ clientId }).clientId, undefined);
  }
  for (const path of [
    '/admin?from=2026-01-01',
    '/admin/requests?status=open&page=2',
    back,
  ]) {
    assert.equal(manualRequestBack(path), path);
  }
  for (const path of [
    '//example.com',
    '/admin/requests/new',
    '/admin/access/1',
    '/admin/clients/1/..',
    ['/admin'],
  ]) {
    assert.equal(manualRequestBack(path), '/admin/requests');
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
  assert.deepEqual(
    Object.fromEntries(
      (result.error?.issues ?? [])
        .slice()
        .reverse()
        .map((issue) => [issue.path[0], issue.message])
    ),
    {
      name: 'Укажите имя клиента.',
      phone: 'Укажите телефон для связи',
      topicId: 'Выберите тему заявки',
      locality: 'Укажите населённый пункт.',
      evidence: 'Укажите, как клиент подтвердил согласие.',
      consentAt: 'Укажите дату и время',
      sourceContact: 'Укажите имя или номер в мессенджере.',
    }
  );
});

test('duplicate preview distinguishes counts, Moscow deadlines and exact search', () => {
  assert.equal(matchSummary(0, 0), 'Открытых заявок по этому телефону нет.');
  assert.equal(matchSummary(1, 1), 'По номеру найдена 1 открытая заявка.');
  assert.equal(matchSummary(5, 5), 'По номеру найдено 5 открытых заявок.');
  assert.equal(
    matchSummary(8, 5),
    'По номеру найдено 8 открытых заявок. Показаны 5.'
  );
  const now = new Date('2026-10-25T21:15:00Z');
  assert.equal(
    matchDeadline(new Date('2026-10-26T12:00:00Z'), now),
    'Срок сегодня, 15:00 МСК'
  );
  assert.equal(matchDeadline(null, now), 'Срок не назначен');
  const filters = { exactPhone: '+76581234567', status: 'open' };
  assert.deepEqual(parseOfficeSearch(filters), filters);
  assert.deepEqual(parseOfficeSearch({ exactPhone: '+7658' }), {});
});
