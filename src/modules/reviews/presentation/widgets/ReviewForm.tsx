'use client';

import { useReviewForm } from '../hooks/useReviewForm';
import { ConsentField } from '@/modules/legal-documents/presentation/components/ConsentField';
import { FormFeedback } from '@/shared/presentation/components/forms/FormFeedback';
import { FormField } from '@/shared/presentation/components/forms/FormField';
import { FormResult } from '@/shared/presentation/components/forms/FormResult';
import { SubmitButton } from '@/shared/presentation/components/forms/SubmitButton';
import { accountSections } from '@/shared/presentation/data/account-sections';
import { imageMimeTypes } from '@/shared/domain/media/image';
import { ImagePlus } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { ReviewPublicationFields } from '../components/ReviewPublicationFields';

import type { ReviewSource } from '../../domain/review-source';
import reviewInviteStyles from '../styles/review-invite.module.css';

export function ReviewForm({
  source,
  name,
  surname,
  patronymic,
  email,
  avatarPath = null,
  loginHref,
  publicationDocumentId: initialPublicationDocumentId,
  showHeading = true,
}: {
  source: ReviewSource;
  name: string;
  surname?: string | null;
  patronymic?: string | null;
  email: string;
  avatarPath?: string | null;
  loginHref?: string;
  publicationDocumentId: number | null;
  showHeading?: boolean;
}) {
  const fullName = surname
    ? [surname, name, patronymic].filter(Boolean).join(' ')
    : '';
  const {
    form,
    register,
    nameInput,
    avatar,
    profileAvatar,
    photoInput,
    errors,
    validationMessage,
    submitted,
    submissionError,
    isSubmitting,
    consentVersionId,
    consentStatus,
    publicationDocumentId,
    retryConsent,
    resultHeading,
    submit,
  } = useReviewForm(
    source,
    { name, email, fullName, avatarPath },
    initialPublicationDocumentId
  );
  const accountReview = 'requestId' in source;
  return submitted ? (
    <FormResult
      title="Отзыв отправлен"
      heading="h1"
      headingRef={resultHeading}
      announce
    >
      <p>Спасибо за отзыв. Мы передали его на модерацию.</p>
      <Link
        className="button wide"
        href={accountReview ? accountSections.reviews.href : '/'}
        referrerPolicy="no-referrer"
      >
        {accountReview ? 'К моим отзывам' : 'Вернуться на сайт'}
      </Link>
      {accountReview && (
        <Link className="text-button" href="/">
          Вернуться на сайт
        </Link>
      )}
    </FormResult>
  ) : (
    <>
      {showHeading && (
        <>
          <h1>
            {accountReview ? 'Оставить отзыв' : 'Поделитесь впечатлениями'}
          </h1>
          <p className="muted">
            Расскажите о выборе септика, монтаже или обслуживании.
          </p>
        </>
      )}
      {loginHref && (
        <p>
          <Link
            className="text-button"
            href={loginHref}
            referrerPolicy="no-referrer"
          >
            Войти, чтобы связать отзыв с аккаунтом
          </Link>
        </p>
      )}
      <form
        ref={form}
        className="request-form"
        noValidate
        aria-busy={isSubmitting}
        onSubmit={submit}
      >
        <FormFeedback message={validationMessage} />
        {submissionError && (
          <p className="field-error" role="alert">
            {submissionError}
          </p>
        )}
        <fieldset className="request-fields" disabled={isSubmitting}>
          <FormField
            id="review-name"
            label="Имя в отзыве *"
            error={errors.name?.message}
          >
            <input
              id="review-name"
              {...nameInput}
              maxLength={100}
              required
              autoComplete="given-name"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'review-name-error' : undefined}
            />
          </FormField>
          <FormField
            id="review-publication-full-name"
            label="Фамилия, имя и отчество при наличии *"
            error={errors.publication?.fullName?.message}
          >
            <input
              id="review-publication-full-name"
              autoComplete="name"
              required
              maxLength={150}
              aria-invalid={Boolean(errors.publication?.fullName)}
              aria-describedby={
                errors.publication?.fullName
                  ? 'review-publication-full-name-error'
                  : undefined
              }
              {...register('publication.fullName')}
            />
          </FormField>
          <FormField
            id="review-publication-email"
            label="Почта для связи *"
            error={errors.publication?.email?.message}
          >
            <input
              id="review-publication-email"
              type="email"
              autoComplete="email"
              spellCheck={false}
              required
              maxLength={254}
              aria-invalid={Boolean(errors.publication?.email)}
              aria-describedby={
                errors.publication?.email
                  ? 'review-publication-contact review-publication-email-error'
                  : 'review-publication-contact'
              }
              {...register('publication.email')}
            />
            <p className="caption" id="review-publication-contact">
              ФИО и почта используются для подтверждения согласия.
            </p>
          </FormField>
          {profileAvatar ? (
            <div className={reviewInviteStyles.avatarUpload}>
              <Image
                src={profileAvatar}
                alt="Фото из вашего профиля"
                width={64}
                height={64}
                unoptimized
              />
              <p className="caption">
                К отзыву будет прикреплено фото из профиля.
              </p>
            </div>
          ) : (
            <FormField
              id="review-avatar"
              label="Ваше фото *"
              error={errors.avatar?.message}
              errorRole="alert"
            >
              <span className="caption" id="avatar-help">
                JPG, PNG или WebP, до 2 МБ.
              </span>
              <div className={reviewInviteStyles.avatarUpload}>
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
                <div
                  className={
                    accountReview ? reviewInviteStyles.avatarPicker : undefined
                  }
                >
                  <input
                    id="review-avatar"
                    {...photoInput}
                    type="file"
                    required
                    accept={imageMimeTypes.join(',')}
                    aria-invalid={Boolean(errors.avatar)}
                    aria-describedby={
                      errors.avatar
                        ? 'avatar-help review-avatar-error'
                        : 'avatar-help'
                    }
                  />
                  {accountReview && (
                    <span className="button secondary" aria-hidden="true">
                      {avatar ? 'Заменить фото' : 'Выбрать фото'}
                    </span>
                  )}
                </div>
              </div>
            </FormField>
          )}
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
              maxLength={400}
              aria-describedby={
                errors.text
                  ? 'review-text-help review-text-error'
                  : 'review-text-help'
              }
            />
            <span id="review-text-help" className="caption">
              До 400 символов
            </span>
          </FormField>
          <ConsentField
            purpose="для рассмотрения отзыва"
            {...register('consent')}
            loadStatus={consentStatus}
            onRetry={retryConsent}
            error={errors.consent?.message}
          />
          <ReviewPublicationFields
            register={register}
            consentError={errors.publicationConsent?.message}
            documentId={publicationDocumentId}
          />
          <SubmitButton
            submitting={isSubmitting}
            disabled={
              consentVersionId === null || publicationDocumentId === null
            }
          >
            Отправить отзыв
          </SubmitButton>
        </fieldset>
      </form>
    </>
  );
}
