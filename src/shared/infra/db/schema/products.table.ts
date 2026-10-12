import { pgEnum, snakeCase } from 'drizzle-orm/pg-core';
import { ids, nonNullableInt, timestamps } from './columns';

export const PRODUCT_DISCHANGE_TYPES = {
  gravity: 'gravity',
  forced: 'forced',
} as const;

export const productDischangeTypeEnum = pgEnum(
  'product_dischange_type',
  PRODUCT_DISCHANGE_TYPES
);

export const productsTable = snakeCase.table('products', (t) => ({
  id: ids.incremental,
  name: t.varchar({ length: 65 }).notNull(),
  description: t.text(),
  price: t
    .numeric({
      precision: 10,
      scale: 2,
    })
    .notNull(),
  slug: t.varchar({ length: 50 }).notNull().unique(),
  heightMm: nonNullableInt(),
  widthMm: nonNullableInt(),
  lengthMm: nonNullableInt(),
  usersMin: nonNullableInt(),
  usersMax: nonNullableInt(),
  weightKg: nonNullableInt(),
  performanceM3PerDay: nonNullableInt(),
  peakFlowL: nonNullableInt(),
  dischangeType: productDischangeTypeEnum()
    .default(PRODUCT_DISCHANGE_TYPES.gravity)
    .notNull(),
  energyConsumptionKwtPerDay: t.real().notNull(),
  depthInflowCm: nonNullableInt(),
  isActive: t.boolean().default(true).notNull(),
  ...timestamps,
}));
