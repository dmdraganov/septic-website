import { normalizePhone } from '@/shared/domain/phone';
import type { OfficeAccount } from '../clients/OfficeAccountChoice';

type Contact = { name: string; phone: string };
const normalizedName = (name: string | null) =>
  name?.trim().replace(/\s+/g, ' ').toLowerCase();

function contactMatch(contact: Contact, account: OfficeAccount) {
  const phone = normalizePhone(contact.phone);
  const name = normalizedName(account.name);
  const samePhone = phone && phone === normalizePhone(account.phone ?? '');
  return {
    name,
    samePhone,
    sameName: name && name === normalizedName(contact.name),
  };
}

export function needsVerification(contact: Contact, account: OfficeAccount) {
  const { samePhone, sameName } = contactMatch(contact, account);
  return !samePhone || !sameName;
}

export function compareContact(contact: Contact, account: OfficeAccount) {
  const { name, samePhone, sameName } = contactMatch(contact, account);
  const comparison = !account.phone?.trim()
    ? 'Телефон в кабинете не указан.'
    : samePhone
      ? 'Телефон совпадает.'
      : 'Телефон отличается от телефона заявки.';
  if (!name)
    return `${comparison} Имя в кабинете не указано. Сверьте данные с клиентом.`;
  if (!sameName)
    return samePhone
      ? 'Телефон совпадает, имена различаются. Сверьте данные с клиентом.'
      : `${comparison} Имена различаются. Сверьте данные с клиентом.`;
  return `${comparison} Сверьте данные с клиентом.`;
}

export function recipient(account: OfficeAccount) {
  return `кабинет №${account.id} — ${account.name?.trim() || 'имя не указано'}, ${account.email}`;
}

export const revokeInvites = 'Действующие приглашения на отзыв будут отозваны.';

export function accessConfirmation(
  requestId: number,
  contact: Contact,
  account: OfficeAccount,
  previous?: OfficeAccount
) {
  return [
    `Заявка №${requestId} — ${contact.name}, ${contact.phone}.`,
    previous &&
      `Прежний получатель: ${recipient(previous)}. Его доступ будет закрыт.`,
    `Получатель: ${recipient(account)}.`,
    compareContact(contact, account),
    previous && revokeInvites,
  ]
    .filter(Boolean)
    .join(' ');
}
