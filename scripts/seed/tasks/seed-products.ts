import type { DbClient } from '@/shared/infra/db/db';
import { productImagesTable, productsTable } from '@/shared/infra/db/schema';
import { PRODUCTS } from '../data/products';

export async function seedProducts(db: DbClient) {
  for (const { images, ...product } of PRODUCTS) {
    const [inserted] = await db
      .insert(productsTable)
      .values({ ...product, publishedAt: new Date() })
      .onConflictDoNothing({ target: productsTable.slug })
      .returning({ id: productsTable.id });

    if (!inserted || images.length === 0) continue;

    await db
      .insert(productImagesTable)
      .values(
        images.map((image, index) => ({
          ...image,
          productId: inserted.id,
          sortOrder: image.sortOrder ?? index,
        }))
      )
      .onConflictDoNothing({ target: productImagesTable.path });
  }
}
