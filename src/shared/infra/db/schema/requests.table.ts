import { snakeCase } from 'drizzle-orm/pg-core';
import { ids, nonNullableInt } from './columns';
import { requestTopicsTable } from './request-topic.table';

export const requestsTable = snakeCase.table('requests', (t) => ({
  id: ids.incremental,
  name: t.varchar({ length: 100 }).notNull(),
  phone: t.varchar({ length: 30 }).notNull(),
  topic: nonNullableInt.references(() => requestTopicsTable.id),
  locality: t.varchar({ length: 50 }).notNull(),
  text: t.varchar({ length: 255 }),
}));
