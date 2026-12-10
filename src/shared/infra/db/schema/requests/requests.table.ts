import {
  index,
  uniqueIndex,
  pgEnum,
  snakeCase,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { ids, nonNullableInt, timestamps } from '../../columns';
import { requestTopicsTable } from './request-topics.table';
import { productsTable } from '@/shared/infra/db/schema/products/products.table';
import { consentDocumentsTable } from '../legal-documents/consent-documents';
import { usersTable } from '../users/users.table';
import { REQUEST_STATUSES } from '@/modules/requests/domain/request-status';

import { equipmentTable } from '../service/equipment.table';

export const requestStatusEnum = pgEnum('request_status', REQUEST_STATUSES);

export const requestsTable = snakeCase.table(
  'requests',
  (t) => ({
    id: ids.incremental,
    userId: t
      .integer()
      .references(() => usersTable.id, { onDelete: 'set null' }),
    name: t.varchar({ length: 100 }).notNull(),
    phone: t.varchar({ length: 30 }).notNull(),
    status: requestStatusEnum().default(REQUEST_STATUSES.new).notNull(),
    topicId: nonNullableInt().references(() => requestTopicsTable.id),
    locality: t.varchar({ length: 50 }).notNull(),
    submissionId: t.uuid(),
    submissionHash: t.varchar({ length: 64 }),
    publicSubmissionId: t.uuid(),
    publicSubmissionHash: t.varchar({ length: 64 }),
    address: t.varchar({ length: 255 }),
    equipmentId: t.integer().references((): AnyPgColumn => equipmentTable.id),
    scheduledAt: t.timestamp({ withTimezone: true }),
    assigneeId: t
      .integer()
      .references(() => usersTable.id, { onDelete: 'set null' }),
    source: t.varchar({ length: 20 }).notNull().default('site'),
    nextContactAt: t.timestamp({ withTimezone: true }),
    closedAt: t.timestamp({ withTimezone: true }),
    closeReason: t.varchar({ length: 30 }),
    outcome: t.text(),
    estimateEquipment: t.numeric({ precision: 12, scale: 2 }),
    estimateInstallation: t.numeric({ precision: 12, scale: 2 }),
    estimateExtras: t.numeric({ precision: 12, scale: 2 }),
    performedOn: t.date(),
    text: t.varchar({ length: 255 }),
    productId: t.integer().references(() => productsTable.id),
    consentDocumentId: nonNullableInt().references(
      () => consentDocumentsTable.id
    ),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
    revision: t.integer().notNull().default(0),
  }),
  (t) => [
    index('requests_user_id_idx').on(t.userId),
    index('requests_assignee_idx').on(t.assigneeId),
    index('requests_next_contact_idx').on(t.nextContactAt),
    index('requests_created_idx').on(t.createdAt),
    index('requests_equipment_id_idx').on(t.equipmentId),
    uniqueIndex('requests_user_submission_idx').on(t.userId, t.submissionId),
    uniqueIndex('requests_public_submission_idx').on(t.publicSubmissionId),
  ]
);
