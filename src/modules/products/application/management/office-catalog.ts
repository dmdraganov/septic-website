import { createHash } from 'node:crypto';
import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import { db, type DbClient } from '@/shared/infra/db/db';
import {
  productDraftsTable,
  productImagesTable,
  productsTable,
} from '@/shared/infra/db/schema';
import {
  createProductSchema,
  type CreateProductDto,
} from '../../infra/models/product';
import {
  officeAudit,
  runOfficeCommandOnce,
  OfficeError,
} from '@/modules/service-account/application/office-commands';
import { removeUnreferencedMedia } from '@/shared/infra/media/media-bindings';

export async function officeProduct(id: number, client: DbClient = db) {
  const [row] = await client
    .select({ product: productsTable, draft: productDraftsTable })
    .from(productsTable)
    .leftJoin(
      productDraftsTable,
      eq(productDraftsTable.productId, productsTable.id)
    )
    .where(eq(productsTable.id, id));
  if (!row) return null;
  const images =
    row.draft?.images ??
    (await client
      .select({ path: productImagesTable.path, alt: productImagesTable.alt })
      .from(productImagesTable)
      .where(eq(productImagesTable.productId, id))
      .orderBy(asc(productImagesTable.sortOrder), asc(productImagesTable.id)));
  return {
    ...row,
    data: row.draft?.data ?? createProductSchema.parse(row.product),
    images,
    version: row.draft?.version ?? row.product.officeRevision,
  };
}

export function officeProducts() {
  return db
    .select({ product: productsTable, draft: productDraftsTable.productId })
    .from(productsTable)
    .leftJoin(
      productDraftsTable,
      eq(productDraftsTable.productId, productsTable.id)
    )
    .orderBy(asc(productsTable.name));
}

export async function saveOfficeProduct(
  actorId: number,
  data: CreateProductDto,
  id?: number,
  expectedVersion = 0,
  key?: string
) {
  return db.transaction(async (tx) => {
    if (!id) {
      const result = await runOfficeCommandOnce(
        tx,
        actorId,
        key,
        { operation: 'newProduct', data },
        async () => {
          const [product] = await tx
            .insert(productsTable)
            .values({ ...data, publishedAt: null })
            .returning({ id: productsTable.id });
          await tx
            .insert(productDraftsTable)
            .values({ productId: product.id, data, images: [] });
          await officeAudit(tx, actorId, 'productDraft', product.id, {
            from: null,
            to: data,
          });
          return product;
        }
      );
      return result.id;
    }
    await tx
      .select({ id: productsTable.id })
      .from(productsTable)
      .where(eq(productsTable.id, id))
      .for('update');
    const current = await officeProduct(id, tx);
    if (!current || current.version !== expectedVersion)
      throw new OfficeError(
        'Черновик изменился. Загрузите актуальную версию.',
        true
      );
    if (current.product.slug !== data.slug)
      throw new OfficeError('Адрес модели задаётся при создании.');
    const draft = {
      data,
      images: current.images,
      version: current.version + 1,
    };
    await tx
      .insert(productDraftsTable)
      .values({ productId: id, ...draft })
      .onConflictDoUpdate({ target: productDraftsTable.productId, set: draft });
    await officeAudit(tx, actorId, 'productDraft', id, {
      from: current.data,
      to: data,
    });
    return id;
  });
}

