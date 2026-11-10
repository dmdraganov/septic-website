import {
  isMediaFilename,
  isMediaKind,
  mediaPath,
} from '@/shared/domain/media/image';
import { localMedia } from '@/shared/infra/media/local-media';
import { mediaBindings } from '@/shared/infra/media/media-bindings';
import { uploadErrorResponse } from '@/shared/presentation/media/upload-request';

export const runtime = 'nodejs';

type Context = { params: Promise<{ kind: string; filename: string }> };

export async function GET(_request: Request, { params }: Context) {
  const { kind, filename } = await params;
  if (!isMediaKind(kind) || !isMediaFilename(filename))
    return new Response(null, { status: 404 });

  const path = mediaPath(kind, filename);
  try {
    if (!(await mediaBindings.exists(kind, path, true)))
      return new Response(null, { status: 404 });
    const bytes = await localMedia.read(kind, path);
    if (!bytes) return new Response(null, { status: 404 });

    return new Response(new Uint8Array(bytes), {
      headers: {
        'Content-Type': 'image/webp',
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
