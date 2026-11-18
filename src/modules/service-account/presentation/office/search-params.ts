import type { Search } from '../../domain/office-search';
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
const dayText = z.string().max(32);
const searchFields = z
  .object({
    q: z.string().max(100),
    account: z.string().max(100),
    assignee: optionalId,
    crew: optionalId,
    customer: optionalId,
    topic: optionalId,
    task: id,
    page: id,
    contactPage: id,
    deliveryPage: id,
    from: dayText,
    to: dayText,
    closedFrom: dayText,
    closedTo: dayText,
    back: z.string().max(4096),
    operation: z.string().max(60),
    auditEntity: z.enum(['', ...Object.keys(auditEntities)]),
    reason: z.enum(['', 'declined', 'duplicate', 'unreachable', 'other']),
    source: z.enum(['', 'site', 'phone', 'messenger']),
    status: z.enum([
      '',
      'open',
      'new',
      'in_progress',
      'scheduled',
      'completed',
      'cancelled',
    ]),
    publication: z.enum(['', 'published', 'draft', 'unpublished', 'archived']),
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
    review: z.uuid(),
    draftDeleted: z.literal('1'),
    catalogPreview: z.literal('card'),
    catalogResult: z.enum(['published', 'archive-saved', 'draft-saved']),
    documentResult: z.enum(['saved', 'published', 'restored']),
    roleChanged: z.literal('1'),
    accessRole: z.enum(['', 'staff', 'admin', 'manager', 'user']),
  })
  .partial();

export function officeFilterSchema(action: string) {
  if (action.startsWith('/admin/documents/')) {
    return searchFields
      .extend({ from: id, to: id })
      .refine(({ from, to }) => from !== to, {
        path: ['to'],
        message: 'Выберите две разные редакции.',
      });
  }
  return searchFields.superRefine(({ from, to }, context) => {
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
  });
}

export function parseOfficeSearch(params: SearchParams): Search {
  return Object.fromEntries(
    Object.entries(searchFields.shape).flatMap(([key, schema]) => {
      const result = schema.safeParse(params[key]);
      return result.success && typeof result.data === 'string'
        ? [[key, result.data] as const]
        : [];
    })
  );
}
