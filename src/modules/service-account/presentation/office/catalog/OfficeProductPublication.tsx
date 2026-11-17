'use client';

import Link from 'next/link';
import { Eye } from 'lucide-react';
import { useHasUnsavedActionChanges } from '@/shared/presentation/components/forms/ActionForm';
import type { FormAction } from '@/shared/presentation/components/forms/form-action';
import { OfficeForm } from '../OfficeForm';
import { Status } from '../office-ui';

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
}: {
  action: FormAction;
  visibility: keyof typeof visibilityLabels;
  hasDraft: boolean;
  previewHref?: string;
}) {
  const dirty = useHasUnsavedActionChanges();
  const archived = visibility === 'archived';
  const draftStatus =
    dirty || visibility === 'new'
      ? 'Сохраните черновик'
      : hasDraft
        ? 'Есть черновик'
        : 'Нет новых изменений';

  return (
    <section
      className="office-product-publication"
      aria-label="Публикация модели"
    >
      <div className="office-product-publication-status" aria-live="polite">
        <Status tone={visibility === 'published' ? 'good' : 'neutral'}>
          {visibilityLabels[visibility]}
        </Status>
        <span className="caption">{draftStatus}</span>
      </div>
      <div className="office-product-publication-actions">
        {previewHref && (
          <Link className="action-button action-secondary" href={previewHref}>
            <Eye size={20} aria-hidden />
            Предпросмотр
          </Link>
        )}
        <OfficeForm
          action={action}
          submit={archived ? 'Сохранить в архиве' : 'Опубликовать'}
          pendingLabel={archived ? 'Сохраняем…' : 'Публикуем…'}
          confirmation={
            archived
              ? 'Версия сохранится. Модель останется в архиве.'
              : 'На сайте появится сохранённый черновик карточки и галереи.'
          }
          protectChanges={false}
          submitDisabled={!hasDraft || dirty}
        />
      </div>
    </section>
  );
}
