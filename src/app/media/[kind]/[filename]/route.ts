import sharp from 'sharp';
import {
  isMediaFilename,
  isMediaKind,
  mediaPath,
  parseProductImageWidth,
  socialImageSize,
} from '@/shared/domain/media/image';
import { hasPublicReviewAvatar } from '@/modules/reviews/infra/repositories/public-review.queries';
import { localMedia } from '@/shared/infra/media/local-media';
import { mediaBindings } from '@/shared/infra/media/media-bindings';
import { readProductImageVariant } from '@/shared/infra/media/product-image-variant';
import { uploadErrorResponse } from '@/shared/presentation/media/upload-request';

export const runtime = 'nodejs';

type Context = { params: Promise<{ kind: string; filename: string }> };

async function encodeSocialImage(source: Buffer) {
  const background = '#f6f7f4';
  const image = sharp(source)
    .resize({ ...socialImageSize, fit: 'contain', background })
    .flatten({ background });
  const jpeg = await image.clone().jpeg({ quality: 80 }).toBuffer();
  return jpeg.length <= 500_000 ? jpeg : image.jpeg({ quality: 60 }).toBuffer();
}

export async function GET(request: Request, { params }: Context) {
  const { kind, filename } = await params;
  const socialImage = kind === 'products' && filename.endsWith('.jpg');
  const sourceFilename = socialImage
    ? filename.replace(/\.jpg$/, '.webp')
    : filename;
  if (!isMediaKind(kind) || !isMediaFilename(sourceFilename))
    return new Response(null, { status: 404 });

  const requestedWidth =
    kind === 'products' && !socialImage
      ? new URL(request.url).searchParams.get('w')
      : null;
  const width =
    requestedWidth === null
      ? undefined
      : parseProductImageWidth(requestedWidth);
  if (requestedWidth !== null && width === undefined)
    return new Response(null, { status: 400 });

  const path = mediaPath(kind, sourceFilename);
  try {
    const exists =
      kind === 'reviews'
        ? await hasPublicReviewAvatar(path)
        : await mediaBindings.existsPublic(kind, path);
    if (!exists) return new Response(null, { status: 404 });
    const source =
      width === undefined
        ? await localMedia.read(kind, path)
        : await readProductImageVariant(path, width);
    if (!source) return new Response(null, { status: 404 });
    const bytes = socialImage ? await encodeSocialImage(source) : source;

    return new Response(new Uint8Array(bytes), {
      headers: {
        'Content-Type': socialImage ? 'image/jpeg' : 'image/webp',
        'Content-Length': String(bytes.length),
        'Cache-Control':
          kind === 'reviews'
            ? 'no-store'
            : 'public, max-age=0, must-revalidate',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    return uploadErrorResponse(error, 'Фото временно недоступно.');
  }
}
