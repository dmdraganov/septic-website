import { snakeCase } from 'drizzle-orm/pg-core';
import { ids } from '../../columns';

export const requestTopicsTable = snakeCase.table('request_topics', (t) => ({
  id: ids.incremental, //Возможно стоит поменять тип, чтобы можно было менять id
  name: t.varchar({ length: 100 }).notNull().unique(),
}));
