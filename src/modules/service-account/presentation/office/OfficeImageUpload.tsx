'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ImagePlus } from 'lucide-react';
import { Field } from './OfficeForm';

export function OfficeImageUpload({ id }: { id: number }) {
  const router = useRouter();
  const [status, setStatus] = useState({
    pending: false,
    error: '',
    message: '',
  });
  return (
    <form
      className="office-form"
      aria-busy={status.pending}
      onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        setStatus({ pending: true, error: '', message: '' });
        try {
          const response = await fetch(
            '/api/admin/products/' + id + '/images',
            { method: 'POST', body: data }
          );
          if (!response.ok) {
            const data = await response.json();
            throw new Error(data.error ?? 'Повторите загрузку фотографии.');
          }
          form.reset();
          setStatus({
            pending: false,
            error: '',
            message: 'Фото добавлено в черновик.',
          });
          router.refresh();
        } catch (error) {
          setStatus({
            pending: false,
            error:
              error instanceof Error
                ? error.message
                : 'Повторите загрузку фотографии.',
            message: '',
          });
        }
      }}
    >
      <fieldset disabled={status.pending}>
        <label className="office-field">
          <span>Фотография *</span>
          <input
            type="file"
            name="file"
            accept="image/jpeg,image/png,image/webp"
            required
          />
          <small>JPEG, PNG или WebP до 10 МиБ.</small>
        </label>
        <Field name="alt" label="Описание для посетителей" maxLength={250} />
        <button className="office-button office-secondary">
          <ImagePlus size={19} aria-hidden />
          {status.pending ? 'Загружаем…' : 'Добавить фото'}
        </button>
      </fieldset>
      {status.error && (
        <p role="alert" className="office-alert">
          {status.error}
        </p>
      )}
      {status.message && (
        <p role="status" className="office-message">
          {status.message}
        </p>
      )}
    </form>
  );
}
