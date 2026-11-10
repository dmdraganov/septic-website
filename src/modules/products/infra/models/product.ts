import { productsTable } from '@/shared/infra/db/schema';
import { createInsertSchema, createSelectSchema } from 'drizzle-orm/zod';
import z from 'zod';
import { productDischargeTypeSchema } from '../../domain/discharge-type';
import { slugSchema } from './slug';
import { productImageSchema } from './image';

const productSchemaRefine = {
  slug: slugSchema,
  dischargeType: productDischargeTypeSchema,
};

const inputOmitted = {
  publishedAt: true,
  officeRevision: true,
  createdAt: true,
  deletedAt: true,
  updatedAt: true,
} as const;

export const productSchema = createSelectSchema(
  productsTable,
  productSchemaRefine
)
  .omit({ publishedAt: true, officeRevision: true })
  .extend({
    images: productImageSchema.omit({ productId: true }).array(),
  });

export const createProductSchema = createInsertSchema(
  productsTable,
  productSchemaRefine
).omit(inputOmitted);

export const updateProductSchema = createProductSchema.partial();

export type Product = z.infer<typeof productSchema>;
export type CreateProductDto = z.infer<typeof createProductSchema>;
export type UpdateProductDto = z.infer<typeof updateProductSchema>;
