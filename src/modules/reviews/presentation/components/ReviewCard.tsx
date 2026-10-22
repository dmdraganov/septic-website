'use client';

import { availableProducts } from '@/modules/products/presentation/data/products';
import { type Review } from '../model/review';
import { ReviewAvatar } from './ReviewAvatar';
import { ReviewDate } from './ReviewDate';
import { Modal } from '@/shared/presentation/components/Modal';
import Link from 'next/link';
import { useLayoutEffect, useRef, useState } from 'react';

export function ReviewCard({ review }: { review: Review }) {
  const [open, setOpen] = useState(false);
  const [truncated, setTruncated] = useState(false);
  const textRef = useRef<HTMLParagraphElement>(null);
  const model = availableProducts.find(
    (product) => product.slug === review.productSlug
  );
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
              {model ? (
                <Link className="review-model" href={`/products/${model.slug}`}>
                  {model.name}
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </header>
      <p ref={textRef} className="review-card-text">
        {review.text}
      </p>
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
            {model ? <p className="caption">{model.name}</p> : null}
          </div>
        </div>
        <p className="review-full-text">{review.text}</p>
      </Modal>
    </article>
  );
}
