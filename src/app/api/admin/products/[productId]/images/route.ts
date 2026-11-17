import { requireRole } from '@/modules/auth/application/require-role';
import {
  AuthError,
  isSessionStoreUnavailable,
} from '@/modules/auth/domain/auth-error';
import { sessionCookieName } from '@/modules/auth/presentation/http-session';
import { sessionUnavailableResponse } from '@/modules/auth/presentation/session-failure';
import { changeOfficeGallery } from '@/modules/products/application/management/office-catalog';
import { ProductGalleryFullError } from '@/modules/products/domain/gallery-error';
import { officeImageFormSchema } from '@/modules/products/domain/office-image-form';
import {
  ImageUploadError,
  productImageMaxBytes,
} from '@/shared/domain/media/image';
import { encodeImage } from '@/shared/infra/media/encode-image';
import { storeBoundImage } from '@/shared/infra/media/media-bindings';
import {
  isUploadOriginAllowed,
  readImageForm,
  uploadErrorResponse,
} from '@/shared/presentation/media/upload-request';
import { revalidatePath } from 'next/cache';
import type { NextRequest } from 'next/server';
import z from 'zod';

export const runtime = 'nodejs';

type Context = { params: Promise<{ productId: string }> };

export async function POST(request: NextRequest, { params }: Context) {
  try {
    const actor = await requireRole(
      request.cookies.get(sessionCookieName)?.value,
      ['admin']
    );
    if (!isUploadOriginAllowed(request))
      return Response.json(
        { error: 'Загрузка с этого сайта недоступна.' },
        { status: 403 }
      );

    const { productId } = await params;
    const parsedId = z
      .string()
      .regex(/^[1-9]\d*$/)
      .pipe(z.coerce.number<string>().int().max(2147483647))
      .safeParse(productId);
    if (!parsedId.success)
      return Response.json(
        { error: 'Некорректный ID товара.' },
        { status: 400 }
      );

    const form = await readImageForm(request, productImageMaxBytes);
    const files = form.getAll('file');
    const descriptions = form.getAll('alt');
    const input = officeImageFormSchema.safeParse({
      file: files.length === 1 ? files[0] : undefined,
      alt: descriptions.length > 1 ? descriptions : descriptions[0],
    });
    if (!input.success) {
      const [issue] = input.error.issues;
      const field = issue.path[0] === 'alt' ? 'alt' : 'file';
      const error =
        field === 'alt' && issue.code === 'invalid_type'
          ? 'Укажите одно текстовое описание.'
          : issue.message;
      return Response.json(
        { error, fields: { [field]: error } },
        {
          status:
            field === 'alt'
              ? 400
              : issue.code === 'too_big'
                ? 413
                : issue.code === 'custom'
                  ? 415
                  : 400,
        }
      );
    }

    const id = parsedId.data;
    const bytes = await encodeImage(input.data.file, 'product');
    const alt = input.data.alt || null;
    const saved = await storeBoundImage('products', bytes, (path) =>
      changeOfficeGallery(id, actor.id, { append: { path, alt } }).then(
        (result) => (result ? { ...result, path } : null)
      )
    );
    if (!saved)
      return Response.json({ error: 'Товар не найден.' }, { status: 404 });

    revalidatePath(`/admin/catalog/${id}`);
    return Response.json(
      { productId: id, path: saved.path, alt, sortOrder: saved.index },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof ImageUploadError) {
      return Response.json(
        { error: error.message, fields: { file: error.message } },
        { status: error.status }
      );
    }
    if (isSessionStoreUnavailable(error))
      return sessionUnavailableResponse('catalog.upload_image', error);
    if (error instanceof ProductGalleryFullError)
      return Response.json(
        { code: 'GALLERY_FULL', error: error.message },
        { status: 409 }
      );
    if (error instanceof AuthError) {
      if (error.code === 'unauthenticated')
        return Response.json({ error: 'Войдите в аккаунт.' }, { status: 401 });
      if (error.code === 'forbidden')
        return Response.json(
          { error: 'Загрузка доступна администратору.' },
          { status: 403 }
        );
    }
    return uploadErrorResponse(
      error,
      'Не удалось сохранить фото. Попробуйте ещё раз.'
    );
  }
}
