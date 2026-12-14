import { snakeCase } from 'drizzle-orm/pg-core';
import { ids } from '../../columns';

export const requestTopicsTable = snakeCase.table('request_topics', (t) => ({
  id: ids.incremental,
  code: t.varchar({ length: 25 }).notNull().unique(),
  name: t.varchar({ length: 100 }).notNull().unique(),
}));
