import { and, desc, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import type { DbClient } from '@/shared/infra/db/db';
import {
  equipmentTable,
  productDraftsTable,
  productImagesTable,
  productsTable,
  requestsTable,
} from '@/shared/infra/db/schema';
import { PRODUCTS, PRODUCT_SLUGS } from '../data/products';
import type { WriteSeedImage } from '../seed-images';

export async function seedProducts(db: DbClient, writeImage: WriteSeedImage) {
  await db.execute(
    sql`select pg_advisory_xact_lock(hashtext('seed-products'))`
  );
  for (const { images, ...product } of PRODUCTS) {
    await renameSeedProduct(db, product.slug);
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
  await archiveLegacyDemoProduct(db);

  const recommended = and(
    inArray(
      productsTable.slug,
      PRODUCTS.map(({ slug }) => slug)
    ),
    isNotNull(productsTable.publishedAt),
    isNull(productsTable.deletedAt)
  );
  await db
    .update(productsTable)
    .set({
      recommended: sql<boolean>`(${recommended})`,
      updatedAt: productsTable.updatedAt,
    })
    .where(sql`${productsTable.recommended} is distinct from (${recommended})`);
}

async function renameSeedProduct(db: DbClient, slug: string) {
  const legacySlug = slug.replace(/^tanos-/, 'septima-');
  const [renamed] = await db
    .update(productsTable)
    .set({ slug, officeRevision: sql`${productsTable.officeRevision} + 1` })
    .where(eq(productsTable.slug, legacySlug))
    .returning({ id: productsTable.id });
  if (!renamed) return;

  await db
    .update(productDraftsTable)
    .set({
      data: sql`${productDraftsTable.data} || ${JSON.stringify({ slug })}::jsonb`,
      version: sql`${productDraftsTable.version} + 1`,
    })
    .where(eq(productDraftsTable.productId, renamed.id));
}

async function archiveLegacyDemoProduct(db: DbClient) {
  const [legacy] = await db
    .select({ id: productsTable.id, deletedAt: productsTable.deletedAt })
    .from(productsTable)
    .where(
      and(
        eq(productsTable.slug, 'demo-tanos-3'),
        eq(productsTable.name, 'ТАНОС 3 · демо')
      )
    )
    .for('update');
  if (!legacy) return;

  const [product] = await db
    .select({
      id: productsTable.id,
      name: productsTable.name,
      officeRevision: productsTable.officeRevision,
    })
    .from(productsTable)
    .where(eq(productsTable.slug, PRODUCT_SLUGS.tanos3));
  await db
    .update(requestsTable)
    .set({
      productId: product.id,
      revision: sql`${requestsTable.revision} + 1`,
    })
    .where(eq(requestsTable.productId, legacy.id));
  await db
    .update(equipmentTable)
    .set({
      productId: product.id,
      revision: sql`${equipmentTable.revision} + 1`,
    })
    .where(eq(equipmentTable.productId, legacy.id));

  const [tanos5] = await db
    .select({ id: productsTable.id })
    .from(productsTable)
    .where(eq(productsTable.slug, PRODUCT_SLUGS.tanos5));
  const migratedEquipment = await db
    .update(equipmentTable)
    .set({
      productId: tanos5.id,
      externalModel: null,
      revision: sql`${equipmentTable.revision} + 1`,
    })
    .where(
      and(
        eq(equipmentTable.serialNumber, 'DEMO-002'),
        eq(equipmentTable.externalModel, 'ТАНОС 5 · демо'),
        isNull(equipmentTable.productId)
      )
    )
    .returning({ id: equipmentTable.id });
  if (migratedEquipment.length) {
    await db
      .update(requestsTable)
      .set({
        productId: tanos5.id,
        revision: sql`${requestsTable.revision} + 1`,
      })
      .where(
        and(
          inArray(
            requestsTable.equipmentId,
            migratedEquipment.map(({ id }) => id)
          ),
          isNull(requestsTable.productId)
        )
      );
  }
  if (!legacy.deletedAt) {
    const [draft] = await db
      .select({ data: productDraftsTable.data })
      .from(productDraftsTable)
      .where(eq(productDraftsTable.productId, legacy.id));
    if (draft) {
      const images = await db
        .select({ path: productImagesTable.path, alt: productImagesTable.alt })
        .from(productImagesTable)
        .where(eq(productImagesTable.productId, product.id))
        .orderBy(
          desc(productImagesTable.sortOrder),
          desc(productImagesTable.id)
        );
      await db
        .insert(productDraftsTable)
        .values({
          productId: product.id,
          data: {
            ...draft.data,
            slug: PRODUCT_SLUGS.tanos3,
            name: product.name,
          },
          images,
          version: product.officeRevision + 1,
        })
        .onConflictDoNothing({ target: productDraftsTable.productId });
    }
    await db
      .update(productsTable)
      .set({
        deletedAt: new Date(),
        officeRevision: sql`${productsTable.officeRevision} + 1`,
      })
      .where(eq(productsTable.id, legacy.id));
    await db
      .update(productDraftsTable)
      .set({ version: sql`${productDraftsTable.version} + 1` })
      .where(eq(productDraftsTable.productId, legacy.id));
  }
}

async function migrateSeedImages(
  db: DbClient,
  productId: number,
  images: (typeof PRODUCTS)[number]['images'],
  writeImage: WriteSeedImage
) {
  const filesByOldPath = new Map(
    images.map(({ file }) => [`/images/${file}`, file])
  );
  const published = await db
    .select({ id: productImagesTable.id, path: productImagesTable.path })
    .from(productImagesTable)
    .where(
      and(
        eq(productImagesTable.productId, productId),
        inArray(productImagesTable.path, [...filesByOldPath.keys()])
      )
    );
  const [draft] = await db
    .select()
    .from(productDraftsTable)
    .where(eq(productDraftsTable.productId, productId));

  const replacements = new Map<string, string>();
  for (const { path } of [...published, ...(draft?.images ?? [])]) {
    const file = filesByOldPath.get(path);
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
