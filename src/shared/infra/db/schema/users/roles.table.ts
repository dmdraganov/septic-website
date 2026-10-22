import { snakeCase } from 'drizzle-orm/pg-core';
import { ids } from '../../columns';

export const rolesTable = snakeCase.table('roles', (t) => ({
  id: ids.incremental,
  name: t.varchar({ length: 100 }).notNull().unique(),
}));
