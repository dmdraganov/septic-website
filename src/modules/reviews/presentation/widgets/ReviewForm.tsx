'use client';

import { ModelSelect } from '@/modules/products/presentation/ui/components/ModelSelect';
import { useReviewForm } from '../hooks/useReviewForm';
import { ConsentField } from '@/modules/legal-documents/presentation/components/ConsentField';
import { FormFeedback } from '@/shared/presentation/components/forms/FormFeedback';
import { FormField } from '@/shared/presentation/components/forms/FormField';
import { FormResult } from '@/shared/presentation/components/forms/FormResult';
import { SubmitButton } from '@/shared/presentation/components/forms/SubmitButton';
import { ImagePlus } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

export function ReviewForm() {
  const {
    register,
    nameInput,
    avatar,
    photoInput,
    errors,
    validationMessage,
    status,
    isSubmitting,
    resultHeading,
    submit,
  } = useReviewForm();
  return status === 'success' ? (
    <FormResult
      title="Отзыв отправлен"
      heading="h1"
      headingRef={resultHeading}
      announce
    >
      <p>Спасибо за отзыв. Мы проверим его перед публикацией.</p>
      <Link className="button wide" href="/" referrerPolicy="no-referrer">
        Вернуться на сайт
      </Link>
    </FormResult>
  ) : (
    <>
      <h1>Поделитесь впечатлениями</h1>
      <p className="muted">
        Расскажите о выборе септика, монтаже или обслуживании.
      </p>
      <form
        className="request-form"
        noValidate
        aria-busy={isSubmitting}
        onSubmit={submit}
      >
        <FormFeedback message={validationMessage} />
        <fieldset className="request-fields" disabled={isSubmitting}>
          <FormField
            id="review-name"
            label="Ваше имя *"
            error={errors.name?.message}
          >
            <input
              id="review-name"
              {...nameInput}
              required
              autoComplete="given-name"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'review-name-error' : undefined}
            />
          </FormField>
          <FormField
            id="review-avatar"
            label="Ваше фото *"
            error={errors.avatar?.message}
            errorRole="alert"
          >
            <span className="caption" id="avatar-help">
              JPG, PNG или WebP, до 2 МБ.
            </span>
            <div className="avatar-upload">
              {avatar ? (
                <Image
                  sizes="64px"
                  src={avatar}
                  alt="Выбранное фото автора"
                  width={64}
                  height={64}
                />
              ) : (
                <ImagePlus aria-hidden="true" />
              )}
              <input
                id="review-avatar"
                {...photoInput}
                type="file"
                required
                accept="image/jpeg,image/png,image/webp"
                aria-invalid={Boolean(errors.avatar)}
                aria-describedby={
                  errors.avatar
                    ? 'avatar-help review-avatar-error'
                    : 'avatar-help'
                }
              />
            </div>
          </FormField>
          <FormField id="review-model" label="Модель">
            <ModelSelect
              id="review-model"
              {...register('model')}
              autoComplete="off"
              emptyLabel="Без привязки к модели"
            />
          </FormField>
          <FormField
            id="review-text"
            label="Ваш отзыв *"
            error={errors.text?.message}
          >
            <textarea
              id="review-text"
              {...register('text')}
              required
              rows={6}
              placeholder="Например, что помогло вам выбрать септик…"
              autoComplete="off"
              aria-invalid={Boolean(errors.text)}
              aria-describedby={errors.text ? 'review-text-error' : undefined}
            />
          </FormField>
          <ConsentField
            {...register('consent')}
            error={errors.consent?.message}
          />
          <SubmitButton submitting={isSubmitting}>Отправить отзыв</SubmitButton>
        </fieldset>
      </form>
    </>
  );
}
