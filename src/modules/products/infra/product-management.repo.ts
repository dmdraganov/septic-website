import { productsTable } from '@/shared/infra/db/schema';
import { db } from '@/shared/infra/db/db';
import { eq } from 'drizzle-orm';
import type { CreateProductDto, UpdateProductDto } from './models/product';

export class ProductManagementRepository {
  async create(product: CreateProductDto) {
    return db
      .insert(productsTable)
      .values(product)
      .returning({ id: productsTable.id });
  }

  async update(id: number, input: UpdateProductDto) {
    return db
      .update(productsTable)
      .set(input)
      .where(eq(productsTable.id, id))
      .returning();
  }

  async delete(id: number) {
    return db.delete(productsTable).where(eq(productsTable.id, id)).returning();
  }

  async softDelete(id: number) {
    return db
      .update(productsTable)
      .set({ deletedAt: new Date() })
      .where(eq(productsTable.id, id))
      .returning();
  }

  async restore(id: number) {
    return db
      .update(productsTable)
      .set({ deletedAt: null })
      .where(eq(productsTable.id, id))
      .returning();
  }

  async findAll() {
    return db.query.products.findMany({
      with: {
        images: true,
      },
    });
  }

  async findById(id: number) {
    return db.query.products.findFirst({
      where: {
        id,
      },
    });
  }
}

export const productManagementRepository = new ProductManagementRepository();
