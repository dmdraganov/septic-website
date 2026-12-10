import sharp from 'sharp';
import { localMedia } from './local-media';

const maxCachedVariants = 64;
const variants = new Map<string, Promise<Buffer | null>>();

async function resizeProductImage(path: string, width: number) {
  const source = await localMedia.read('products', path);
  if (!source) return null;

  const image = sharp(source);
  if ((await image.metadata()).width <= width) return source;

  return image
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: 76 })
    .toBuffer();
}

// The public route checks publication before looking up every variant.
export async function readProductImageVariant(path: string, width: number) {
  const key = `${path}:${width}`;
  const cached = variants.get(key);
  variants.delete(key);
  if (cached) {
    variants.set(key, cached);
    return cached;
  }

  const pending = resizeProductImage(path, width);
  variants.set(key, pending);
  if (variants.size > maxCachedVariants) {
    const oldest = variants.keys().next().value;
    if (oldest !== undefined) variants.delete(oldest);
  }

  let bytes: Buffer | null = null;
  try {
    bytes = await pending;
    return bytes;
  } finally {
    if (!bytes && variants.get(key) === pending) variants.delete(key);
  }
}
