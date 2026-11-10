import { db } from '@/shared/infra/db/db';
import { productImagesTable, productsTable } from '@/shared/infra/db/schema';
import { eq, max } from 'drizzle-orm';
import type {
  CreateProductImageDto,
  ProductImage,
  UpdateProductImageDto,
} from './models/image';

export class ProductImageRepository {
  async append(productId: number, path: string, alt: string | null) {
    return db.transaction(async (tx) => {
      const [product] = await tx
        .select({ slug: productsTable.slug })
        .from(productsTable)
        .where(eq(productsTable.id, productId))
        .for('update');
      if (!product) return null;

      const [order] = await tx
        .select({ last: max(productImagesTable.sortOrder) })
        .from(productImagesTable)
        .where(eq(productImagesTable.productId, productId));
      const [image] = await tx
        .insert(productImagesTable)
        .values({ productId, path, alt, sortOrder: (order.last ?? -1) + 1 })
        .returning({
          id: productImagesTable.id,
          productId: productImagesTable.productId,
          path: productImagesTable.path,
          alt: productImagesTable.alt,
          sortOrder: productImagesTable.sortOrder,
        });
      return { image, slug: product.slug };
    });
  }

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
