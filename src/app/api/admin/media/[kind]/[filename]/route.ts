import type { NextRequest } from 'next/server';
import { requireRole } from '@/modules/auth/application/require-role';
import {
  AuthError,
  isSessionStoreUnavailable,
} from '@/modules/auth/domain/auth-error';
import { sessionCookieName } from '@/modules/auth/presentation/http-session';
import { sessionUnavailableResponse } from '@/modules/auth/presentation/session-failure';
import { isMediaFilename, mediaPath } from '@/shared/domain/media/image';
import { localMedia } from '@/shared/infra/media/local-media';
import { mediaBindings } from '@/shared/infra/media/media-bindings';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';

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
    const path = mediaPath(kind, filename);
    if (!(await mediaBindings.exists(kind, path)))
      return new Response(null, { status: 404 });
    const bytes = await localMedia.read(kind, path);
    if (!bytes) return new Response(null, { status: 404 });
    return new Response(new Uint8Array(bytes), {
      headers: {
        'Content-Type': 'image/webp',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    if (
      error instanceof AuthError &&
      (error.code === 'unauthenticated' || error.code === 'forbidden')
    )
      return new Response(null, { status: 404 });
    if (isSessionStoreUnavailable(error))
      return sessionUnavailableResponse('office.read_media', error);
    const requestId = logUnexpectedError('office.read_media', error);
    return new Response(null, {
      status: 503,
      headers: { 'X-Request-Id': requestId },
    });
  }
}
