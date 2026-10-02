import { sql } from 'drizzle-orm';
import { integer, pgEnum, snakeCase } from 'drizzle-orm/pg-core';
import { ids, nonNullableInt, timestamps } from './columns';

const dischangeTypeEnum = pgEnum('dischange_type', ['gravity', 'forced']);

export const productsTable = snakeCase.table('products', (t) => ({
  id: ids.incremental,
  name: t.varchar({ length: 65 }).notNull(),
  description: t.text(),
  price: t
    .numeric({
      scale: 10,
      precision: 2,
    })
    .notNull(),
  slug: t.varchar({ length: 50 }).notNull().unique(),
  heightMm: nonNullableInt,
  widthMm: nonNullableInt,
  lengthMm: nonNullableInt,
  usersMin: nonNullableInt,
  usersMax: nonNullableInt,
  weightKg: nonNullableInt,
  performanceM3PerDay: nonNullableInt,
  peakFlowL: nonNullableInt,
  dischangeType: dischangeTypeEnum().default('gravity').notNull(),
  energyConsumptionKwtPerDay: t.real().notNull(),
  depthInflowCm: nonNullableInt,
  ...timestamps
}));
