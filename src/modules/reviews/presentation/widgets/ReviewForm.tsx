'use client';

import { ModelSelect } from '@/modules/products/presentation/components/ModelSelect';
import { useReviewForm } from '../hooks/useReviewForm';
import { ConsentField } from '@/shared/presentation/components/forms/ConsentField';
import { FormFeedback } from '@/shared/presentation/components/forms/FormFeedback';
import { FormField } from '@/shared/presentation/components/forms/FormField';
import { FormResult } from '@/shared/presentation/components/forms/FormResult';
import { SubmitButton } from '@/shared/presentation/components/forms/SubmitButton';
import { ImagePlus } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

export function ReviewForm() {
  const {
    name,
    text,
    model,
    avatar,
    consent,
    consentError,
    errors,
    validationMessage,
    status,
    resultHeading,
    changeText,
    blurText,
    setModel,
    submit,
    changePhoto,
    changeConsent,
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
        className="enquiry-form"
        noValidate
        aria-busy={status === 'submitting'}
        onSubmit={submit}
      >
        <FormFeedback message={validationMessage} />
        <fieldset className="enquiry-fields" disabled={status === 'submitting'}>
          <FormField id="review-name" label="Ваше имя *" error={errors.name}>
            <input
              id="review-name"
              name="review-name"
              required
              value={name}
              onChange={(event) => changeText('name', event.target.value)}
              onBlur={(event) => blurText('name', event.target.value)}
              autoComplete="given-name"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'review-name-error' : undefined}
            />
          </FormField>
          <FormField
            id="review-avatar"
            label="Ваше фото *"
            error={errors.avatar}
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
                name="review-avatar"
                type="file"
                required
                accept="image/jpeg,image/png,image/webp"
                aria-invalid={Boolean(errors.avatar)}
                aria-describedby={
                  errors.avatar
                    ? 'avatar-help review-avatar-error'
                    : 'avatar-help'
                }
                onChange={changePhoto}
              />
            </div>
          </FormField>
          <FormField id="review-model" label="Модель">
            <ModelSelect
              id="review-model"
              name="review-model"
              autoComplete="off"
              value={model}
              onChange={(event) => setModel(event.target.value)}
              emptyLabel="Без привязки к модели"
            />
          </FormField>
          <FormField id="review-text" label="Ваш отзыв *" error={errors.text}>
            <textarea
              id="review-text"
              name="review-text"
              required
              value={text}
              onChange={(event) => changeText('text', event.target.value)}
              onBlur={(event) => blurText('text', event.target.value)}
              rows={6}
              placeholder="Например, что помогло вам выбрать септик…"
              autoComplete="off"
              aria-invalid={Boolean(errors.text)}
              aria-describedby={errors.text ? 'review-text-error' : undefined}
            />
          </FormField>
          <ConsentField
            checked={consent}
            onChange={changeConsent}
            error={consentError}
          />
          <SubmitButton submitting={status === 'submitting'}>
            Отправить отзыв
          </SubmitButton>
        </fieldset>
      </form>
    </>
  );
}
