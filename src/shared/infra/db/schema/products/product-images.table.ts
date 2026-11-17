import { index, snakeCase } from 'drizzle-orm/pg-core';
import { ids, nonNullableInt, timestamps } from '../../columns';
import { productsTable } from './products.table';

export const productImagesTable = snakeCase.table(
  'product_images',
  (t) => ({
    id: ids.incremental,
    path: t.varchar({ length: 200 }).notNull().unique(),
    productId: nonNullableInt().references(() => productsTable.id, {
      onDelete: 'cascade',
    }),
    alt: t.varchar({ length: 250 }),
    sortOrder: t.integer().default(0).notNull(),
    createdAt: timestamps.createdAt,
  }),
  (t) => [
    index('product_images_gallery_idx').on(t.productId, t.sortOrder, t.id),
  ]
);
