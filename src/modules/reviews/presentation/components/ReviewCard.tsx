'use client';

import { type Review } from '../../domain/review';
import { ReviewAvatar } from './ReviewAvatar';
import { ReviewDate } from './ReviewDate';
import { Modal } from '@/shared/presentation/components/Modal';
import Link from 'next/link';
import { reviewPublicationDocumentHref } from '@/modules/legal-documents/domain/legal-document-kind';
import { useLayoutEffect, useRef, useState } from 'react';
import reviewsStyles from '../styles/reviews.module.css';

export function ReviewCard({
  review,
  previewAvatarSrc,
}: {
  review: Review;
  previewAvatarSrc?: string;
}) {
  const {
    productName,
    productSlug,
    publicationConditions,
    publicationDocumentId,
  } = review;
  const [open, setOpen] = useState(false);
  const [truncated, setTruncated] = useState(false);
  const textRef = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const element = textRef.current;
    if (!element) return;
    const updateTruncation = () => {
      setTruncated(element.scrollHeight > element.clientHeight + 1);
    };
    updateTruncation();
    const observer = new ResizeObserver(updateTruncation);
    observer.observe(element);
    return () => observer.disconnect();
  }, [review.text]);

  const publicationNotice =
    publicationConditions || publicationDocumentId ? (
      <p className="caption">
        {publicationConditions}
        {publicationConditions && publicationDocumentId ? ' ' : null}
        {publicationDocumentId ? (
          <Link
            href={reviewPublicationDocumentHref(publicationDocumentId)}
            target="_blank"
            rel="noopener noreferrer"
          >
            Условия публикации
          </Link>
        ) : null}
      </p>
    ) : null;

  return (
    <article
      className={reviewsStyles.reviewCard}
      aria-label={`Отзыв: ${review.author}`}
    >
      <header className={reviewsStyles.reviewCardTop}>
        <div className={reviewsStyles.reviewCardAuthor}>
          <ReviewAvatar review={review} lazy previewSrc={previewAvatarSrc} />
          <div>
            <h3>{review.author}</h3>
            <div className={reviewsStyles.reviewCardMeta}>
              <ReviewDate date={review.date} />
              {productName && productSlug ? (
                <Link
                  className={reviewsStyles.reviewModel}
                  href={`/products/${productSlug}`}
                >
                  {productName}
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </header>
      <p ref={textRef} className={reviewsStyles.reviewCardText}>
        {review.text}
      </p>
      {truncated ? (
        <div className={reviewsStyles.reviewCardActions}>
          <button
            className={`text-button ${reviewsStyles.reviewExpand}`}
            aria-haspopup="dialog"
            aria-label={`Читать отзыв полностью: ${review.author}`}
            onClick={() => setOpen(true)}
          >
            Читать полностью
          </button>
        </div>
      ) : null}
      {publicationNotice}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`Отзыв: ${review.author}`}
        className={reviewsStyles.reviewModal}
      >
        <h2 data-initial-focus tabIndex={-1}>
          Отзыв: {review.author}
        </h2>
        <div className={reviewsStyles.reviewDialogMeta}>
          <ReviewAvatar review={review} previewSrc={previewAvatarSrc} />
          <div>
            <ReviewDate date={review.date} />
            {productName ? <p className="caption">{productName}</p> : null}
          </div>
        </div>
        <p className={reviewsStyles.reviewFullText}>{review.text}</p>
        {publicationNotice}
      </Modal>
    </article>
  );
}
