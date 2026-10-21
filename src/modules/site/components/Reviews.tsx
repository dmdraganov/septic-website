'use client';

import Image from 'next/image';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { publishedReviews, type Review } from '../data/reviews';
import { availableProducts } from '../data/site';
import { Modal } from './Modal';

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

function ReviewAvatar({
  review,
  lazy = false,
}: {
  review: Review;
  lazy?: boolean;
}) {
  return (
    <Image
      sizes="48px"
      className="review-avatar"
      src={review.avatar}
      alt={`Фото автора: ${review.author}`}
      width={48}
      height={48}
      loading={lazy ? 'lazy' : undefined}
    />
  );
}

function ReviewDate({ date }: { date: string }) {
  return (
    <time className="caption" dateTime={date}>
      {dateFormatter.format(new Date(date))}
    </time>
  );
}

function ReviewCard({ review }: { review: Review }) {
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

function ReviewsCarousel({
  reviews,
  productSlug,
}: {
  reviews: Review[];
  productSlug?: string;
}) {
  const trackId = useId();
  const titleId = useId();
  const hintId = useId();
  const trackRef = useRef<HTMLDivElement>(null);
  const targetIndex = useRef(0);
  const [range, setRange] = useState({ first: 0, count: 1 });
  const model = availableProducts.find(
    (product) => product.slug === productSlug
  );
  const last = Math.min(range.first + range.count, reviews.length);
  const canScroll = reviews.length > range.count;

  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const updateRange = () => {
      const card = track.firstElementChild as HTMLElement | null;
      if (!card) return;
      const style = getComputedStyle(track);
      const gap = parseFloat(style.columnGap);
      const width =
        track.clientWidth -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight);
      const step = card.offsetWidth + gap;
      const count = Math.min(
        reviews.length,
        Math.max(1, Math.floor((width + gap + 1) / step))
      );
      const first = Math.min(
        reviews.length - count,
        Math.max(0, Math.round(track.scrollLeft / step))
      );
      setRange((previous) =>
        previous.first === first && previous.count === count
          ? previous
          : { first, count }
      );
    };
    const syncTarget = () => {
      const card = track.firstElementChild as HTMLElement | null;
      if (card)
        targetIndex.current = Math.round(
          track.scrollLeft /
            (card.offsetWidth + parseFloat(getComputedStyle(track).columnGap))
        );
    };
    updateRange();
    const observer = new ResizeObserver(() => {
      updateRange();
      syncTarget();
    });
    observer.observe(track);
    track.addEventListener('scroll', updateRange, { passive: true });
    track.addEventListener('scrollend', syncTarget);
    return () => {
      observer.disconnect();
      track.removeEventListener('scroll', updateRange);
      track.removeEventListener('scrollend', syncTarget);
    };
  }, [reviews.length]);

  const scrollToReview = (index: number) => {
    const track = trackRef.current;
    if (!track) return;
    const card = track.firstElementChild as HTMLElement | null;
    if (!card) return;
    const next = Math.max(0, Math.min(index, reviews.length - range.count));
    targetIndex.current = next;
    track.scrollTo({
      left:
        next *
        (card.offsetWidth + parseFloat(getComputedStyle(track).columnGap)),
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    });
  };

  return (
    <section
      className="section white-section reviews-section"
      id="reviews"
      aria-labelledby={titleId}
    >
      <div className="container">
        <div className="reviews-heading">
          <h2 id={titleId}>
            {model ? `Отзывы о модели ${model.name}` : 'Отзывы клиентов'}
          </h2>
          {canScroll ? (
            <div
              className="reviews-navigation"
              role="group"
              aria-label="Навигация по отзывам"
            >
              <span
                className="reviews-counter"
                role="status"
                aria-live="polite"
                aria-atomic="true"
              >
                <span className="sr-only">Отзывы </span>
                {range.count === 1
                  ? last
                  : `${range.first + 1}–${last}`} из {reviews.length}
              </span>
              <button
                className="icon-button reviews-arrow"
                aria-label="Предыдущие отзывы"
                aria-controls={trackId}
                aria-disabled={range.first === 0}
                onClick={() => {
                  if (range.first > 0)
                    scrollToReview(targetIndex.current - range.count);
                }}
              >
                <ChevronLeft aria-hidden="true" />
              </button>
              <button
                className="icon-button reviews-arrow"
                aria-label="Следующие отзывы"
                aria-controls={trackId}
                aria-disabled={last === reviews.length}
                onClick={() => {
                  if (last < reviews.length)
                    scrollToReview(targetIndex.current + range.count);
                }}
              >
                <ChevronRight aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </div>
        <p id={hintId} className="sr-only">
          Листайте отзывы стрелками влево и вправо. Home — первый отзыв, End —
          последний.
        </p>
        <div
          ref={trackRef}
          id={trackId}
          className="reviews-track"
          role="group"
          aria-roledescription={canScroll ? 'слайдер' : undefined}
          aria-labelledby={titleId}
          aria-describedby={canScroll ? hintId : undefined}
          tabIndex={canScroll ? 0 : undefined}
          onKeyDown={(event) => {
            if (event.target !== event.currentTarget) return;
            switch (event.key) {
              case 'ArrowLeft':
                scrollToReview(targetIndex.current - 1);
                break;
              case 'ArrowRight':
                scrollToReview(targetIndex.current + 1);
                break;
              case 'Home':
                scrollToReview(0);
                break;
              case 'End':
                scrollToReview(reviews.length);
                break;
              default:
                return;
            }
            event.preventDefault();
          }}
        >
          {reviews.map((review, index) => (
            <div
              key={review.id}
              className="review-slide"
              role="group"
              aria-label={`Отзыв ${index + 1} из ${reviews.length}`}
              inert={index < range.first || index >= last}
            >
              <ReviewCard review={review} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function ReviewsSection({ productSlug }: { productSlug?: string }) {
  const visibleReviews = productSlug
    ? publishedReviews.filter((review) => review.productSlug === productSlug)
    : publishedReviews;
  if (!visibleReviews.length) return null;
  return (
    <ReviewsCarousel
      key={productSlug ?? 'all'}
      reviews={visibleReviews}
      productSlug={productSlug}
    />
  );
}
