import type { FormAction } from '@/shared/presentation/components/forms/form-action';

export type ProductVisibility =
  'new' | 'unpublished' | 'published' | 'archived';

export function productPublication(
  action: FormAction,
  visibility: ProductVisibility,
  name: string,
  version: number,
  previous: number,
  card = false
) {
  const archived = visibility === 'archived';
  const result = archived
    ? `Версия №${previous} в архиве будет заменена. Модель останется скрытой с сайта.`
    : visibility === 'published'
      ? `На сайте будет заменена версия №${previous}.`
      : 'Это первая публикация модели на сайте.';
  return {
    action,
    submit: archived ? 'Сохранить в архиве' : 'Опубликовать',
    pendingLabel: archived ? 'Сохраняем…' : 'Публикуем…',
    confirmation: `Черновик №${version} модели «${name}». ${result} ${
      card && !archived
        ? 'Публикуется вся модель, включая страницу и фотографии.'
        : 'Изменения затронут карточку, страницу и фотографии.'
    }`,
  };
}
