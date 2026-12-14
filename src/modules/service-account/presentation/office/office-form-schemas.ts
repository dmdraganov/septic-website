import z from 'zod';
import { officeCommandSchema } from '../../domain/office-command';

const id = z.coerce.number().int().positive().max(2147483647);

const accountQuery = z
  .string()
  .trim()
  .max(100, 'Сократите запрос до 100 символов.');

export const requestAccountSearchSchema = z.object({
  query: accountQuery.min(1, 'Введите имя, телефон, почту или номер аккаунта.'),
});

export const issueReviewInviteFormSchema = z.object({
  requestId: id,
  expectedActiveInviteId: z.coerce.number().int().min(0).max(2147483647),
  key: z.uuid().optional(),
});

export const revokeReviewInviteFormSchema = z.object({ inviteId: id });

export const manageReviewFormSchema = z.object({
  reviewId: z.uuid(),
  expectedState: z.hash('sha256'),
  action: z.enum(['accept', 'reject', 'publish', 'unpublish', 'revokeConsent']),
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
    case 'review':
      return manageReviewFormSchema;
    default:
      return officeCommandSchema;
  }
}
