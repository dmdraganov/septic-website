import { requestStatusSchema } from '@/modules/requests/domain/request-status';
import { officePageSizes, type Search } from '@/shared/domain/office-search';
import z from 'zod';
import { auditEntities } from '../../domain/office-audit';
import {
  officeDateRangeError,
  parseOfficeDate,
} from '../../domain/office-date';

export type SearchParams = Record<string, string | string[] | undefined>;

const id = z
  .string()
  .regex(/^\d{1,10}$/)
  .refine((value) => Number(value) > 0 && Number(value) <= 2147483647);
const optionalId = z.union([z.literal(''), id]);
const reviewId = z.uuid();
export const isOfficeReviewId = (value: string) =>
  reviewId.safeParse(value).success;
const dayText = z.string().max(32);
const searchFields = z
  .object({
    q: z.string().max(100),
    sort: z.enum([
      '',
      'newest',
      'oldest',
      'name',
      'name-desc',
      'price-asc',
      'price-desc',
      'service-desc',
      'contact-desc',
      'delivery-desc',
    ]),
    moderation: z.enum(['', 'new', 'accepted', 'rejected']),
    account: z.string().max(100),
    focus: z.enum(['contact', 'schedule', 'outcome']),
    visitDay: z.iso.date(),
    request: id,
    installation: id,
    assignee: optionalId,
    customer: optionalId,
    topic: optionalId,
    task: id,
    page: id,
    pageSize: z.enum(officePageSizes),
    contactPage: id,
    deliveryPage: id,
    from: dayText,
    to: dayText,
    closedFrom: dayText,
    closedTo: dayText,
    back: z.string().max(4096),
    operation: z.string().max(60),
    auditEntity: z.enum(['', ...Object.keys(auditEntities)]),
    objectId: z.union([z.literal(''), id, reviewId]),
    eventId: id,
    reason: z.enum(['', 'declined', 'duplicate', 'unreachable', 'other']),
    source: z.enum(['', 'site', 'phone', 'messenger']),
    status: z.enum(['', 'open', ...requestStatusSchema.options]),
    publication: z.enum([
      '',
      'published',
      'draft',
      'unpublished',
      'archived',
      'ready',
    ]),
    recommendation: z.enum(['', 'yes', 'no']),
    delivery: z.enum(['', 'all', 'failed', 'overdue']),
    period: z.enum(['', 'day']),
    scope: z.enum(['', 'all']),
    view: z.enum([
      '',
      'mine',
      'unassigned',
      'overdue',
      'uncontacted',
      'contacted',
      'confirmed-purchase',
      'pending',
      'active',
      'workload',
      'clarify',
      'confirmed',
      'completed',
      'cancelled',
      'missed',
      'new',
      'failed',
    ]),
    review: reviewId,
    draftDeleted: z.literal('1'),
    catalogPreview: z.literal('card'),
    catalogResult: z.enum(['published', 'archive-saved', 'draft-saved']),
    documentResult: z.enum(['saved', 'published', 'restored', 'deleted']),
    roleChanged: z.literal('1'),
    accessRole: z.enum(['', 'staff', 'admin', 'manager', 'user']),
  })
  .partial();
const documentComparisonFields = { from: id, to: id };

export function officeFilterSchema(action: string) {
  if (action.startsWith('/admin/documents/')) {
    return searchFields
      .extend(documentComparisonFields)
      .refine(({ from, to }) => from !== to, {
        path: ['to'],
        message: 'Выберите две разные редакции.',
      });
  }
  return searchFields.superRefine(
    ({ from, to, closedFrom, closedTo }, context) => {
      const error = officeDateRangeError(
        from,
        to,
        parseOfficeDate(from),
        parseOfficeDate(to),
        action === '/admin/visits' ? 31 : action === '/admin' ? 730 : undefined
      );
      if (error)
        context.addIssue({
          code: 'custom',
          path: [error.field],
          message: error.message,
        });
      if (action === '/admin/requests') {
        const closedError = officeDateRangeError(
          closedFrom,
          closedTo,
          parseOfficeDate(closedFrom),
          parseOfficeDate(closedTo)
        );
        if (closedError)
          context.addIssue({
            code: 'custom',
            path: [closedError.field === 'from' ? 'closedFrom' : 'closedTo'],
            message: closedError.message,
          });
      }
    }
  );
}

function parseSearchFields(
  params: SearchParams,
  fields: ReadonlyArray<readonly [string, z.ZodType]>
): Search {
  return Object.fromEntries(
    fields.flatMap(([key, schema]) => {
      const result = schema.safeParse(params[key]);
      return result.success && typeof result.data === 'string'
        ? [[key, result.data] as const]
        : [];
    })
  );
}

export function parseOfficeSearch(
  params: SearchParams,
  keys?: ReadonlyArray<keyof typeof searchFields.shape>
): Search {
  const fields = keys
    ? keys.map((key) => [key, searchFields.shape[key]] as const)
    : Object.entries(searchFields.shape);
  return parseSearchFields(params, fields);
}

export function parseOfficeDocumentComparisonSearch(params: SearchParams) {
  return parseSearchFields(params, [
    ...Object.entries(documentComparisonFields),
    ['documentResult', searchFields.shape.documentResult],
  ]);
}
