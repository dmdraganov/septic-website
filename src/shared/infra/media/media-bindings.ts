import { db } from '@/shared/infra/db/db';
import { productImageIsBound } from '@/modules/products/infra/product-visibility';
import { mediaFilename, type MediaKind } from '@/shared/domain/media/image';
import { localMedia } from './local-media';

export const mediaBindings = {
  async exists(kind: MediaKind, path: string) {
    return mediaExists(kind, path, false);
  },
  async existsPublic(kind: Exclude<MediaKind, 'reviews'>, path: string) {
    return mediaExists(kind, path, true);
  },
};

async function mediaExists(kind: MediaKind, path: string, publicOnly: boolean) {
  switch (kind) {
    case 'avatars':
      return Boolean(
        await db.query.users.findFirst({
          columns: { id: true },
          where: { avatarPath: path },
        })
      );
    case 'products':
      return productImageIsBound(path, publicOnly);
    case 'reviews':
      return Boolean(
        await db.query.reviews.findFirst({
          columns: { id: true },
          where: { avatarPath: path },
        })
      );
  }
}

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
