import { productsTable } from '@/shared/infra/db/schema';
import { createInsertSchema, createSelectSchema } from 'drizzle-orm/zod';
import z from 'zod';
import { productDischargeTypeSchema } from '../../domain/discharge-type';
import { productDraftOmittedColumns } from '../../domain/product-draft';
import { slugSchema } from './slug';
import { productImageSchema } from './image';

const productSchemaRefine = {
  slug: slugSchema,
  dischargeType: productDischargeTypeSchema,
};

export const productSchema = createSelectSchema(
  productsTable,
  productSchemaRefine
)
  .omit({ publishedAt: true, officeRevision: true, recommended: true })
  .extend({
    images: productImageSchema.omit({ productId: true }).array(),
  });

export const createProductSchema = createInsertSchema(
  productsTable,
  productSchemaRefine
).omit(productDraftOmittedColumns);

export type Product = z.infer<typeof productSchema>;
export type CreateProductDto = z.infer<typeof createProductSchema>;
