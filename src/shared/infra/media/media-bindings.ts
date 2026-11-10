import { db } from '@/shared/infra/db/db';
import { and, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import {
  productDraftsTable,
  productImagesTable,
  productsTable,
  reviewsTable,
} from '@/shared/infra/db/schema';
import { publicReview } from '@/modules/reviews/application/review-publication';
import { mediaFilename, type MediaKind } from '@/shared/domain/media/image';
import { localMedia } from './local-media';

export const mediaBindings = {
  async exists(kind: MediaKind, path: string, publicOnly = false) {
    switch (kind) {
      case 'avatars':
        return Boolean(
          await db.query.users.findFirst({
            columns: { id: true },
            where: { avatarPath: path },
          })
        );
      case 'products': {
        const [image] = await db
          .select({ id: productImagesTable.id })
          .from(productImagesTable)
          .innerJoin(
            productsTable,
            eq(productsTable.id, productImagesTable.productId)
          )
          .where(
            and(
              eq(productImagesTable.path, path),
              publicOnly
                ? and(
                    isNull(productsTable.deletedAt),
                    isNotNull(productsTable.publishedAt)
                  )
                : undefined
            )
          )
          .limit(1);
        if (image || publicOnly) return Boolean(image);
        const [draft] = await db
          .select({ id: productDraftsTable.productId })
          .from(productDraftsTable)
          .where(
            sql`${productDraftsTable.images} @> ${JSON.stringify([{ path }])}::jsonb`
          )
          .limit(1);
        return Boolean(draft);
      }
      case 'reviews': {
        if (!publicOnly)
          return Boolean(
            await db.query.reviews.findFirst({
              columns: { id: true },
              where: { avatarPath: path },
            })
          );
        const [image] = await db
          .select({ id: reviewsTable.id })
          .from(reviewsTable)
          .where(and(eq(reviewsTable.avatarPath, path), publicReview))
          .limit(1);
        return Boolean(image);
      }
    }
  },
};

export async function removeUnreferencedMedia(kind: MediaKind, path: string) {
  if (!mediaFilename(kind, path)) return;
  try {
    if (!(await mediaBindings.exists(kind, path)))
      await localMedia.remove(kind, path);
  } catch (error) {
    console.error('Media cleanup failed', {
      kind,
      path,
      name: error instanceof Error ? error.name : 'UnknownError',
    });
  }
}

export async function storeBoundImage<T>(
  kind: MediaKind,
  bytes: Buffer,
  bind: (path: string) => Promise<T>
) {
  const path = await localMedia.write(kind, bytes);
  try {
    const result = await bind(path);
    if (!result) await removeUnreferencedMedia(kind, path);
    return result;
  } catch (error) {
    await removeUnreferencedMedia(kind, path);
    throw error;
  }
}
