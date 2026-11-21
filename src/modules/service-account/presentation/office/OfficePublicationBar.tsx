'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { Eye, LoaderCircle } from 'lucide-react';
import { useHasUnsavedActionChanges } from '@/shared/presentation/components/forms/ActionForm';
import type { FormAction } from '@/shared/presentation/components/forms/form-action';
import { OfficeForm } from './OfficeForm';

export function OfficePublicationBar({
  label,
  status,
  canPublish,
  needsInitialSave = false,
  saveFormId,
  previewHref,
  publish,
  notice,
}: {
  label: string;
  status: ReactNode;
  canPublish: boolean;
  needsInitialSave?: boolean;
  saveFormId?: string;
  previewHref?: string;
  publish?: {
    action: FormAction;
    submit: string;
    pendingLabel: string;
    confirmation: string;
  };
  notice?: string;
}) {
  const dirty = useHasUnsavedActionChanges();
  const editorDirty = useHasUnsavedActionChanges(saveFormId);
  const needsSave = Boolean(saveFormId && (editorDirty || needsInitialSave));
  const showPublicationActions = !needsSave && !dirty;
  const message = needsSave
    ? 'Сохраните черновик'
    : dirty
      ? 'Сохраните или отмените изменения в открытой форме.'
      : notice;

  return (
    <section className="office-publication" aria-label={label}>
      <div className="office-publication-status" aria-live="polite">
        {status}
        {message && <span className="caption">{message}</span>}
      </div>
      <div className="office-publication-actions">
        {needsSave && (
          <button
            className="action-button office-publication-save"
            type="submit"
            form={saveFormId}
          >
            <span className="office-publication-save-label">
              Сохранить черновик
            </span>
            <span className="office-publication-save-pending action-submit-pending">
              <LoaderCircle size={18} className="loading-spinner" aria-hidden />
              Сохраняем…
            </span>
          </button>
        )}
        {showPublicationActions && previewHref && (
          <Link className="action-button action-secondary" href={previewHref}>
            <Eye size={20} aria-hidden />
            Предпросмотр
          </Link>
        )}
        {showPublicationActions && publish && (
          <OfficeForm
            {...publish}
            protectChanges={false}
            submitDisabled={!canPublish}
          />
        )}
      </div>
    </section>
  );
}
