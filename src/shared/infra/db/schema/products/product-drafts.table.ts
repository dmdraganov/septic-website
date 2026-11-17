import { snakeCase } from 'drizzle-orm/pg-core';
import { productsTable } from './products.table';
import type { CreateProductDto } from '@/modules/products/infra/models/product';

export const productDraftsTable = snakeCase.table('product_drafts', (t) => ({
  productId: t
    .integer()
    .primaryKey()
    .references(() => productsTable.id),
  data: t.jsonb().$type<CreateProductDto>().notNull(),
  images: t
    .jsonb()
    .$type<Array<{ path: string; alt: string | null }>>()
    .notNull(),
  version: t.integer().notNull().default(1),
}));
