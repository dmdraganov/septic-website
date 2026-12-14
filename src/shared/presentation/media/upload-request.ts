import type { NextRequest } from 'next/server';
import { getSiteConfig } from '@/shared/config/env-config';
import { ImageUploadError } from '@/shared/domain/media/image';

const formOverhead = 64 * 1024;

export function isUploadOriginAllowed(request: NextRequest) {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  const { NODE_ENV, APP_BASE_URL } = getSiteConfig();
  const configured = NODE_ENV === 'production' && APP_BASE_URL;
  return (
    origin ===
    (configured ? new URL(configured).origin : request.nextUrl.origin)
  );
}

export async function readImageForm(request: Request, maxFileBytes: number) {
  const maxBytes = maxFileBytes + formOverhead;
  const malformed = () =>
    new ImageUploadError(400, 'Не удалось прочитать форму загрузки.');
  const tooLarge = () =>
    new ImageUploadError(413, 'Файл превышает допустимый размер.');
  if (
    !/^multipart\/form-data\s*;/i.test(
      request.headers.get('content-type') ?? ''
    ) ||
    !request.body
  )
    throw malformed();
  if (Number(request.headers.get('content-length')) > maxBytes)
    throw tooLarge();

  let bytes = 0;
  const body = request.body.pipeThrough(
    new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
      transform(chunk, controller) {
        bytes += chunk.byteLength;
        if (bytes > maxBytes) controller.error(tooLarge());
        else controller.enqueue(chunk);
      },
    })
  );
  try {
    return await new Response(body, { headers: request.headers }).formData();
  } catch {
    throw bytes > maxBytes ? tooLarge() : malformed();
  }
}

export function requireImageFile(form: FormData, field = 'file') {
  const files = form.getAll(field);
  if (files.length !== 1 || !(files[0] instanceof File))
    throw new ImageUploadError(400, 'Добавьте один файл с фотографией.');
  return files[0];
}

export function uploadErrorResponse(error: unknown, fallback: string) {
  if (error instanceof ImageUploadError)
    return Response.json({ error: error.message }, { status: error.status });
  console.error('Image operation failed', {
    name: error instanceof Error ? error.name : 'UnknownError',
  });
  return Response.json({ error: fallback }, { status: 503 });
}
