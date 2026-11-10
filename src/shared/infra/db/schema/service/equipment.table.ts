import { index, snakeCase } from 'drizzle-orm/pg-core';
import { ids, timestamps } from '../../columns';
import { productsTable } from '../products/products.table';
import { requestsTable } from '../requests/requests.table';
import { usersTable } from '../users/users.table';

export const equipmentTable = snakeCase.table(
  'equipment',
  (t) => ({
    id: ids.incremental,
    userId: t
      .integer()
      .references(() => usersTable.id, { onDelete: 'set null' }),
    productId: t.integer().references(() => productsTable.id),
    purchaseRequestId: t
      .integer()
      .unique()
      .references(() => requestsTable.id),
    externalModel: t.varchar({ length: 100 }),
    customerName: t.varchar({ length: 100 }),
    contactPhone: t.varchar({ length: 30 }),
    revision: t.integer().notNull().default(0),
    locality: t.varchar({ length: 50 }).notNull(),
    address: t.varchar({ length: 255 }).notNull(),
    serialNumber: t.varchar({ length: 100 }),
    installedOn: t.date(),
    nextServiceOn: t.date(),
    createdAt: timestamps.createdAt,
  }),
  (t) => [
    index('equipment_user_id_idx').on(t.userId),
    index('equipment_product_id_idx').on(t.productId),
    index('equipment_next_service_idx').on(t.nextServiceOn),
  ]
);

export const serviceRecordsTable = snakeCase.table(
  'service_records',
  (t) => ({
    id: ids.incremental,
    equipmentId: t
      .integer()
      .notNull()
      .references(() => equipmentTable.id),
    requestId: t
      .integer()
      .notNull()
      .unique()
      .references(() => requestsTable.id),
    performedOn: t.date().notNull(),
    summary: t.text().notNull(),
  }),
  (t) => [index('service_records_equipment_id_idx').on(t.equipmentId)]
);
