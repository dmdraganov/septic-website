import { sql } from 'drizzle-orm';
import {
  check,
  index,
  pgEnum,
  snakeCase,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { ids, timestamps } from '../../columns';
import { requestsTable } from '../requests/requests.table';
import { usersTable } from '../users/users.table';
import { equipmentTable } from './equipment.table';
import { productsTable } from '../products/products.table';
import type { CreateProductDto } from '@/modules/products/infra/models/product';

export const visitStatus = pgEnum('visit_status', [
  'scheduled',
  'confirmed',
  'completed',
  'cancelled',
  'missed',
]);

export const crewsTable = snakeCase.table('service_crews', (t) => ({
  id: ids.incremental,
  name: t.varchar({ length: 100 }).notNull().unique(),
  active: t.boolean().notNull().default(true),
}));

export const visitsTable = snakeCase.table(
  'service_visits',
  (t) => ({
    id: ids.incremental,
    requestId: t
      .integer()
      .notNull()
      .references(() => requestsTable.id),
    crewId: t.integer().references(() => crewsTable.id),
    startsAt: t.timestamp({ withTimezone: true }).notNull(),
    endsAt: t.timestamp({ withTimezone: true }),
    address: t.text(),
    contact: t.text(),
    status: visitStatus().notNull().default('scheduled'),
    version: t.integer().notNull().default(1),
    reason: t.text(),
    ...timestamps,
  }),
  (t) => [
    uniqueIndex('service_visits_open_request_idx')
      .on(t.requestId)
      .where(sql`${t.status} in ('scheduled', 'confirmed')`),
    index('service_visits_crew_start_idx').on(t.crewId, t.startsAt),
    index('service_visits_start_idx').on(t.startsAt),
    check(
      'service_visits_interval',
      sql`${t.endsAt} is null or ${t.endsAt} > ${t.startsAt}`
    ),
  ]
);

export const requestEventsTable = snakeCase.table(
  'request_office_events',
  (t) => ({
    id: ids.incremental,
    requestId: t
      .integer()
      .notNull()
      .references(() => requestsTable.id),
    actorId: t
      .integer()
      .references(() => usersTable.id, { onDelete: 'set null' }),
    kind: t.varchar({ length: 40 }).notNull(),
    text: t.text().notNull(),
    details: t.jsonb().$type<Record<string, unknown>>(),
    createdAt: timestamps.createdAt,
  }),
  (t) => [
    index('request_office_events_request_idx').on(t.requestId, t.createdAt),
  ]
);

export const requestLinksTable = snakeCase.table(
  'request_office_links',
  (t) => ({
    requestId: t
      .integer()
      .notNull()
      .references(() => requestsTable.id),
    relatedId: t
      .integer()
      .notNull()
      .references(() => requestsTable.id),
  }),
  (t) => [
    uniqueIndex('request_office_links_pair_idx').on(t.requestId, t.relatedId),
    index('request_office_links_related_idx').on(t.relatedId),
    check('request_office_links_order', sql`${t.requestId} < ${t.relatedId}`),
  ]
);

export const requestClaimsTable = snakeCase.table(
  'request_account_claims',
  (t) => ({
    requestId: t
      .integer()
      .primaryKey()
      .references(() => requestsTable.id),
    userId: t
      .integer()
      .notNull()
      .references(() => usersTable.id),
    actorId: t
      .integer()
      .notNull()
      .references(() => usersTable.id),
    hash: t.text().notNull(),
    expiresAt: t.timestamp({ withTimezone: true }).notNull(),
    attempts: t.integer().notNull().default(0),
  }),
  (t) => [index('request_account_claims_user_idx').on(t.userId)]
);

export const officeCommandsTable = snakeCase.table('office_commands', (t) => ({
  id: t.uuid().primaryKey(),
  actorId: t
    .integer()
    .notNull()
    .references(() => usersTable.id),
  fingerprint: t.text().notNull(),
  result: t.jsonb().$type<{ id: number; equipmentId?: number }>().notNull(),
  createdAt: timestamps.createdAt,
}));

export const manualContactsTable = snakeCase.table(
  'service_manual_contacts',
  (t) => ({
    id: ids.incremental,
    requestId: t.integer().references(() => requestsTable.id),
    visitId: t.integer().references(() => visitsTable.id),
    visitVersion: t.integer(),
    equipmentId: t.integer().references(() => equipmentTable.id),
    serviceOn: t.date(),
    reason: t.text().notNull(),
    resolvedAt: t.timestamp({ withTimezone: true }),
    resolution: t.text(),
    createdAt: timestamps.createdAt,
  }),
  (t) => [
    uniqueIndex('service_manual_contact_event_idx').on(
      t.visitId,
      t.visitVersion
    ),
    uniqueIndex('service_manual_contact_service_idx').on(
      t.equipmentId,
      t.serviceOn
    ),
    check(
      'service_manual_contact_source',
      sql`
      (${t.visitId} is not null and ${t.visitVersion} is not null and ${t.requestId} is not null and ${t.equipmentId} is null and ${t.serviceOn} is null)
      or (${t.visitId} is null and ${t.visitVersion} is null and ${t.equipmentId} is not null and ${t.serviceOn} is not null)
    `
    ),
    index('service_manual_contact_request_idx').on(t.requestId),
  ]
);

export const serviceWorkerTable = snakeCase.table('service_worker', (t) => ({
  name: t.text().primaryKey(),
  lastSuccessAt: t.timestamp({ withTimezone: true }).notNull(),
}));

export const productDraftsTable = snakeCase.table('product_drafts', (t) => ({
  productId: t
    .integer()
    .primaryKey()
    .references(() => productsTable.id),
  data: t.jsonb().$type<CreateProductDto>().notNull(),
  images: t
    .jsonb()
    .$type<Array<{ path: string; alt: string | null }>>()
    .notNull(),
  version: t.integer().notNull().default(1),
}));
