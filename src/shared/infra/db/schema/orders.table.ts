// Вероятно стоит убрать
//
// import { pgEnum, snakeCase } from 'drizzle-orm/pg-core';
// import { ids, nonNullableInt, timestamps } from './columns';
// import { productsTable } from './products.table';
// import { usersTable } from './users.table';
//
// const orderStatusEnum = pgEnum('order_status', [
//   'new',
//   'in_progress',
//   'completed',
// ]); //Нужно уточнить статусы (стадии) заказов
//
// export const ordersTable = snakeCase.table('orders', (t) => ({
//   id: ids.uuid,
//   status: orderStatusEnum().default('new').notNull(),
//   userId: nonNullableInt.references(() => usersTable.id),
//   productId: nonNullableInt.references(() => productsTable.id),
//   totalAmount: t
//     .numeric({
//       precision: 10,
//       scale: 2,
//     })
//     .notNull(),
//   createdAt: timestamps.createdAt,
//   updatedAt: timestamps.updatedAt,
// }));
