'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import styles from './card-carousel.module.css';

function cardStep(track: HTMLElement, gap: number) {
  const card = track.firstElementChild;
  return card ? card.getBoundingClientRect().width + gap : 1;
}

export function CardCarousel({
  items,
  titleId,
  labels,
  trackClassName,
  controlsClassName,
  groupStep = false,
}: {
  items: { key: number | string; content: ReactNode }[];
  titleId: string;
  labels: {
    navigation: string;
    counter: string;
    slide: string;
    previous: string;
    next: string;
  };
  trackClassName: string;
  controlsClassName?: string;
  groupStep?: boolean;
}) {
  const trackId = useId();
  const hintId = useId();
  const trackRef = useRef<HTMLDivElement>(null);
  const targetIndex = useRef(0);
  const length = items.length;
  const [range, setRange] = useState({ first: 0, count: length });
  const last = Math.min(range.first + range.count, length);
  const canScroll = length > range.count;

  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const readRange = () => {
      const style = getComputedStyle(track);
      const gap = parseFloat(style.columnGap) || 0;
      const width =
        track.clientWidth -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight);
      const step = cardStep(track, gap);
      const count = Math.min(
        length,
        Math.max(1, Math.floor((width + gap + 1) / step))
      );
      const first = Math.min(
        length - count,
        Math.max(0, Math.round(track.scrollLeft / step))
      );
      return { first, count };
    };
    const updateRange = () => {
      const { first, count } = readRange();
      const focused = document.activeElement?.closest('[data-carousel-slide]');
      if (focused?.parentElement === track) {
        const index = Number(focused.getAttribute('data-carousel-slide'));
        if (index < first || index >= first + count)
          track.focus({ preventScroll: true });
      }
      setRange((previous) =>
        previous.first === first && previous.count === count
          ? previous
          : { first, count }
      );
    };
    const syncTarget = () => {
      targetIndex.current = readRange().first;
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
  }, [length]);

  const scrollToCard = (index: number) => {
    const track = trackRef.current;
    if (!track) return;
    const next = Math.max(0, Math.min(index, length - range.count));
    targetIndex.current = next;
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    track.scrollTo({
      left: next * cardStep(track, gap),
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    });
  };
  const step = groupStep ? range.count : 1;

  return (
    <>
      {canScroll ? (
        <div className={controlsClassName}>
          <div
            className={styles.navigation}
            role="group"
            aria-label={labels.navigation}
          >
            <span className={styles.counter} role="status" aria-atomic="true">
              <span className="sr-only">{labels.counter} </span>
              {range.count === 1 ? last : `${range.first + 1}–${last}`} из{' '}
              {length}
            </span>
            <button
              type="button"
              className={`icon-button ${styles.arrow}`}
              aria-label={labels.previous}
              aria-controls={trackId}
              aria-disabled={range.first === 0}
              onClick={() => {
                if (range.first > 0) scrollToCard(targetIndex.current - step);
              }}
            >
              <ChevronLeft aria-hidden="true" />
            </button>
            <button
              type="button"
              className={`icon-button ${styles.arrow}`}
              aria-label={labels.next}
              aria-controls={trackId}
              aria-disabled={last === length}
              onClick={() => {
                if (last < length) scrollToCard(targetIndex.current + step);
              }}
            >
              <ChevronRight aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}
      <p id={hintId} className="sr-only">
        Листайте карточки стрелками влево и вправо. Home — первая карточка, End
        — последняя.
      </p>
      <div
        ref={trackRef}
        id={trackId}
        className={`${styles.track} ${trackClassName}`}
        role="group"
        aria-roledescription={canScroll ? 'слайдер' : undefined}
        aria-labelledby={titleId}
        aria-describedby={canScroll ? hintId : undefined}
        data-carousel-overflow={canScroll || undefined}
        tabIndex={canScroll ? 0 : undefined}
        onKeyDown={(event) => {
          if (!canScroll || event.target !== event.currentTarget) return;
          switch (event.key) {
            case 'ArrowLeft':
              scrollToCard(targetIndex.current - 1);
              break;
            case 'ArrowRight':
              scrollToCard(targetIndex.current + 1);
              break;
            case 'Home':
              scrollToCard(0);
              break;
            case 'End':
              scrollToCard(length);
              break;
            default:
              return;
          }
          event.preventDefault();
        }}
      >
        {items.map(({ key, content }, index) => (
          <div
            key={key}
            className={styles.slide}
            data-carousel-slide={index}
            role={canScroll ? 'group' : undefined}
            aria-label={
              canScroll
                ? `${labels.slide} ${index + 1} из ${length}`
                : undefined
            }
            inert={canScroll && (index < range.first || index >= last)}
          >
            {content}
          </div>
        ))}
      </div>
    </>
  );
}
