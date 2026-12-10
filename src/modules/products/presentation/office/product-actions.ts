import { revalidatePath } from 'next/cache';
import { OfficeError } from '@/shared/domain/office-operation';
import {
  archiveOfficeProduct,
  changeOfficeGallery,
  deleteOfficeProductDraft,
  publishOfficeProduct,
  saveOfficeProduct,
  setOfficeProductRecommendation,
} from '@/modules/products/application/management/office-catalog';
import { officeProductFormSchema } from '@/modules/products/domain/office-product-form';
import type { FormActionResult } from '@/shared/presentation/components/forms/form-action';
import { requireOfficeAdmin } from '@/modules/auth/presentation/require-office-admin';
import { officeHref, officeReturnHref } from '@/shared/domain/office-search';
import {
  revalidatePublicCatalog,
  revalidatePublicProduct,
} from './revalidate-public-product';
import { productActionFailure } from './product-action-failure';

export async function productAction(data: FormData): Promise<FormActionResult> {
  'use server';
  try {
    const actor = await requireOfficeAdmin();
    const input = officeProductFormSchema.parse(Object.fromEntries(data));
    if (input.operation === 'save') {
      const { id, version, key, dataSignature, draft } = input;
      const saved = await saveOfficeProduct(
        actor,
        draft,
        id,
        version,
        key,
        dataSignature
      );
      return {
        href: officeHref('/admin/catalog/' + saved, {
          back: officeReturnHref(input.back, [
            '/admin/catalog',
            '/admin/audit',
          ]),
          catalogResult: 'draft-saved',
        }),
      };
    }
    const { id, operation } = input;
    if (input.operation === 'deleteDraft') {
      await deleteOfficeProductDraft(actor, id, input.version);
      revalidatePath('/admin/catalog');
      revalidatePath('/admin/catalog/' + id);
      revalidatePath('/admin/catalog/' + id + '/preview');
      const search = new URLSearchParams(
        typeof input.back === 'string' &&
          input.back.startsWith('/admin/catalog?')
          ? input.back.slice('/admin/catalog?'.length)
          : ''
      );
      search.set('draftDeleted', '1');
      return { href: '/admin/catalog?' + search.toString() };
    }
    if (operation === 'archive' || operation === 'restore') {
      const slug = await archiveOfficeProduct(
        actor,
        id,
        operation === 'archive'
      );
      revalidatePublicProduct(slug);
      return {
        message:
          operation === 'archive'
            ? 'Модель скрыта из каталога. По прежней ссылке доступен подбор.'
            : 'Модель снова доступна на сайте.',
      };
    }
    if (operation === 'recommend' || operation === 'unrecommend') {
      const recommended = operation === 'recommend';
      await setOfficeProductRecommendation(actor, id, recommended);
      revalidatePath('/admin/catalog');
      revalidatePath('/admin/catalog/' + id);
      revalidatePublicCatalog();
      return {
        message: recommended
          ? 'Модель добавлена в подборку на главной.'
          : 'Модель убрана из подборки на главной.',
      };
    }
    if ('index' in input) {
      const { index, version } = input;
      const changed = await changeOfficeGallery(
        id,
        actor,
        input.operation === 'move'
          ? { index, version, operation: input.operation, to: input.to }
          : input.operation === 'editPhotoAlt'
            ? {
                index,
                version,
                operation: input.operation,
                alt: input.alt || null,
              }
            : { index, version, operation: input.operation }
      );
      if (!changed) throw new OfficeError('Модель не найдена.');
      revalidatePath('/admin/catalog/' + id);
      return {
        message:
          input.operation === 'remove'
            ? 'Фото удалено из черновика.'
            : input.operation === 'editPhotoAlt'
              ? 'Описание фото сохранено в черновике.'
              : 'Порядок фото сохранён в черновике.',
      };
    }
    throw new OfficeError('Выберите действие с моделью.');
  } catch (error) {
    return productActionFailure(error);
  }
}

export async function publishProductDraft(
  id: number,
  expectedVersion: number,
  fingerprint: string
): Promise<FormActionResult> {
  try {
    const actor = await requireOfficeAdmin();
    const slug = await publishOfficeProduct(
      actor,
      id,
      expectedVersion,
      fingerprint
    );
    revalidatePublicProduct(slug);
    return {};
  } catch (error) {
    return productActionFailure(error);
  }
}
