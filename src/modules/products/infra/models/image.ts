import { productImagesTable } from '@/shared/infra/db/schema';
import { createInsertSchema, createSelectSchema } from 'drizzle-orm/zod';
import z from 'zod';

export const productImageSchema = createSelectSchema(productImagesTable);
export const createProductImageSchema = createInsertSchema(
  productImagesTable
).omit({ createdAt: true });
export const updateProductImageSchema = createProductImageSchema
  .omit({ productId: true })
  .partial();

export type ProductImage = z.infer<typeof productImageSchema>;
export type CreateProductImageDto = z.infer<typeof createProductImageSchema>;
export type UpdateProductImageDto = z.infer<typeof updateProductImageSchema>;
