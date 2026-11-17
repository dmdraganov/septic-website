import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  pgEnum,
  snakeCase,
} from 'drizzle-orm/pg-core';
import { ids } from '../../columns';
import { usersTable } from '../users/users.table';
import { requestsTable } from '../requests/requests.table';
import { equipmentTable } from './equipment.table';
import { visitsTable } from './office.table';

export const reminderChannel = pgEnum('reminder_channel', ['account', 'email']);
export const reminderKind = pgEnum('reminder_kind', [
  'visit_scheduled',
  'visit_due',
  'visit_changed',
  'visit_cancelled',
  'service_due',
]);

export const reminderPreferencesTable = snakeCase.table(
  'reminder_preferences',
  (t) => ({
    userId: t
      .integer()
      .primaryKey()
      .references(() => usersTable.id, { onDelete: 'cascade' }),
    account: t.boolean().notNull().default(true),
    email: t.boolean().notNull().default(false),
  })
);

export const remindersTable = snakeCase.table(
  'reminders',
  (t) => ({
    id: ids.incremental,
    userId: t
      .integer()
      .notNull()
      .references(() => usersTable.id, { onDelete: 'cascade' }),
    requestId: t
      .integer()
      .references(() => requestsTable.id, { onDelete: 'cascade' }),
    equipmentId: t
      .integer()
      .references(() => equipmentTable.id, { onDelete: 'cascade' }),
    kind: reminderKind().notNull(),
    channel: reminderChannel().notNull(),
    eventAt: t.timestamp({ withTimezone: true }).notNull(),
    availableAt: t.timestamp({ withTimezone: true }).notNull(),
    sentAt: t.timestamp({ withTimezone: true }),
    cancelledAt: t.timestamp({ withTimezone: true }),
    cancelReason: t.text(),
    failedAt: t.timestamp({ withTimezone: true }),
    failureReason: t.text(),
    deliveredAt: t.timestamp({ withTimezone: true }),
    visitId: t.integer(),
    visitVersion: t.integer(),
    leaseUntil: t.timestamp({ withTimezone: true }),
    attempts: t.integer().notNull().default(0),
  }),
  (t) => [
    foreignKey({
      name: 'reminders_visit_request_fk',
      columns: [t.visitId, t.requestId],
      foreignColumns: [visitsTable.id, visitsTable.requestId],
    }),
    check(
      'reminders_one_source',
      sql`num_nonnulls(${t.requestId}, ${t.equipmentId}) = 1`
    ),
    check(
      'reminders_visit_source',
      sql`(${t.visitId} is null and ${t.visitVersion} is null)
        or (${t.visitId} is not null and ${t.visitVersion} is not null and ${t.requestId} is not null)`
    ),
    index('reminders_pending_idx')
      .on(t.availableAt, t.id)
      .where(
        sql`${t.sentAt} is null and ${t.cancelledAt} is null and ${t.failedAt} is null`
      ),
    index('reminders_user_id_idx').on(t.userId),
    index('reminders_request_id_idx').on(t.requestId),
    index('reminders_equipment_id_idx').on(t.equipmentId),
    index('reminders_visit_request_idx').on(t.visitId, t.requestId),
  ]
);
