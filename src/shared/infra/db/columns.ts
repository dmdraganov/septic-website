import { sql } from 'drizzle-orm';
import { integer, timestamp, uuid } from 'drizzle-orm/pg-core';

const ids = {
  incremental: integer().primaryKey().generatedAlwaysAsIdentity(),
  uuid: uuid().primaryKey().defaultRandom(),
} as const;

const timestamps = {
  createdAt: timestamp({
    withTimezone: true,
  })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp({
    withTimezone: true,
  }).$onUpdate(() => sql`now()`),
  deletedAt: timestamp({ withTimezone: true }),
};

const nonNullableInt = () => integer().notNull();

export { ids, timestamps, nonNullableInt };