export async function changeOfficeGallery(
  id: number,
  actorId: number,
  change:
    | { append: { path: string; alt: string | null } }
    | { index: number; operation: 'up' | 'down' | 'remove'; version: number }
) {
  const result = await db.transaction(async (tx) => {
    await tx
      .select({ id: productsTable.id })
      .from(productsTable)
      .where(eq(productsTable.id, id))
      .for('update');
    const current = await officeProduct(id, tx);
    if (!current) return null;
    const images = [...current.images];
    let removed: string | undefined;
    if ('append' in change) {
      if (images.length >= 24)
        throw new OfficeError('В галерее может быть до 24 фотографий.');
      images.push(change.append);
    } else {
      if (change.version !== current.version)
        throw new OfficeError(
          'Галерея изменилась. Загрузите актуальную версию.',
          true
        );
      if (!images[change.index]) throw new OfficeError('Фото не найдено.');
      if (change.operation === 'remove')
        [removed] = images.splice(change.index, 1).map((image) => image.path);
      else {
        const neighbor = change.index + (change.operation === 'up' ? -1 : 1);
        if (!images[neighbor]) return { index: change.index };
        [images[neighbor], images[change.index]] = [
          images[change.index],
          images[neighbor],
        ];
      }
    }
    const draft = { data: current.data, images, version: current.version + 1 };
    await tx
      .insert(productDraftsTable)
      .values({ productId: id, ...draft })
      .onConflictDoUpdate({ target: productDraftsTable.productId, set: draft });
    await officeAudit(tx, actorId, 'productGallery', id, {
      from: current.images,
      to: images,
    });
    return {
      index: 'append' in change ? images.length - 1 : change.index,
      removed,
    };
  });
  if (result?.removed)
    await removeUnreferencedMedia('products', result.removed);
  return result;
}

export function productPreviewSignature(
  current: Pick<
    NonNullable<Awaited<ReturnType<typeof officeProduct>>>,
    'data' | 'images'
  >
) {
  return createHash('sha256')
    .update(JSON.stringify([current.data, current.images]))
    .digest('hex');
}

export async function publishOfficeProduct(
  actorId: number,
  id: number,
  expectedVersion: number,
  fingerprint: string
) {
  const removed = await db.transaction(async (tx) => {
    await tx
      .select({ id: productsTable.id })
      .from(productsTable)
      .where(eq(productsTable.id, id))
      .for('update');
    const current = await officeProduct(id, tx);
    if (
      !current?.draft ||
      current.version !== expectedVersion ||
      productPreviewSignature(current) !== fingerprint
    )
      throw new OfficeError('Черновик изменился. Снова откройте предпросмотр.');
    const previous = await tx
      .delete(productImagesTable)
      .where(eq(productImagesTable.productId, id))
      .returning({
        path: productImagesTable.path,
        alt: productImagesTable.alt,
        sortOrder: productImagesTable.sortOrder,
      });
    await tx
      .update(productsTable)
      .set({
        ...current.data,
        publishedAt: new Date(),
        officeRevision: current.version + 1,
      })
      .where(eq(productsTable.id, id));
    if (current.images.length)
      await tx.insert(productImagesTable).values(
        current.images.map((image, sortOrder) => ({
          ...image,
          productId: id,
          sortOrder,
        }))
      );
    await tx
      .delete(productDraftsTable)
      .where(eq(productDraftsTable.productId, id));
    await officeAudit(tx, actorId, 'publishProduct', id, {
      from: {
        data: createProductSchema.parse(current.product),
        publishedAt: current.product.publishedAt,
        images: previous,
      },
      to: { data: current.data, images: current.images },
    });
    return previous.filter(
      (old) => !current.images.some((image) => old.path === image.path)
    );
  });
  await Promise.all(
    removed.map(({ path }) => removeUnreferencedMedia('products', path))
  );
}

export async function archiveOfficeProduct(
  actorId: number,
  id: number,
  archive: boolean
) {
  await db.transaction(async (tx) => {
    const [product] = await tx
      .select()
      .from(productsTable)
      .where(eq(productsTable.id, id))
      .for('update');
    if (!product?.publishedAt)
      throw new OfficeError('Сначала опубликуйте модель.');
    if (Boolean(product.deletedAt) === archive) return;
    await tx
      .update(productsTable)
      .set({
        deletedAt: archive ? new Date() : null,
        officeRevision: product.officeRevision + 1,
      })
      .where(
        and(
          eq(productsTable.id, id),
          archive ? isNull(productsTable.deletedAt) : undefined
        )
      );
    await tx
      .update(productDraftsTable)
      .set({ version: sql`${productDraftsTable.version} + 1` })
      .where(eq(productDraftsTable.productId, id));
    await officeAudit(tx, actorId, 'archiveProduct', id, {
      from: archive ? 'published' : 'archived',
      to: archive ? 'archived' : 'published',
    });
  });
}
