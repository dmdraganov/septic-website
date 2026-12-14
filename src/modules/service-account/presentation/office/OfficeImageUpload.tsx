'use client';

import { useId, useRef, useState, type Ref } from 'react';
import { ImagePlus } from 'lucide-react';
import { officeImageFormSchema } from '@/modules/products/domain/office-image-form';
import {
  ActionField as Field,
  ActionForm,
  useActionFieldError,
} from '@/shared/presentation/components/forms/ActionForm';
import type { FormActionResult } from '@/shared/presentation/components/forms/form-action';

function ImageField({
  fileName,
  onSelect,
  required = true,
  inputRef,
}: {
  fileName: string;
  onSelect: (file: string) => void;
  required?: boolean;
  inputRef?: Ref<HTMLInputElement>;
}) {
  const id = useId();
  const error = useActionFieldError('file');
  return (
    <div className="action-field">
      <label htmlFor={id}>Фотография{required ? ' *' : ''}</label>
      <div className="office-image-picker">
        <input
          ref={inputRef}
          id={id}
          type="file"
          name="file"
          accept="image/jpeg,image/png,image/webp"
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={id + '-hint' + (error ? ' ' + id + '-error' : '')}
          onChange={(event) =>
            onSelect(event.currentTarget.files?.[0]?.name ?? '')
          }
          required={required}
        />
        <div className="office-image-choice">
          <span aria-hidden="true">
            {fileName ? 'Заменить фото' : 'Выбрать фото'}
          </span>
          <span role="status">{fileName || 'Файл не выбран'}</span>
        </div>
      </div>
      <small id={id + '-hint'}>JPEG, PNG или WebP. До 10 МиБ и 40 Мп.</small>
      {error && (
        <p role="alert" id={id + '-error'} className="action-alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function OfficeInitialImageFields() {
  const [fileName, setFileName] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);

  function removePhoto() {
    const input = fileInput.current;
    if (!input) return;
    input.value = '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    setFileName('');
    input.focus();
  }

  return (
    <>
      <ImageField
        fileName={fileName}
        onSelect={setFileName}
        required={false}
        inputRef={fileInput}
      />
      {fileName && (
        <>
          <Field
            name="alt"
            label="Описание фото"
            maxLength={250}
            hint="До 250 символов."
          />
          <div className="action-row">
            <button
              type="button"
              className="action-button action-secondary"
              onClick={removePhoto}
            >
              Убрать выбранное фото
            </button>
          </div>
        </>
      )}
    </>
  );
}

export function OfficeImageUpload({
  id,
  formId,
}: {
  id: number;
  formId?: string;
}) {
  const [fileName, setFileName] = useState('');

  async function upload(data: FormData): Promise<FormActionResult> {
    const response = await fetch('/api/admin/products/' + id + '/images', {
      method: 'POST',
      body: data,
    });
    if (!response.ok) {
      const result: FormActionResult = await response.json().catch(() => ({}));
      return {
        ...result,
        error: result.error ?? 'Не удалось загрузить фото. Повторите попытку.',
      };
    }
    setFileName('');
    return { message: 'Фото добавлено в черновик.' };
  }

  return (
    <ActionForm
      id={formId}
      action={upload}
      validate={() => officeImageFormSchema}
      submit="Добавить фото"
      pendingLabel="Загружаем…"
      icon={<ImagePlus size={20} aria-hidden />}
      secondary
      protectChanges
      resetOnSuccess
    >
      <ImageField fileName={fileName} onSelect={setFileName} />
      <Field
        name="alt"
        label="Описание фото"
        maxLength={250}
        hint="До 250 символов."
      />
    </ActionForm>
  );
}
