import type { Draft } from '../model/enquiry';
import { topics } from '../data/topics';

export function validateDraft(
  draft: Draft
): Partial<Record<keyof Draft, string>> {
  const errors: Partial<Record<keyof Draft, string>> = {};
  if (!draft.name.trim()) errors.name = 'Введите имя';
  const digits = draft.phone.replace(/\D/g, '');
  if (!draft.phone.trim()) errors.phone = 'Укажите телефон для связи';
  else if (
    !/^[+\d\s().-]+$/.test(draft.phone) ||
    digits.length < 10 ||
    digits.length > 15
  )
    errors.phone = 'Проверьте номер: от 10 до 15 цифр';
  if (!draft.town.trim()) errors.town = 'Укажите населённый пункт';
  if (!topics.includes(draft.topic)) errors.topic = 'Выберите тему обращения';
  return errors;
}

export const hasDraftChanges = (draft: Draft) =>
  Boolean(draft.name || draft.phone || draft.town || draft.comment);
