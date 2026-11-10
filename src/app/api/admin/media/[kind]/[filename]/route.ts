import type { NextRequest } from 'next/server';
import { requireRole } from '@/modules/auth/application/require-role';
import { sessionCookieName } from '@/modules/auth/presentation/session';
import { isMediaFilename, mediaPath } from '@/shared/domain/media/image';
import { localMedia } from '@/shared/infra/media/local-media';
import { mediaBindings } from '@/shared/infra/media/media-bindings';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ kind: string; filename: string }> }
) {
  const { kind, filename } = await params;
  if ((kind !== 'products' && kind !== 'reviews') || !isMediaFilename(filename))
    return new Response(null, { status: 404 });
  try {
    await requireRole(
      request.cookies.get(sessionCookieName)?.value,
      kind === 'products' ? ['admin'] : ['manager', 'admin']
    );
  } catch {
    return new Response(null, { status: 404 });
  }
  const path = mediaPath(kind, filename);
  if (!(await mediaBindings.exists(kind, path)))
    return new Response(null, { status: 404 });
  const bytes = await localMedia.read(kind, path);
  return bytes
    ? new Response(new Uint8Array(bytes), {
        headers: {
          'Content-Type': 'image/webp',
          'Cache-Control': 'private, no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      })
    : new Response(null, { status: 404 });
}
