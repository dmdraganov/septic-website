import { sql } from 'drizzle-orm';
import type { DbClient } from '@/shared/infra/db/db';
import { productImagesTable, productsTable } from '@/shared/infra/db/schema';
import { PRODUCTS } from '../data/products';
import type { WriteSeedImage } from '../seed-images';

export async function seedProducts(db: DbClient, writeImage: WriteSeedImage) {
  await db.execute(
    sql`select pg_advisory_xact_lock(hashtext('seed-products'))`
  );
  for (const { images, ...product } of PRODUCTS) {
    const [inserted] = await db
      .insert(productsTable)
      .values({ ...product, publishedAt: new Date(), recommended: true })
      .onConflictDoNothing({ target: productsTable.slug })
      .returning({ id: productsTable.id });
    if (!inserted) continue;

    const gallery = [];
    for (const { file, alt } of images) {
      gallery.push({
        path: await writeImage('products', file),
        alt,
        productId: inserted.id,
        sortOrder: gallery.length,
      });
    }
    if (gallery.length) await db.insert(productImagesTable).values(gallery);
  }
}
