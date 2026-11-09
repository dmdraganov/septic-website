import type { privacyDocumentsTable } from '@/shared/infra/db/schema';
import type { DbQueryOptions } from '@/shared/infra/db/model/query-options';

export type CreatePrivacyDocumentDto = Pick<
  typeof privacyDocumentsTable.$inferInsert,
  'text'
>;

export type FindPrivacyDocumentOptions = DbQueryOptions<
  { id?: number; text?: string; status?: 'draft' | 'published' },
  'createdAt' | 'publishedAt' | 'id'
>;
