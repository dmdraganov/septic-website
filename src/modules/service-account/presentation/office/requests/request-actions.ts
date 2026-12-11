'use server';

import z from 'zod';
import { requireRole } from '@/modules/auth/application/require-role';
import { staffRoles } from '@/shared/domain/office-operation';
import { invalidatePublicReviews } from '@/modules/reviews/presentation/public-reviews-cache';
import { normalizePhone, russianPhoneSchema } from '@/shared/domain/phone';
import { db } from '@/shared/infra/db/db';
import { findOpenDuplicateRequests } from '../../../infra/office/requests.queries';
import { failure, positiveId, token } from '../office-action-support';
import { officeHref, when } from '../office-ui';
import { runOfficeForm } from '../run-office-form';

const matchInput = z.object({
  phone: russianPhoneSchema,
  topicId: positiveId,
  locality: z.string().trim().min(1).max(50),
  address: z.string().trim().max(255),
  equipmentId: positiveId.optional(),
});

export async function findManualRequestMatches(input: {
  phone: string;
  topicId: string;
  locality: string;
  address: string;
  equipmentId?: number;
}) {
  try {
    await requireRole(await token(), staffRoles);
    const parsed = matchInput.safeParse(input);
    if (!parsed.success) return { matches: [] };
    const phone = normalizePhone(parsed.data.phone);
    if (!phone) return { matches: [] };
    const matches = await findOpenDuplicateRequests(
      db,
      { ...parsed.data, phone },
      5
    );
    return { matches };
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
    (
      { id, nextContactAt, manualRetryAt },
      { nextContactAction, continueTo, manualAction, back }
    ) => {
      const message = [
        'Результат контакта записан.',
        manualAction === 'resolve'
          ? 'Задача связи закрыта.'
          : manualRetryAt
            ? `Повторный контакт по задаче назначен на ${when.format(new Date(manualRetryAt))}, МСК.`
            : manualAction === 'retry'
              ? 'Задача связи остаётся открытой для повторного контакта.'
              : '',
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
      const target = continueTo || nextContactAction;
      if (target !== 'schedule' && target !== 'outcome') return { message };
      const anchor =
        target === 'schedule' ? '#request-schedule' : '#request-outcome';
      return {
        message,
        href:
          officeHref('/admin/requests/' + id, {
            focus: target,
            back: typeof back === 'string' ? back : undefined,
          }) + anchor,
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

export async function linkDuplicateRequest(data: FormData) {
  return runOfficeForm(data, 'duplicate', () => ({
    message: 'Заявки связаны.',
  }));
}

export async function unlinkDuplicateRequest(data: FormData) {
  return runOfficeForm(data, 'unlinkDuplicate');
}

export async function linkRequestEquipment(data: FormData) {
  return runOfficeForm(data, 'linkEquipment');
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
