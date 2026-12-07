import { revalidatePath } from 'next/cache';
import { OfficeError } from '@/shared/domain/office-operation';
import {
  archiveOfficeProduct,
  changeOfficeGallery,
  deleteOfficeProductDraft,
  publishOfficeProduct,
  saveOfficeProduct,
} from '@/modules/products/application/management/office-catalog';
import { officeProductFormSchema } from '@/modules/products/domain/office-product-form';
import type { FormActionResult } from '@/shared/presentation/components/forms/form-action';
import {
  failure,
  requireOfficeAdmin,
} from '@/modules/service-account/presentation/office/office-action-support';
import { officeReturnHref } from '@/modules/service-account/domain/office-search';
import { officeHref } from '@/modules/service-account/presentation/office/office-ui';
import { revalidatePublicProduct } from './revalidate-public-product';

export async function productAction(data: FormData): Promise<FormActionResult> {
  'use server';
  try {
    const actor = await requireOfficeAdmin();
    const input = officeProductFormSchema.parse(Object.fromEntries(data));
    if (input.operation === 'save') {
      const { id, version, key, dataSignature, draft } = input;
      const saved = await saveOfficeProduct(
        actor.id,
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
      await deleteOfficeProductDraft(actor.id, id, input.version);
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
        actor.id,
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
    if ('index' in input) {
      const { index, version } = input;
      const changed = await changeOfficeGallery(
        id,
        actor.id,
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
    return failure(error);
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
      actor.id,
      id,
      expectedVersion,
      fingerprint
    );
    revalidatePublicProduct(slug);
    return {};
  } catch (error) {
    return failure(error);
  }
}
