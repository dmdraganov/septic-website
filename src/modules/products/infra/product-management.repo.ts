import { productsTable } from '@/shared/infra/db/schema';
import { db } from '@/shared/infra/db/db';
import { eq } from 'drizzle-orm';

type CreateProductInput = Omit<
  typeof productsTable.$inferInsert,
  'isActive' | 'createdAt' | 'updatedAt' | 'deletedAt'
>;
type UpdateProductInput = Partial<CreateProductInput>;

export class ProductManagementRepository {
  create(product: CreateProductInput) {
    return db.insert(productsTable).values(product).returning();
  }

  update(id: number, input: UpdateProductInput) {
    return db
      .update(productsTable)
      .set(input)
      .where(eq(productsTable.id, id))
      .returning();
  }

  delete(id: number) {
    return db.delete(productsTable).where(eq(productsTable.id, id)).returning();
  }

  softDelete(id: number) {
    return db
      .update(productsTable)
      .set({ deletedAt: new Date() })
      .where(eq(productsTable.id, id))
      .returning();
  }

  restore(id: number) {
    return db
      .update(productsTable)
      .set({ deletedAt: null })
      .where(eq(productsTable.id, id))
      .returning();
  }

  findAll() {
    return db.query.products.findMany({
      with: {
        images: true,
      },
    });
  }

  findById(id: number) {
    return db.query.products.findFirst({
      where: {
        id,
      },
    });
  }
}
