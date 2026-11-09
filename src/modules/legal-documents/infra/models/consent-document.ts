import type { consentDocumentsTable } from '@/shared/infra/db/schema';
import type { DbQueryOptions } from '@/shared/infra/db/model/query-options';

export type CreateConsentDocumentDto = Pick<
  typeof consentDocumentsTable.$inferInsert,
  'text'
>;

export type FindConsentDocumentOptions = DbQueryOptions<
  { id?: number; text?: string; status?: 'draft' | 'published' },
  'createdAt' | 'publishedAt' | 'id'
>;
