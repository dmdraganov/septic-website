import sharp from 'sharp';
import {
  avatarMaxBytes,
  ImageUploadError,
  productImageMaxBytes,
} from '@/shared/domain/media/image';

const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const maxPixels = 40_000_000;

function detectMime(bytes: Buffer) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return 'image/jpeg';
  if (bytes.subarray(0, 8).equals(pngSignature)) return 'image/png';
  if (
    bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP'
  )
    return 'image/webp';
  return null;
}

function isAnimatedPng(bytes: Buffer) {
  // An APNG declares its animation in an acTL chunk before the first IDAT.
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const chunk = bytes.toString('ascii', offset + 4, offset + 8);
    if (chunk === 'IDAT') return false;
    if (chunk === 'acTL') return true;
    offset += bytes.readUInt32BE(offset) + 12;
  }
  return false;
}

export async function encodeImage(file: File, type: 'avatar' | 'product') {
  const product = type === 'product';
  const limit = product ? productImageMaxBytes : avatarMaxBytes;
  if (file.size === 0)
    throw new ImageUploadError(400, 'Файл пустой. Выберите другое фото.');
  if (file.size > limit)
    throw new ImageUploadError(413, 'Файл превышает допустимый размер.');

  const bytes = Buffer.from(await file.arrayBuffer());
  const mime = detectMime(bytes);
  if (
    !mime ||
    (file.type &&
      file.type !== 'application/octet-stream' &&
      file.type !== mime)
  ) {
    throw new ImageUploadError(
      415,
      'Выберите фото в формате JPG, PNG или WebP.'
    );
  }

  try {
    const image = sharp(bytes, { limitInputPixels: maxPixels });
    const { width, height, pages, loop } = await image.metadata();
    if (!width || !height)
      throw new ImageUploadError(400, 'Не удалось определить размер фото.');
    if (width * height > maxPixels)
      throw new ImageUploadError(413, 'Фото превышает 40 мегапикселей.');
    if (
      (pages ?? 1) > 1 ||
      loop !== undefined ||
      (mime === 'image/png' && isAnimatedPng(bytes))
    ) {
      throw new ImageUploadError(415, 'Выберите фото без анимации.');
    }

    const size = product ? 1920 : 512;
    const pipeline = image.autoOrient().resize(size, size, {
      fit: 'inside',
      withoutEnlargement: true,
    });
    const initial = await pipeline.clone().webp({ quality: 85 }).toBuffer();
    if (initial.length <= (product ? 1024 : 256) * 1024) return initial;

    const compressed = await pipeline.webp({ quality: 72 }).toBuffer();
    return compressed.length < initial.length ? compressed : initial;
  } catch (error) {
    if (error instanceof ImageUploadError) throw error;
    if (error instanceof Error && error.message.includes('pixel limit'))
      throw new ImageUploadError(413, 'Фото превышает 40 мегапикселей.');
    throw new ImageUploadError(
      400,
      'Не удалось прочитать фото. Выберите другой файл.'
    );
  }
}
