import { index, pgEnum, snakeCase } from 'drizzle-orm/pg-core';
import { ids, nonNullableInt, timestamps } from '../../columns';
import { PRODUCT_DISCHARGE_TYPES } from '@/modules/products/domain/discharge-type';

export const productDischargeTypeEnum = pgEnum(
  'product_dischange_type',
  PRODUCT_DISCHARGE_TYPES
);

export const productsTable = snakeCase.table(
  'products',
  (t) => ({
    id: ids.incremental,
    name: t.varchar({ length: 65 }).notNull(),
    summary: t.varchar({ length: 100 }),
    description: t.text(),
    price: t.numeric({ precision: 10, scale: 2 }).notNull(),
    slug: t.varchar({ length: 50 }).notNull().unique(),
    heightMm: nonNullableInt(),
    widthMm: nonNullableInt(),
    lengthMm: nonNullableInt(),
    usersMin: nonNullableInt(),
    usersMax: nonNullableInt(),
    weightKg: nonNullableInt(),
    performanceM3PerDay: t.real().notNull(),
    peakFlowL: nonNullableInt(),
    dischargeType: productDischargeTypeEnum()
      .default(PRODUCT_DISCHARGE_TYPES.gravity)
      .notNull(),
    energyConsumptionKwtPerDay: t.real().notNull(),
    depthInflowCm: nonNullableInt(),
    ...timestamps,
    officeRevision: t.integer().notNull().default(0),
    publishedAt: t.timestamp({ withTimezone: true }).defaultNow(),
  }),
  (table) => [
    index('product_name_tgrm_idx').using('gin', table.name.op('gin_trgm_ops')),
  ]
);
