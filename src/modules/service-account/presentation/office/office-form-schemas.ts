import z from 'zod';
import { officeCommandSchema } from '../../domain/office-command';
import { officeProductFormSchema } from '@/modules/products/domain/office-product-form';
import { visitScheduleFormSchema } from './visits/visit-schedule-form';

const id = z.coerce.number().int().positive().max(2147483647);

const accountQuery = z
  .string()
  .trim()
  .max(100, 'Сократите запрос до 100 символов.');

export const requestAccountSearchSchema = z.object({
  query: accountQuery.min(1, 'Введите имя, телефон, почту или номер аккаунта.'),
});

export const officeAccountSearchSchema = z.object({
  query: accountQuery.min(
    3,
    'Введите хотя бы 3 символа имени, телефона или почты.'
  ),
});

export const issueReviewInviteFormSchema = z.object({
  requestId: id,
  expectedActiveInviteId: z.coerce.number().int().min(0).max(2147483647),
  key: z.uuid().optional(),
});

export const revokeReviewInviteFormSchema = z.object({ inviteId: id });

export const reviewConditionsFormSchema = z.object({
  reviewId: z.uuid(),
  expectedState: z.hash('sha256'),
  conditions: z
    .string()
    .trim()
    .min(1, 'Укажите согласованные условия.')
    .max(400, 'Сократите условия до 400 символов.'),
  confirmationReference: z
    .string()
    .trim()
    .min(1, 'Укажите, где найти подтверждение автора.')
    .max(200, 'Сократите ссылку или описание до 200 символов.'),
});

export const manageReviewFormSchema = z.object({
  reviewId: z.uuid(),
  expectedState: z.hash('sha256'),
  action: z.enum(['accept', 'reject', 'publish', 'unpublish', 'revokeConsent']),
});

export const officeDocumentFormSchema = z.object({
  markdown: z
    .string()
    .trim()
    .min(1, 'Введите текст документа.')
    .max(100000, 'Сократите текст до 100 000 символов.'),
  key: z.uuid().optional(),
});

export function officeFormSchema(data: FormData) {
  const operation = data.get('operation');
  switch (operation) {
    case null:
      return undefined;
    case 'issueReviewInvite':
      return issueReviewInviteFormSchema;
    case 'revokeReviewInvite':
      return revokeReviewInviteFormSchema;
    case 'recordReviewPublicationConditions':
      return reviewConditionsFormSchema;
    case 'review':
      return manageReviewFormSchema;
    case 'scheduleVisit':
      return visitScheduleFormSchema;
    case 'save':
    case 'archive':
    case 'restore':
    case 'deleteDraft':
    case 'editPhotoAlt':
      return officeProductFormSchema;
    default:
      return officeCommandSchema;
  }
}
