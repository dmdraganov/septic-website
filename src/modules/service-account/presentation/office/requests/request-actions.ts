'use server';

import { requireRole } from '@/modules/auth/application/require-role';
import { staffRoles } from '@/shared/domain/office-operation';
import { invalidatePublicReviews } from '@/modules/reviews/presentation/public-reviews-cache';
import { normalizePhone, russianPhoneSchema } from '@/shared/domain/phone';
import { findOpenRequestsByPhone } from '../../../infra/office/requests.queries';
import { failure, token } from '../office-action-support';
import { officeHref, when } from '../office-ui';
import { runOfficeForm } from '../run-office-form';

export async function findManualRequestMatches(input: string) {
  try {
    await requireRole(await token(), staffRoles);
    const parsed = russianPhoneSchema.safeParse(input);
    if (!parsed.success) return { matches: [] };
    const phone = normalizePhone(parsed.data);
    if (!phone) return { matches: [] };
    return { matches: await findOpenRequestsByPhone(phone) };
  } catch (error) {
    const result = failure(error);
    return { matches: [], error: result.error };
  }
}

export async function createManualRequest(data: FormData) {
  return runOfficeForm(data, 'manualRequest', ({ id }) => ({
    href: '/admin/requests/' + id,
  }));
}

export async function changeRequestObject(data: FormData) {
  return runOfficeForm(data, 'changeObject');
}

export async function assignRequest(data: FormData) {
  return runOfficeForm(data, 'assign');
}

export async function recordContact(data: FormData) {
  return runOfficeForm(
    data,
    'contact',
    ({ id, nextContactAt }, { nextContactAction, continueTo, back }) => {
      const message = [
        'Результат контакта записан.',
        nextContactAt
          ? `${nextContactAction === 'retry' ? 'Новый срок по заявке' : 'Срок по заявке сохранён'}: ${when.format(new Date(nextContactAt))}, МСК.`
          : nextContactAt === null
            ? nextContactAction === 'clear'
              ? 'Срок по заявке снят.'
              : 'Следующий контакт по заявке не назначен.'
            : '',
      ]
        .filter(Boolean)
        .join(' ');
      if (continueTo !== 'outcome') return { message };
      return {
        message,
        href:
          officeHref('/admin/requests/' + id, {
            focus: 'outcome',
            back: typeof back === 'string' ? back : undefined,
          }) + '#request-outcome',
      };
    }
  );
}

export async function addRequestNote(data: FormData) {
  return runOfficeForm(data, 'note');
}

export async function linkRequestAccount(data: FormData) {
  return runOfficeForm(data, 'linkAccount', () => ({
    message: 'Заявка доступна в кабинете клиента.',
  }));
}

export async function unlinkRequestAccount(data: FormData) {
  return runOfficeForm(data, 'unlink');
}

export async function relinkRequestAccount(data: FormData) {
  return runOfficeForm(data, 'relinkAccount', () => ({
    message: 'Доступ к заявке перенесён в выбранный кабинет.',
  }));
}

export async function finishRequest(data: FormData) {
  return runOfficeForm(data, 'finish');
}

export async function closeRequest(data: FormData) {
  return runOfficeForm(data, 'close');
}

export async function correctRequestOutcome(data: FormData) {
  return runOfficeForm(data, 'correct', () => {
    invalidatePublicReviews();
    return { message: 'Изменения сохранены.' };
  });
}

export async function reopenRequest(data: FormData) {
  return runOfficeForm(data, 'reopen');
}

export async function saveRequestEstimate(data: FormData) {
  return runOfficeForm(data, 'estimate');
}
