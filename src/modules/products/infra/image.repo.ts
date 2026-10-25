import { db } from '@/shared/infra/db/db';
import { productImagesTable } from '@/shared/infra/db/schema';
import { eq } from 'drizzle-orm';
import type {
  CreateProductImageDto,
  ProductImage,
  UpdateProductImageDto,
} from './models/image';

export class ProductImageRepository {
  async createMany(input: CreateProductImageDto[]) {
    return db.insert(productImagesTable).values(input).returning();
  }

  async update(id: number, input: UpdateProductImageDto) {
    return db
      .update(productImagesTable)
      .set(input)
      .where(eq(productImagesTable.id, id))
      .returning();
  }

  async findById(id: number): Promise<ProductImage | undefined> {
    return db.query.productImages.findFirst({
      where: {
        id,
      },
    });
  }
}

export const productImageRepository = new ProductImageRepository();
