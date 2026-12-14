import Link from 'next/link';
import { reviewPublicationDocumentHref } from '@/modules/legal-documents/domain/legal-document-kind';
import type { useReviewForm } from '../hooks/useReviewForm';

export function ReviewPublicationFields({
  register,
  consentError,
  documentId,
}: {
  register: ReturnType<typeof useReviewForm>['register'];
  consentError?: string;
  documentId: number | null;
}) {
  return (
    <div className="consent-field">
      <label className="consent-control">
        <input
          type="checkbox"
          required
          disabled={documentId === null}
          aria-invalid={Boolean(consentError)}
          aria-describedby={
            consentError
              ? 'review-publication-scope review-publication-error'
              : 'review-publication-scope'
          }
          {...register('publicationConsent')}
        />
        <span>Разрешаю опубликовать отзыв с указанным именем и фото *</span>
      </label>
      {consentError ? (
        <span
          className="field-error"
          id="review-publication-error"
          role="alert"
        >
          {consentError}
        </span>
      ) : null}
      <p className="caption" id="review-publication-scope">
        На сайте будут видны текст отзыва, имя, фото, дата и модель, если она
        указана в заявке.{' '}
        <Link
          href={reviewPublicationDocumentHref(documentId)}
          target="_blank"
          rel="noopener noreferrer"
        >
          Согласие на публикацию отзыва
        </Link>
      </p>
      {documentId === null ? (
        <p className="field-error" role="status">
          Согласие на публикацию отзыва временно недоступно.
        </p>
      ) : null}
    </div>
  );
}
