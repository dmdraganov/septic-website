'use client';

import { type Review } from '../../domain/review';
import { ReviewAvatar } from './ReviewAvatar';
import { ReviewDate } from './ReviewDate';
import { Modal } from '@/shared/presentation/components/Modal';
import Link from 'next/link';
import { useLayoutEffect, useRef, useState } from 'react';

export function ReviewCard({ review }: { review: Review }) {
  const { productName, productSlug } = review;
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

  return (
    <article className="review-card" aria-label={`Отзыв: ${review.author}`}>
      <header className="review-card-top">
        <div className="review-card-author">
          <ReviewAvatar review={review} lazy />
          <div>
            <h3>{review.author}</h3>
            <div className="review-card-meta">
              <ReviewDate date={review.date} />
              {productName && productSlug ? (
                <Link
                  className="review-model"
                  href={`/products/${productSlug}`}
                >
                  {productName}
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </header>
      <p ref={textRef} className="review-card-text">
        {review.text}
      </p>
      {review.publicationConditions && (
        <p className="caption">{review.publicationConditions}</p>
      )}
      {truncated ? (
        <div className="review-card-actions">
          <button
            className="text-button review-expand"
            aria-haspopup="dialog"
            aria-label={`Читать отзыв полностью: ${review.author}`}
            onClick={() => setOpen(true)}
          >
            Читать полностью
          </button>
        </div>
      ) : null}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`Отзыв: ${review.author}`}
        className="review-modal"
      >
        <h2 data-initial-focus tabIndex={-1}>
          Отзыв: {review.author}
        </h2>
        <div className="review-dialog-meta">
          <ReviewAvatar review={review} />
          <div>
            <ReviewDate date={review.date} />
            {productName ? <p className="caption">{productName}</p> : null}
          </div>
        </div>
        <p className="review-full-text">{review.text}</p>
        {review.publicationConditions && (
          <p className="caption">{review.publicationConditions}</p>
        )}
      </Modal>
    </article>
  );
}
