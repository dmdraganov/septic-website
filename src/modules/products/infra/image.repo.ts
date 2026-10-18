import { db } from '@/shared/infra/db/db';
import { productImagesTable } from '@/shared/infra/db/schema';
import { eq } from 'drizzle-orm';

type CreateProductImageInput = Omit<
  typeof productImagesTable.$inferInsert,
  'createdAt'
>;

type UpdateProductImageInput = Partial<
  Omit<CreateProductImageInput, 'productId'>
>;

export class ProductImageRepository {
  create(input: CreateProductImageInput) {
    return db.insert(productImagesTable).values(input).returning();
  }

  update(id: number, input: UpdateProductImageInput) {
    return db
      .update(productImagesTable)
      .set(input)
      .where(eq(productImagesTable.id, id))
      .returning();
  }

  findById(id: number) {
    return db.query.productImages.findFirst({
      where: {
        id,
      },
    });
  }
}
