import { integer, officeReturnHref } from '@/shared/domain/office-search';
import { moscowDate, moscowDateTime } from '../../../domain/service-account';
import type { SearchParams } from '../search-params';

export function manualRequestBack(value: unknown) {
  return (
    officeReturnHref(
      typeof value === 'string' && value.length <= 4096 ? value : undefined,
      ['/admin', '/admin/requests', /^\/admin\/clients\/[1-9]\d*$/u]
    ) ?? '/admin/requests'
  );
}

export function manualRequestContext({ back, clientId }: SearchParams) {
  return {
    back: manualRequestBack(back),
    clientId:
      typeof clientId === 'string' ? integer(clientId) || undefined : undefined,
  };
}

const plurals = new Intl.PluralRules('ru');
export function matchSummary(total: number, shown: number) {
  if (!total) return 'Открытых заявок по этому телефону нет.';
  const form = plurals.select(total);
  const phrase =
    form === 'one'
      ? `найдена ${total} открытая заявка`
      : `найдено ${total} открытых ${form === 'few' ? 'заявки' : 'заявок'}`;
  return `По номеру ${phrase}.` + (shown < total ? ` Показаны ${shown}.` : '');
}

const clock = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Moscow',
  timeStyle: 'short',
});

export function matchDeadline(date: Date | null, now: Date) {
  if (!date) return 'Срок не назначен';
  return moscowDate(date) === moscowDate(now)
    ? `Срок сегодня, ${clock.format(date)} МСК`
    : `Срок ${moscowDateTime.format(date)} МСК`;
}
