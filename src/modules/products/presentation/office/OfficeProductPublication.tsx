import type { productPublication } from './product-publication';
import { OfficePublicationBar } from '@/modules/service-account/presentation/office/OfficePublicationBar';
import { Status } from '@/modules/service-account/presentation/office/office-ui';

const visibilityLabels = {
  new: 'Новая модель',
  unpublished: 'Не опубликована',
  published: 'На сайте',
  archived: 'В архиве',
};

export function OfficeProductPublication({
  publish,
  visibility,
  previewHref,
  saveFormId,
  notice,
}: {
  publish?: ReturnType<typeof productPublication>;
  visibility: keyof typeof visibilityLabels;
  previewHref?: string;
  saveFormId?: string;
  notice?: string;
}) {
  return (
    <OfficePublicationBar
      label="Публикация модели"
      status={
        <Status tone={visibility === 'published' ? 'good' : 'neutral'}>
          {visibilityLabels[visibility]}
        </Status>
      }
      canPublish={Boolean(publish)}
      needsInitialSave={visibility === 'new'}
      saveFormId={saveFormId}
      previewHref={previewHref}
      notice={notice ?? (publish ? 'Есть черновик' : 'Нет новых изменений')}
      publish={publish}
    />
  );
}
