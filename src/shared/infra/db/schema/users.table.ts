import { snakeCase } from 'drizzle-orm/pg-core';
import { ids, nonNullableInt, timestamps } from './columns';
import { rolesTable } from './roles.table';

export const usersTable = snakeCase.table('users', (t) => ({
  id: ids.incremental,
  name: t.varchar({ length: 25 }).notNull(),
  surname: t.varchar({ length: 50 }).notNull(),
  patronymic: t.varchar({ length: 50 }).notNull(),
  email: t.varchar({ length: 100 }).notNull().unique(),
  passwordHash: t.varchar({ length: 100 }).notNull(),
  avatarPath: t.varchar({ length: 200 }).unique(), // убрать, если эта таблица будет только для админов
  roleId: nonNullableInt().references(() => rolesTable.id),
  createdAt: timestamps.createdAt,
  updatedAt: timestamps.updatedAt,
}));
