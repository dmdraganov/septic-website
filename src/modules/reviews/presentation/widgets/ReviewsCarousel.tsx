'use client';

import { useCatalog } from '@/modules/products/presentation/ui/hooks/useCatalog';
import { type Review } from '../model/review';
import { ReviewCard } from '../components/ReviewCard';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useId, useLayoutEffect, useRef, useState } from 'react';

export function ReviewsCarousel({
  reviews,
  productSlug,
}: {
  reviews: Review[];
  productSlug?: string;
}) {
  const products = useCatalog();
  const trackId = useId();
  const titleId = useId();
  const hintId = useId();
  const trackRef = useRef<HTMLDivElement>(null);
  const targetIndex = useRef(0);
  const [range, setRange] = useState({ first: 0, count: 1 });
  const model = products.find((product) => product.slug === productSlug);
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
              <ReviewCard
                review={review}
                model={products.find(
                  (product) => product.slug === review.productSlug
                )}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
