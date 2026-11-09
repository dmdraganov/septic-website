import { and, inArray, isNull } from 'drizzle-orm';
import type { DbClient } from '@/shared/infra/db/db';
import { productImagesTable, productsTable } from '@/shared/infra/db/schema';
import { PRODUCTS } from '../data/products';

export async function seedProducts(db: DbClient) {
  for (const { images, ...product } of PRODUCTS) {
    const [inserted] = await db
      .insert(productsTable)
      .values(product)
      .onConflictDoNothing({ target: productsTable.slug })
      .returning({ id: productsTable.id });

    const activeProduct =
      inserted ??
      (await db.query.products.findFirst({
        columns: { id: true },
        where: { slug: product.slug, deletedAt: { isNull: true } },
      }));

    if (!activeProduct || images.length === 0) continue;

    await db
      .insert(productImagesTable)
      .values(
        images.map((image, index) => ({
          ...image,
          productId: activeProduct.id,
          sortOrder: image.sortOrder ?? index,
        }))
      )
      .onConflictDoNothing({ target: productImagesTable.path });
  }
}

export async function resetSeedProducts(db: DbClient) {
  await db.delete(productsTable).where(
    and(
      inArray(
        productsTable.slug,
        PRODUCTS.map(({ slug }) => slug)
      ),
      isNull(productsTable.deletedAt)
    )
  );
}
