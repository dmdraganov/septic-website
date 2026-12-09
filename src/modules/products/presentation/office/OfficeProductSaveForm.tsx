'use client';

import type { ComponentProps } from 'react';
import { OfficeForm } from '@/modules/service-account/presentation/office/OfficeForm';
import type { FormActionResult } from '@/shared/presentation/components/forms/form-action';
import { officeImageFormSchema } from '@/modules/products/domain/office-image-form';

export function OfficeProductSaveForm({
  action,
  ...props
}: ComponentProps<typeof OfficeForm>) {
  async function save(data: FormData): Promise<FormActionResult> {
    const file = data.get('file');
    if (!(file instanceof File) || (!file.name && !file.size)) {
      data.delete('file');
      data.delete('alt');
      return action(data);
    }

    const image = officeImageFormSchema.safeParse({
      file,
      alt: data.get('alt') ?? undefined,
    });
    if (!image.success) {
      return {
        error: 'Проверьте фотографию.',
        fields: Object.fromEntries(
          image.error.issues.map(({ path, message }) => [
            String(path[0]),
            message,
          ])
        ),
      };
    }
    const response = await fetch('/api/admin/products/new/images', {
      method: 'POST',
      body: data,
    });
    const result: FormActionResult = await response.json().catch(() => ({}));
    if (!response.ok || !result.href) {
      return {
        ...result,
        error:
          result.error ??
          'Не удалось сохранить черновик с фото. Повторите попытку.',
      };
    }
    return result;
  }
  return <OfficeForm {...props} action={save} />;
}
