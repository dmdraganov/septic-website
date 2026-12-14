import { index, snakeCase } from 'drizzle-orm/pg-core';
import { ids, timestamps } from '../../columns';
import { usersTable } from '../users/users.table';

export const serviceAuditTable = snakeCase.table(
  'service_audit',
  (t) => ({
    id: ids.incremental,
    actorId: t
      .integer()
      .references(() => usersTable.id, { onDelete: 'set null' }),
    operation: t.varchar({ length: 40 }).notNull(),
    targetId: t.varchar({ length: 40 }).notNull(),
    change: t.jsonb().notNull(),
    createdAt: timestamps.createdAt,
  }),
  (t) => [index('service_audit_actor_id_idx').on(t.actorId)]
);
