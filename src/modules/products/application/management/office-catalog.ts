import { createHash } from 'node:crypto';
import { and, asc, desc, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import {
  checkActorRole,
  type RoleActor,
} from '@/modules/auth/application/check-actor-role';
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
import { OfficeError } from '@/shared/domain/office-operation';
import {
  officeAudit,
  runOfficeCommandOnce,
} from '@/shared/infra/db/office-operation';
import { removeUnreferencedMedia } from '@/shared/infra/media/media-bindings';
import { ProductGalleryFullError } from '../../domain/gallery-error';
import { moveGalleryImage } from '../../domain/move-gallery-image';
import { publicProduct } from '../../infra/product-visibility';

export async function officeProduct(id: number, client: DbClient = db) {
  const [row] = await client
    .select({
      product: productsTable,
      draft: productDraftsTable,
      publishedImages: sql<{ path: string; alt: string | null }[]>`
        coalesce((
          select jsonb_agg(
            jsonb_build_object('path', ${productImagesTable.path}, 'alt', ${productImagesTable.alt})
            order by ${productImagesTable.sortOrder}, ${productImagesTable.id}
          )
          from ${productImagesTable}
          where ${productImagesTable.productId} = ${productsTable.id}
        ), '[]'::jsonb)
      `,
    })
    .from(productsTable)
    .leftJoin(
      productDraftsTable,
      eq(productDraftsTable.productId, productsTable.id)
    )
    .where(eq(productsTable.id, id));
  if (!row) return null;
  return {
    ...row,
    data: row.draft?.data ?? createProductSchema.parse(row.product),
    images: row.draft?.images ?? row.publishedImages,
    version: row.draft?.version ?? row.product.officeRevision,
  };
}

export function officeProducts({
  q,
  publication,
  draft,
  recommendation,
  sort,
}: {
  q?: string;
  publication?: string;
  draft?: string;
  recommendation?: string;
  sort?: string;
} = {}) {
  const term = q?.trim().slice(0, 100);
  const publishedPrice = sql`case when ${productsTable.publishedAt} is not null then ${productsTable.price} end`;
  const name = sql<string>`coalesce(${productDraftsTable.data}->>'name', ${productsTable.name})`;
  const discharge = sql`coalesce(${productDraftsTable.data}->>'dischargeType', ${productsTable.dischargeType}::text)`;
  const direction = sort === 'name-desc' ? desc : asc;
  const nameOrder = [
    direction(sql`lower(trim(substring(${name} from '^[^0-9]*')))`),
    direction(sql`coalesce(substring(${name} from '[0-9]+')::numeric, -1)`),
    direction(sql`lower(trim(regexp_replace(${name}, '^[^0-9]*[0-9]+', '')))`),
    direction(discharge),
    direction(productsTable.id),
  ];
  const order =
    sort === 'price-asc'
      ? [asc(publishedPrice), asc(productsTable.id)]
      : sort === 'price-desc'
        ? [sql`${desc(publishedPrice)} nulls last`, asc(productsTable.id)]
        : nameOrder;
  return db
    .select({
      product: productsTable,
      draft: productDraftsTable.productId,
      displayName: name,
      displayDischarge: sql<
        typeof productsTable.$inferSelect.dischargeType
      >`${discharge}`,
      total: sql<number>`count(*) over ()::int`,
    })
    .from(productsTable)
    .leftJoin(
      productDraftsTable,
      eq(productDraftsTable.productId, productsTable.id)
    )
    .where(
      and(
        term
          ? sql`(position(lower(${term}) in lower(${productsTable.name})) > 0 or position(lower(${term}) in lower(${name})) > 0)`
          : undefined,
        publication === 'published'
          ? publicProduct(productsTable)
          : publication === 'archived'
            ? isNotNull(productsTable.deletedAt)
            : publication === 'unpublished'
              ? and(
                  isNull(productsTable.publishedAt),
                  isNull(productsTable.deletedAt)
                )
              : undefined,
        draft === 'yes'
          ? isNotNull(productDraftsTable.productId)
          : draft === 'no'
            ? isNull(productDraftsTable.productId)
            : undefined,
        recommendation === 'yes' || recommendation === 'no'
          ? and(
              publicProduct(productsTable),
              eq(productsTable.recommended, recommendation === 'yes')
            )
          : undefined
      )
    )
    .orderBy(...order);
}

export async function setOfficeProductRecommendation(
  actor: RoleActor,
  id: number,
  recommended: boolean
) {
  await db.transaction(async (tx) => {
    await checkActorRole(tx, actor, ['admin']);
    const [product] = await tx
      .select({ recommended: productsTable.recommended })
      .from(productsTable)
      .where(and(eq(productsTable.id, id), publicProduct(productsTable)))
      .for('update');
    if (!product)
      throw new OfficeError(
        'В подборку можно включать только опубликованные модели вне архива.',
        true
      );
    if (product.recommended === recommended) return;
    await tx
      .update(productsTable)
      .set({ recommended, updatedAt: productsTable.updatedAt })
      .where(eq(productsTable.id, id));
    await officeAudit(tx, actor.id, 'productRecommendation', id, {
      from: { recommended: product.recommended },
      to: { recommended },
    });
  });
}

export async function saveOfficeProduct(
  actor: RoleActor,
  data: CreateProductDto,
  id?: number,
  expectedVersion = 0,
  key?: string,
  expectedDataSignature?: string,
  initialImage?: { path: string; alt: string | null; digest: string }
) {
  return db.transaction(async (tx) => {
    await checkActorRole(tx, actor, ['admin']);
    if (!id) {
      const result = await runOfficeCommandOnce(
        tx,
        actor.id,
        key,
        {
          operation: 'newProduct',
          data,
          image: initialImage
            ? { digest: initialImage.digest, alt: initialImage.alt }
            : undefined,
        },
        async () => {
          const [product] = await tx
            .insert(productsTable)
            .values({ ...data, publishedAt: null })
            .returning({ id: productsTable.id });
          await tx.insert(productDraftsTable).values({
            productId: product.id,
            data,
            images: initialImage
              ? [{ path: initialImage.path, alt: initialImage.alt }]
              : [],
          });
          await officeAudit(tx, actor.id, 'productDraft', product.id, {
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
    if (
      !current ||
      (current.version !== expectedVersion &&
        productDataSignature(current.data, current.product.officeRevision) !==
          expectedDataSignature)
    )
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
    await officeAudit(tx, actor.id, 'productDraft', id, {
      from: current.data,
      to: data,
    });
    return id;
  });
}

export async function changeOfficeGallery(
  id: number,
  actor: RoleActor,
  change:
    | { append: { path: string; alt: string | null } }
    | { index: number; operation: 'up' | 'down' | 'remove'; version: number }
    | { index: number; operation: 'move'; to: number; version: number }
    | {
        index: number;
        operation: 'editPhotoAlt';
        alt: string | null;
        version: number;
      }
) {
  const result = await db.transaction(async (tx) => {
    await checkActorRole(tx, actor, ['admin']);
    await tx
      .select({ id: productsTable.id })
      .from(productsTable)
      .where(eq(productsTable.id, id))
      .for('update');
    const current = await officeProduct(id, tx);
    if (!current) return null;
    let images = [...current.images];
    let removed: string | undefined;
    let index: number;
    if ('append' in change) {
      if (images.length >= 24) throw new ProductGalleryFullError();
      images.push(change.append);
      index = images.length - 1;
    } else {
      if (change.version !== current.version)
        throw new OfficeError(
          'Галерея изменилась. Загрузите актуальную версию.',
          true
        );
      if (!images[change.index]) throw new OfficeError('Фото не найдено.');
      index = change.index;
      if (change.operation === 'remove') {
        removed = images.splice(index, 1)[0].path;
      } else if (change.operation === 'editPhotoAlt') {
        if (images[index].alt === change.alt) return { index };
        images[index] = { ...images[index], alt: change.alt };
      } else {
        const destination =
          change.operation === 'move'
            ? change.to
            : index + (change.operation === 'up' ? -1 : 1);
        if (!images[destination]) {
          if (change.operation === 'move')
            throw new OfficeError('Эта позиция недоступна.');
          return { index };
        }
        if (index === destination) return { index };
        images = moveGalleryImage(images, index, destination);
        index = destination;
      }
    }
    const draft = { data: current.data, images, version: current.version + 1 };
    await tx
      .insert(productDraftsTable)
      .values({ productId: id, ...draft })
      .onConflictDoUpdate({ target: productDraftsTable.productId, set: draft });
    await officeAudit(tx, actor.id, 'productGallery', id, {
      from: current.images,
      to: images,
    });
    return { index, removed };
  });
  if (result?.removed)
    await removeUnreferencedMedia('products', result.removed);
  return result;
}

export function productDataSignature(data: CreateProductDto, revision: number) {
  return createHash('sha256')
    .update(`${revision}:`)
    .update(JSON.stringify(data, Object.keys(data).sort()))
    .digest('hex');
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
  actor: RoleActor,
  id: number,
  expectedVersion: number,
  fingerprint: string
) {
  const { slug, removed } = await db.transaction(async (tx) => {
    await checkActorRole(tx, actor, ['admin']);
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
      throw new OfficeError(
        'Версия изменилась. Откройте актуальный предпросмотр и проверьте изменения.',
        true
      );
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
    await officeAudit(tx, actor.id, 'publishProduct', id, {
      from: {
        data: createProductSchema.parse(current.product),
        publishedAt: current.product.publishedAt,
        images: previous,
      },
      to: { data: current.data, images: current.images },
    });
    return {
      slug: current.data.slug,
      removed: previous.filter(
        (old) => !current.images.some((image) => old.path === image.path)
      ),
    };
  });
  await Promise.all(
    removed.map(({ path }) => removeUnreferencedMedia('products', path))
  );
  return slug;
}

export async function deleteOfficeProductDraft(
  actor: RoleActor,
  id: number,
  expectedVersion: number
) {
  const paths = await db.transaction(async (tx) => {
    await checkActorRole(tx, actor, ['admin']);
    await tx
      .select({ id: productsTable.id })
      .from(productsTable)
      .where(eq(productsTable.id, id))
      .for('update');
    const current = await officeProduct(id, tx);
    if (!current) return [];
    if (!current.draft || current.version !== expectedVersion)
      throw new OfficeError(
        'Черновик изменился. Загрузите актуальную версию перед удалением.',
        true
      );

    await tx
      .delete(productDraftsTable)
      .where(eq(productDraftsTable.productId, id));
    const removedProduct = !current.product.publishedAt;
    const paths = new Set(current.images.map(({ path }) => path));
    if (removedProduct) {
      const images = await tx
        .delete(productImagesTable)
        .where(eq(productImagesTable.productId, id))
        .returning({ path: productImagesTable.path });
      for (const { path } of images) paths.add(path);
      await tx.delete(productsTable).where(eq(productsTable.id, id));
    } else {
      await tx
        .update(productsTable)
        .set({
          officeRevision: current.version + 1,
          updatedAt: current.product.updatedAt,
        })
        .where(eq(productsTable.id, id));
    }
    await officeAudit(tx, actor.id, 'deleteProductDraft', id, {
      from: { ...current.data, images: current.images },
      to: null,
      removedProduct,
    });
    return paths;
  });
  await Promise.all(
    Array.from(paths, (path) => removeUnreferencedMedia('products', path))
  );
}

export async function archiveOfficeProduct(
  actor: RoleActor,
  id: number,
  archive: boolean
) {
  return db.transaction(async (tx) => {
    await checkActorRole(tx, actor, ['admin']);
    const [product] = await tx
      .select()
      .from(productsTable)
      .where(eq(productsTable.id, id))
      .for('update');
    if (!product?.publishedAt)
      throw new OfficeError('Сначала опубликуйте модель.');
    if (Boolean(product.deletedAt) === archive) return product.slug;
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
    await officeAudit(tx, actor.id, 'archiveProduct', id, {
      from: archive ? 'published' : 'archived',
      to: archive ? 'archived' : 'published',
    });
    return product.slug;
  });
}
