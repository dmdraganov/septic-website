'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import z from 'zod';
import { requireRole } from '@/modules/auth/application/require-role';
import { sessionCookieName } from '@/modules/auth/presentation/session';
import { ConsentRevisionChanged } from '@/modules/legal-documents/infra/repositories/consent-document.repo';
import { AuthError } from '@/modules/auth/domain/auth-error';
import {
  executeOfficeCommand,
  OfficeError,
} from '../../application/office-commands';
import { executeManagerServiceCommand } from '../../application/manager-operations';
import {
  manageReview,
  revokeReviewInvite,
} from '@/modules/reviews/application/review-publication';
import {
  archiveOfficeProduct,
  changeOfficeGallery,
  saveOfficeProduct,
} from '@/modules/products/application/management/office-catalog';
import { createProductSchema } from '@/modules/products/infra/models/product';
import { saveOfficeDocument } from '@/modules/legal-documents/application/office-documents';
import type { LegalDocumentKind } from '@/modules/legal-documents/domain/legal-document-kind';
import type { OfficeActionResult } from './action-state';
import { addDays, crewBusyIntervals } from '../../infra/office-queries';
import { isoDay } from '../../domain/office-date';

const token = async () => (await cookies()).get(sessionCookieName)?.value;
const positiveId = z.coerce.number().int().positive().max(2147483647);
const version = z.coerce.number().int().min(0).max(2147483647);
const integerFields = [
  'heightMm',
  'widthMm',
  'lengthMm',
  'usersMin',
  'usersMax',
  'weightKg',
  'peakFlowL',
  'depthInflowCm',
];
const decimalFields = ['performanceM3PerDay', 'energyConsumptionKwtPerDay'];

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

function failure(error: unknown): OfficeActionResult {
  if (error instanceof z.ZodError)
    return {
      error: 'Проверьте данные формы.',
      fields: Object.fromEntries(
        error.issues.map(({ path, message }) => [
          String(path[0]),
          message.startsWith('Invalid') || message.startsWith('Too ')
            ? 'Проверьте значение поля.'
            : message,
        ])
      ),
    };
  if (error instanceof ConsentRevisionChanged)
    return { error: error.message, reload: true };
  if (error instanceof OfficeError)
    return { error: error.message, reload: error.reload };
  if (error instanceof AuthError)
    return { error: 'Доступ изменился. Войдите в аккаунт с нужными правами.' };
  const cause = error instanceof Error ? error.cause : undefined;
  if (cause && typeof cause === 'object' && 'code' in cause) {
    if (cause.code === '23505')
      return {
        error: 'Такая запись уже существует. Проверьте название или адрес.',
      };
    if (cause.code === '23503')
      return {
        error:
          'Связанная запись недоступна. Обновите страницу и проверьте данные.',
      };
  }
  console.error(
    'Office action failed',
    error instanceof Error ? error.name : typeof error
  );
  return { error: 'Не удалось сохранить изменения. Повторите попытку.' };
}

export async function officeAction(
  data: FormData
): Promise<OfficeActionResult> {
  try {
    const input = Object.fromEntries(data);
    const session = await token();
    const operation = input.operation;
    if (operation === 'issueReviewInvite') {
      const result = await executeManagerServiceCommand(session, {
        operation,
        requestId: positiveId.parse(input.requestId),
        key: z.uuid().optional().parse(input.key),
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
    if (operation === 'revokeReviewInvite') {
      await revokeReviewInvite(session, positiveId.parse(input.inviteId));
      return { message: 'Приглашение отозвано.' };
    }
    if (operation === 'review') {
      const action = z
        .enum(['accept', 'reject', 'publish', 'unpublish', 'consentLink'])
        .parse(input.action);
      const link = await manageReview(
        session,
        z.uuid().parse(input.reviewId),
        action
      );
      revalidatePath('/', 'layout');
      return link
        ? {
            message: 'Передайте ссылку автору по исходному контакту.',
            copy: link,
          }
        : { message: 'Отзыв обновлён.' };
    }
    const result = await executeOfficeCommand(session, input);
    if (operation === 'manualRequest')
      return { href: '/admin/requests/' + result.id };
    if (operation === 'editEquipment' && !input.equipmentId)
      return { href: '/admin/equipment/' + result.id };
    if (operation === 'issueClaim' && result.replayed)
      return {
        error:
          'Код уже выдан. Если он потерян, загрузите форму и выпустите новый.',
        reload: true,
      };
    if (result.code)
      return {
        message: 'Передайте код по исходному контакту. Он действует 30 минут.',
        copy: result.code,
      };
    return { message: 'Изменения сохранены.' };
  } catch (error) {
    return failure(error);
  }
}

export async function productAction(
  data: FormData
): Promise<OfficeActionResult> {
  try {
    const actor = await requireRole(await token(), ['admin']);
    const input = Object.fromEntries(data);
    const id = input.id ? positiveId.parse(input.id) : undefined;
    if (input.operation === 'save') {
      const numeric = Object.fromEntries(
        [...integerFields, ...decimalFields].map((field) => [
          field,
          String(input[field] ?? '').trim()
            ? Number(String(input[field]).replace(',', '.'))
            : NaN,
        ])
      );
      const data = createProductSchema.parse({
        ...input,
        ...numeric,
        price: String(input.price).replace(',', '.'),
      });
      if (
        integerFields.some(
          (field) => !Number.isInteger(numeric[field]) || numeric[field] <= 0
        ) ||
        decimalFields.some(
          (field) => !Number.isFinite(numeric[field]) || numeric[field] < 0
        ) ||
        numeric.performanceM3PerDay <= 0 ||
        Number(data.price) <= 0 ||
        !/^\d{1,8}(\.\d{1,2})?$/.test(String(data.price)) ||
        data.usersMin > data.usersMax ||
        !data.name.trim()
      )
        throw new OfficeError(
          'Проверьте цену, размеры и диапазон числа пользователей.'
        );
      const saved = await saveOfficeProduct(
        actor.id,
        data,
        id,
        version.parse(input.version ?? 0),
        z.uuid().optional().parse(input.key)
      );
      return id
        ? { message: 'Черновик сохранён.' }
        : { href: '/admin/catalog/' + saved };
    }
    if (!id) throw new OfficeError('Модель не найдена.');
    if (input.operation === 'archive' || input.operation === 'restore') {
      await archiveOfficeProduct(actor.id, id, input.operation === 'archive');
      revalidatePath('/', 'layout');
    } else {
      const changed = await changeOfficeGallery(id, actor.id, {
        index: version.parse(input.index),
        version: version.parse(input.version),
        operation: z.enum(['up', 'down', 'remove']).parse(input.operation),
      });
      if (!changed) throw new OfficeError('Модель не найдена.');
    }
    return { message: 'Изменения сохранены.' };
  } catch (error) {
    return failure(error);
  }
}

export async function saveDocumentEdit(
  kind: LegalDocumentKind,
  id: number | undefined,
  previousText: string | undefined,
  form: FormData
): Promise<OfficeActionResult> {
  try {
    const actor = await requireRole(await token(), ['admin']);
    const text = z
      .string()
      .trim()
      .min(1, 'Введите текст документа.')
      .max(100000)
      .parse(form.get('markdown'));
    const saved = await saveOfficeDocument(
      kind,
      text,
      id,
      previousText,
      actor.id,
      z
        .uuid()
        .optional()
        .parse(form.get('key') ?? undefined)
    );
    return id
      ? { message: 'Черновик сохранён.' }
      : { href: '/admin/documents/' + kind + '/' + saved.id };
  } catch (error) {
    return failure(error);
  }
}
