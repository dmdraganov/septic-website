import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  index,
  snakeCase,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { ids, nonNullableInt, timestamps } from '../../columns';
import { phoneDigits } from '../../phone';
import { consentDocumentsTable } from '../legal-documents/consent-documents';
import { rolesTable } from './roles.table';

export const usersEmailLowerIndexName = 'users_email_lower_idx';

export const usersTable = snakeCase.table(
  'users',
  (t) => ({
    id: ids.incremental,
    name: t.varchar({ length: 25 }).notNull(),
    surname: t.varchar({ length: 50 }),
    patronymic: t.varchar({ length: 50 }),
    email: t.varchar({ length: 100 }).notNull(),
    phone: t.varchar({ length: 30 }).notNull(),
    emailVerifiedAt: t.timestamp({ withTimezone: true }),
    authVersion: t.integer().notNull().default(0),
    passwordHash: t.varchar({ length: 100 }).notNull(),
    roleId: nonNullableInt().references(() => rolesTable.id),
    avatarPath: t.varchar({ length: 200 }).unique(),
    consentDocumentId: t
      .integer()
      .references((): AnyPgColumn => consentDocumentsTable.id),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
  }),
  (t) => [
    index('users_role_id_idx').on(t.roleId),
    index('users_phone_digits_idx').on(phoneDigits(t.phone)),
    index('users_consent_document_id_idx').on(t.consentDocumentId),
    uniqueIndex(usersEmailLowerIndexName).on(sql`lower(${t.email})`),
  ]
);
