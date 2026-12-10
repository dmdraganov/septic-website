import { snakeCase } from 'drizzle-orm/pg-core';
import type { productDraftOmittedColumns } from '@/modules/products/domain/product-draft';
import { productsTable } from './products.table';

type ProductDraftData = Omit<
  typeof productsTable.$inferInsert,
  keyof typeof productDraftOmittedColumns
> &
  Required<Pick<typeof productsTable.$inferInsert, 'dischargeType'>>;

export const productDraftsTable = snakeCase.table('product_drafts', (t) => ({
  productId: t
    .integer()
    .primaryKey()
    .references(() => productsTable.id),
  data: t.jsonb().$type<ProductDraftData>().notNull(),
  images: t
    .jsonb()
    .$type<Array<{ path: string; alt: string | null }>>()
    .notNull(),
  version: t.integer().notNull().default(1),
}));
