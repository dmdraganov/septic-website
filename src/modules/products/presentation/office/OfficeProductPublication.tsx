import type { FormAction } from '@/shared/presentation/components/forms/form-action';
import { OfficePublicationBar } from '@/modules/service-account/presentation/office/OfficePublicationBar';
import { Status } from '@/modules/service-account/presentation/office/office-ui';

const visibilityLabels = {
  new: 'Новая модель',
  unpublished: 'Не опубликована',
  published: 'На сайте',
  archived: 'В архиве',
};

export function OfficeProductPublication({
  action,
  visibility,
  hasDraft,
  previewHref,
  saveFormId,
  notice,
}: {
  action: FormAction;
  visibility: keyof typeof visibilityLabels;
  hasDraft: boolean;
  previewHref?: string;
  saveFormId?: string;
  notice?: string;
}) {
  const archived = visibility === 'archived';
  return (
    <OfficePublicationBar
      label="Публикация модели"
      status={
        <Status tone={visibility === 'published' ? 'good' : 'neutral'}>
          {visibilityLabels[visibility]}
        </Status>
      }
      canPublish={hasDraft}
      needsInitialSave={visibility === 'new'}
      saveFormId={saveFormId}
      previewHref={previewHref}
      notice={notice ?? (hasDraft ? 'Есть черновик' : 'Нет новых изменений')}
      publish={{
        action,
        submit: archived ? 'Сохранить в архиве' : 'Опубликовать',
        pendingLabel: archived ? 'Сохраняем…' : 'Публикуем…',
        confirmation: archived
          ? 'Версия сохранится. Модель останется в архиве.'
          : 'На сайте появится сохранённый черновик карточки и галереи.',
      }}
    />
  );
}
