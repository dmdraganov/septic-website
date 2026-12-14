import { createHash } from 'node:crypto';
import type { RoleActor } from '@/modules/auth/application/check-actor-role';
import { requireRole } from '@/modules/auth/application/require-role';
import {
  AuthError,
  isSessionStoreUnavailable,
} from '@/modules/auth/domain/auth-error';
import { sessionCookieName } from '@/modules/auth/presentation/http-session';
import { sessionUnavailableResponse } from '@/modules/auth/presentation/session-failure';
import {
  changeOfficeGallery,
  saveOfficeProduct,
} from '@/modules/products/application/management/office-catalog';
import { ProductGalleryFullError } from '@/modules/products/domain/gallery-error';
import { officeImageFormSchema } from '@/modules/products/domain/office-image-form';
import { officeProductFormSchema } from '@/modules/products/domain/office-product-form';
import { officeReturnHref } from '@/shared/domain/office-search';
import { productActionFailure } from '@/modules/products/presentation/office/product-action-failure';
import {
  ImageUploadError,
  productImageMaxBytes,
} from '@/shared/domain/media/image';
import { encodeImage } from '@/shared/infra/media/encode-image';
import {
  removeUnreferencedMedia,
  storeBoundImage,
} from '@/shared/infra/media/media-bindings';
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

async function saveNewProduct(
  actor: RoleActor,
  form: FormData,
  file: File,
  alt: string | null
) {
  const parsed = officeProductFormSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return Response.json(productActionFailure(parsed.error), { status: 400 });
  const input = parsed.data;
  if (input.operation !== 'save' || input.id || input.version || !input.key)
    return Response.json(
      { error: 'Обновите форму создания модели и повторите попытку.' },
      { status: 400 }
    );

  const bytes = await encodeImage(file, 'product');
  const digest = createHash('sha256')
    .update(Buffer.from(await file.arrayBuffer()))
    .digest('hex');
  try {
    const id = await storeBoundImage('products', bytes, async (path) => {
      const saved = await saveOfficeProduct(
        actor,
        input.draft,
        undefined,
        0,
        input.key,
        undefined,
        {
          path,
          alt,
          digest,
        }
      );
      await removeUnreferencedMedia('products', path);
      return saved;
    });
    revalidatePath('/admin/catalog');
    const query = new URLSearchParams({ catalogResult: 'draft-saved' });
    const back = officeReturnHref(input.back, [
      '/admin/catalog',
      '/admin/audit',
    ]);
    if (back) query.set('back', back);
    return Response.json(
      { href: `/admin/catalog/${id}?${query}` },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof AuthError) throw error;
    return Response.json(productActionFailure(error), { status: 409 });
  }
}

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
    const creating = productId === 'new';
    if (!creating && !parsedId.success)
      return Response.json(
        { error: 'Некорректный ID товара.' },
        { status: 400 }
      );

    const form = await readImageForm(
      request,
      creating ? productImageMaxBytes + 1024 * 1024 : productImageMaxBytes
    );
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

    const alt = input.data.alt || null;
    if (!parsedId.success)
      return await saveNewProduct(actor, form, input.data.file, alt);

    const id = parsedId.data;
    const bytes = await encodeImage(input.data.file, 'product');
    const saved = await storeBoundImage('products', bytes, (path) =>
      changeOfficeGallery(id, actor, { append: { path, alt } }).then(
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
