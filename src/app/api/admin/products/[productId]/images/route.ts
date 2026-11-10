import { requireRole } from '@/modules/auth/application/require-role';
import { AuthError } from '@/modules/auth/domain/auth-error';
import { sessionCookieName } from '@/modules/auth/presentation/session';
import { changeOfficeGallery } from '@/modules/products/application/management/office-catalog';
import { productImageMaxBytes } from '@/shared/domain/media/image';
import { encodeImage } from '@/shared/infra/media/encode-image';
import { storeBoundImage } from '@/shared/infra/media/media-bindings';
import {
  isUploadOriginAllowed,
  readImageForm,
  requireImageFile,
  uploadErrorResponse,
} from '@/shared/presentation/media/upload-request';
import { revalidatePath } from 'next/cache';
import type { NextRequest } from 'next/server';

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
    const id = Number(productId);
    if (!/^[1-9]\d*$/.test(productId) || id > 2_147_483_647)
      return Response.json(
        { error: 'Некорректный ID товара.' },
        { status: 400 }
      );

    const form = await readImageForm(request, productImageMaxBytes);
    const descriptions = form.getAll('alt');
    const [description] = descriptions;
    if (
      descriptions.length > 1 ||
      (description !== undefined &&
        (typeof description !== 'string' || description.trim().length > 250))
    ) {
      return Response.json(
        { error: 'Описание фото должно содержать до 250 символов.' },
        { status: 400 }
      );
    }

    const bytes = await encodeImage(requireImageFile(form), 'product');
    const alt = description?.trim() || null;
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
