import { and, eq, inArray } from 'drizzle-orm';
import type { DbClient } from '@/shared/infra/db/db';
import {
  productDraftsTable,
  productImagesTable,
  productsTable,
} from '@/shared/infra/db/schema';
import { PRODUCTS } from '../data/products';
import type { WriteSeedImage } from '../seed-images';

export async function seedProducts(db: DbClient, writeImage: WriteSeedImage) {
  for (const { images, ...product } of PRODUCTS) {
    const [inserted] = await db
      .insert(productsTable)
      .values({ ...product, publishedAt: new Date() })
      .onConflictDoNothing({ target: productsTable.slug })
      .returning({ id: productsTable.id });

    if (inserted) {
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
      continue;
    }

    const [existing] = await db
      .select({ id: productsTable.id })
      .from(productsTable)
      .where(eq(productsTable.slug, product.slug))
      .for('update');
    if (existing && images.length)
      await migrateSeedImages(db, existing.id, images, writeImage);
  }
}

async function migrateSeedImages(
  db: DbClient,
  productId: number,
  images: (typeof PRODUCTS)[number]['images'],
  writeImage: WriteSeedImage
) {
  const legacyFiles = new Map(
    images.map(({ file, legacyFile }) => [
      '/images/' + (legacyFile ?? file),
      file,
    ])
  );
  const published = await db
    .select({ id: productImagesTable.id, path: productImagesTable.path })
    .from(productImagesTable)
    .where(
      and(
        eq(productImagesTable.productId, productId),
        inArray(productImagesTable.path, [...legacyFiles.keys()])
      )
    );
  const [draft] = await db
    .select()
    .from(productDraftsTable)
    .where(eq(productDraftsTable.productId, productId));

  const replacements = new Map<string, string>();
  for (const { path } of [...published, ...(draft?.images ?? [])]) {
    const file = legacyFiles.get(path);
    if (file && !replacements.has(path))
      replacements.set(path, await writeImage('products', file));
  }
  if (replacements.size === 0) return;

  for (const { id, path } of published) {
    await db
      .update(productImagesTable)
      .set({ path: replacements.get(path) })
      .where(eq(productImagesTable.id, id));
  }
  if (draft?.images.some(({ path }) => replacements.has(path))) {
    await db
      .update(productDraftsTable)
      .set({
        images: draft.images.map((image) => ({
          ...image,
          path: replacements.get(image.path) ?? image.path,
        })),
        version: draft.version + 1,
      })
      .where(eq(productDraftsTable.productId, productId));
  }
}
