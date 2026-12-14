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

function measureTrack(track: HTMLDivElement, card: Element) {
  const style = getComputedStyle(track);
  const gap = parseFloat(style.columnGap);
  const fullWidth =
    track.clientWidth -
    parseFloat(style.paddingLeft) -
    parseFloat(style.paddingRight);
  return {
    step: card.getBoundingClientRect().width + gap,
    widthWithGap: fullWidth + gap,
    maxScroll: track.scrollWidth - track.clientWidth,
  };
}

export function CardCarousel({
  items,
  titleId,
  labels,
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
}) {
  const trackId = useId();
  const hintId = useId();
  const trackRef = useRef<HTMLDivElement>(null);
  const targetIndex = useRef<number | null>(null);
  const geometry = useRef<ReturnType<typeof measureTrack> | null>(null);
  const length = items.length;
  const [range, setRange] = useState({
    first: 0,
    end: length,
    canScroll: false,
    atStart: true,
    atEnd: false,
  });
  const [counter, setCounter] = useState<{ first: number; end: number } | null>(
    null
  );
  const { first, canScroll, atStart, atEnd } = range;
  const end = Math.min(range.end, length);

  useLayoutEffect(() => {
    const track = trackRef.current;
    const card = track?.firstElementChild;
    if (!track || !card) return;

    const updateRange = () => {
      if (!geometry.current) return;
      const { step, widthWithGap, maxScroll } = geometry.current;
      // Scroll widths are rounded by the browser; card widths can be fractional.
      const left = Math.max(0, Math.min(track.scrollLeft, maxScroll));
      const first = Math.max(0, Math.ceil((left - 1) / step));
      const end = Math.min(
        length,
        Math.floor((left + widthWithGap + 1) / step)
      );
      const capacity = Math.min(length, Math.floor((widthWithGap + 1) / step));
      // Keep the last complete view in the counter while cards cross the edges.
      if (end - first === capacity) {
        setCounter((previous) =>
          previous?.first === first && previous.end === end
            ? previous
            : { first, end }
        );
      }
      const focused = document.activeElement?.closest('[data-carousel-slide]');
      if (focused?.parentElement === track) {
        const index = Number(focused.getAttribute('data-carousel-slide'));
        if (index < first || index >= end) track.focus({ preventScroll: true });
      }
      const next = {
        first,
        end,
        canScroll: maxScroll > 1,
        atStart: left <= 1,
        atEnd: maxScroll - left <= 1,
      };
      setRange((previous) =>
        previous.first === next.first &&
        previous.end === next.end &&
        previous.canScroll === next.canScroll &&
        previous.atStart === next.atStart &&
        previous.atEnd === next.atEnd
          ? previous
          : next
      );
    };
    const clearTarget = () => {
      targetIndex.current = null;
    };
    const updateGeometry = () => {
      const next = measureTrack(track, card);
      if (
        geometry.current?.step !== next.step ||
        geometry.current.widthWithGap !== next.widthWithGap ||
        geometry.current.maxScroll !== next.maxScroll
      ) {
        clearTarget();
      }
      geometry.current = next;
      updateRange();
    };

    updateGeometry();
    const observer = new ResizeObserver(updateGeometry);
    observer.observe(track);
    observer.observe(card);
    track.addEventListener('scroll', updateRange, { passive: true });
    track.addEventListener('scrollend', clearTarget);
    track.addEventListener('pointerdown', clearTarget);
    track.addEventListener('wheel', clearTarget, { passive: true });
    return () => {
      observer.disconnect();
      track.removeEventListener('scroll', updateRange);
      track.removeEventListener('scrollend', clearTarget);
      track.removeEventListener('pointerdown', clearTarget);
      track.removeEventListener('wheel', clearTarget);
    };
  }, [length]);

  const navigate = (direction: -1 | 1 | 'start' | 'end') => {
    const track = trackRef.current;
    if (!track || !geometry.current) return;
    const { step, widthWithGap, maxScroll } = geometry.current;
    const lastStart = length - Math.floor((widthWithGap + 1) / step);
    const current = targetIndex.current ?? Math.round(track.scrollLeft / step);
    const next =
      direction === 'start'
        ? 0
        : direction === 'end'
          ? lastStart
          : Math.max(0, Math.min(current + direction, lastStart));
    const left = Math.min(next * step, maxScroll);
    if (Math.abs(track.scrollLeft - left) <= 1 && targetIndex.current === null)
      return;
    targetIndex.current = next;
    track.scrollTo({
      left,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    });
  };

  if (!length) return null;

  const counterLabel =
    counter &&
    (counter.end === counter.first + 1
      ? counter.end
      : `${counter.first + 1}–${counter.end}`);

  return (
    <div className={styles.carousel}>
      {length > 1 ? (
        <div
          className={styles.navigation}
          role="group"
          aria-label={labels.navigation}
        >
          <span className={styles.counter} role="status" aria-atomic="true">
            <span className="sr-only">{labels.counter} </span>
            {counterLabel ?? (
              <>
                1<span className={styles.initialTwo}>–2</span>
                <span className={styles.initialThree}>–3</span>
              </>
            )}{' '}
            из {length}
          </span>
          <button
            type="button"
            className={`icon-button ${styles.arrow}`}
            aria-label={labels.previous}
            aria-controls={trackId}
            aria-disabled={atStart}
            onClick={() => {
              if (!atStart) navigate(-1);
            }}
          >
            <ChevronLeft aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`icon-button ${styles.arrow}`}
            aria-label={labels.next}
            aria-controls={trackId}
            aria-disabled={atEnd}
            onClick={() => {
              if (!atEnd) navigate(1);
            }}
          >
            <ChevronRight aria-hidden="true" />
          </button>
        </div>
      ) : null}
      {canScroll ? (
        <p id={hintId} className="sr-only">
          Листайте карточки стрелками влево и вправо. Home — первая карточка,
          End — последняя.
        </p>
      ) : null}
      <div
        ref={trackRef}
        id={trackId}
        className={styles.track}
        role="group"
        aria-roledescription={canScroll ? 'слайдер' : undefined}
        aria-labelledby={titleId}
        aria-describedby={canScroll ? hintId : undefined}
        tabIndex={canScroll ? 0 : undefined}
        onKeyDown={(event) => {
          if (!canScroll || event.target !== event.currentTarget) return;
          switch (event.key) {
            case 'ArrowLeft':
              navigate(-1);
              break;
            case 'ArrowRight':
              navigate(1);
              break;
            case 'Home':
              navigate('start');
              break;
            case 'End':
              navigate('end');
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
            inert={canScroll && (index < first || index >= end)}
          >
            {content}
          </div>
        ))}
      </div>
    </div>
  );
}
