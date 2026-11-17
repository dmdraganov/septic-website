import { asc, eq, inArray, isNotNull } from 'drizzle-orm';
import { db } from '@/shared/infra/db/db';
import {
  productsTable,
  requestTopicsTable,
  rolesTable,
  usersTable,
} from '@/shared/infra/db/schema';

export function staffDirectory() {
  return db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      email: usersTable.email,
    })
    .from(usersTable)
    .innerJoin(rolesTable, eq(rolesTable.id, usersTable.roleId))
    .where(inArray(rolesTable.name, ['manager', 'admin']))
    .orderBy(asc(usersTable.name), asc(usersTable.id));
}

export function requestTopics() {
  return db
    .select()
    .from(requestTopicsTable)
    .orderBy(asc(requestTopicsTable.id));
}

export function productOptions() {
  return db
    .select({ id: productsTable.id, name: productsTable.name })
    .from(productsTable)
    .where(isNotNull(productsTable.publishedAt))
    .orderBy(asc(productsTable.name));
}
