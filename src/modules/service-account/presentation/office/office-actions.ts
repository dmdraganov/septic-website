'use server';

import { revalidatePath } from 'next/cache';
import z from 'zod';
import { requireRole } from '@/modules/auth/application/require-role';
import { executeOfficeCommand } from '../../application/office-commands';
import { OfficeError } from '@/shared/domain/office-operation';
import { executeManagerServiceCommand } from '../../application/manager-operations';
import {
  manageReview,
  revokeReviewInvite,
} from '@/modules/reviews/application/review-publication';
import type { FormActionResult } from '@/shared/presentation/components/forms/form-action';
import { addDays, isoDay } from '../../domain/office-date';
import { crewBusyIntervals } from '../../infra/office/visits.queries';
import { clientList } from '../../infra/office/clients.queries';
import { token, positiveId, failure } from './office-action-support';
import { officeRoleLabels } from './labels';
import {
  officeAccountSearchSchema,
  requestAccountSearchSchema,
  reviewOfficeFormSchema,
} from './office-form-schemas';

export async function findOfficeAccounts(query: string, requestSearch = false) {
  await requireRole(await token(), ['manager', 'admin']);
  const schema = requestSearch
    ? requestAccountSearchSchema
    : officeAccountSearchSchema;
  const { query: q } = schema.parse({ query });
  const rows = await clientList({ q }, 12);
  return {
    accounts: rows.map(({ id, name, email, phone }) => ({
      id,
      name,
      email,
      phone,
    })),
    total: rows[0]?.total ?? 0,
  };
}

export async function officeCrewAvailability(
  date: string,
  crew: string,
  currentVisit?: number,
  through?: string
) {
  await requireRole(await token(), ['manager', 'admin']);
  const day = isoDay(z.string().parse(date));
  const end = through ? isoDay(z.string().parse(through)) : day;
  if (!day || !end || end < day || end > addDays(day, 30)) {
    throw new OfficeError('Укажите период выезда до 31 дня.');
  }
  const rows = await crewBusyIntervals(
    day,
    positiveId.parse(crew),
    positiveId.optional().parse(currentVisit),
    end
  );
  return rows.flatMap(({ id, startsAt, endsAt }) =>
    endsAt
      ? [{ id, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString() }]
      : []
  );
}

export async function officeAction(data: FormData): Promise<FormActionResult> {
  try {
    const input = Object.fromEntries(data);
    const session = await token();
    const operation = input.operation;
    if (
      operation === 'issueReviewInvite' ||
      operation === 'revokeReviewInvite' ||
      operation === 'review'
    ) {
      const review = reviewOfficeFormSchema.parse(input);
      if (review.operation === 'issueReviewInvite') {
        const result = await executeManagerServiceCommand(session, {
          operation,
          requestId: review.requestId,
          expectedActiveInviteId: review.expectedActiveInviteId,
          key: review.key,
        });
        if (result.replayed)
          return {
            error:
              'Приглашение уже выдано. Если ссылка потеряна, загрузите форму и перевыпустите её.',
            reload: true,
          };
        if (!('path' in result) || !result.path)
          throw new OfficeError(
            'Приглашение доступно для завершённой заявки без отзыва.'
          );
        return {
          message: 'Приглашение готово. Передайте ссылку клиенту.',
          copy: result.path,
        };
      }
      if (review.operation === 'revokeReviewInvite') {
        await revokeReviewInvite(session, review.inviteId);
        return { message: 'Приглашение отозвано.' };
      }
      const link = await manageReview(
        session,
        review.reviewId,
        review.action,
        review.expectedState
      );
      revalidatePath('/', 'layout');
      return link
        ? {
            message: 'Передайте ссылку автору по исходному контакту.',
            copy: link,
          }
        : {
            message: {
              accept: 'Отзыв одобрен.',
              reject: 'Отзыв отклонён и скрыт с сайта.',
              publish: 'Отзыв опубликован на сайте.',
              unpublish: 'Отзыв снят с публикации.',
              consentLink: 'Ссылка подготовлена.',
            }[review.action],
          };
    }
    const result = await executeOfficeCommand(session, input);
    if (operation === 'role') {
      const role = String(input.role);
      return result.ownRoleChanged
        ? {
            href:
              role === 'manager'
                ? '/admin?roleChanged=1'
                : '/account?roleChanged=1',
          }
        : { message: `Назначена роль «${officeRoleLabels[role]}».` };
    }
    if (operation === 'manualRequest')
      return { href: '/admin/requests/' + result.id };
    if (operation === 'editEquipment' && !input.equipmentId)
      return { href: '/admin/equipment/' + result.id };
    if (operation === 'linkAccount')
      return { message: 'Заявка доступна в кабинете клиента.' };
    if (operation === 'linkEquipmentAccount')
      return { message: 'Установка доступна в выбранном кабинете.' };
    if (operation === 'setService')
      return { message: 'Дата обслуживания сохранена.' };
    if (operation === 'clearService')
      return { message: 'Дата обслуживания снята.' };
    if (operation === 'resolveServiceContact')
      return {
        message:
          input.manualAction === 'retry'
            ? 'Попытка записана. Задача связи остаётся открытой.'
            : 'Задача связи закрыта.',
      };
    return { message: 'Изменения сохранены.' };
  } catch (error) {
    return failure(error);
  }
}
