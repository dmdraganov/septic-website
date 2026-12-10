'use client';

import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useId, type KeyboardEvent } from 'react';
import Lightbox, {
  useController,
  useLightboxState,
  useMotionPreference,
} from 'yet-another-react-lightbox';
import Zoom from 'yet-another-react-lightbox/plugins/zoom';
import 'yet-another-react-lightbox/styles.css';
import galleryStyles from '../styles/gallery.module.css';

const galleryPlugins = [Zoom];

function keepFocusInLightbox(event: KeyboardEvent<HTMLDivElement>) {
  if (event.key !== 'Tab') return;

  const buttons = Array.from(
    event.currentTarget.querySelectorAll<HTMLButtonElement>(
      'button:not(:disabled):not([tabindex="-1"])'
    )
  ).filter(
    (button) =>
      button.getClientRects().length &&
      getComputedStyle(button).visibility === 'visible'
  );
  const first = buttons[0];
  const last = buttons.at(-1);
  const active = event.currentTarget.ownerDocument.activeElement;

  const wrap = event.shiftKey
    ? active === first || !buttons.some((button) => button === active)
    : active === last;
  if (wrap) {
    event.preventDefault();
    (event.shiftKey ? last : first)?.focus();
  }
}

function GalleryNavigation() {
  const { currentIndex, slides } = useLightboxState();
  const { prev, next } = useController();

  return (
    <div className={galleryStyles.productLightboxNavigation}>
      <button
        type="button"
        className="yarl__button"
        aria-label="Предыдущая фотография"
        onClick={() => prev()}
      >
        <ChevronLeft size={20} aria-hidden="true" />
      </button>
      <span className={galleryStyles.productLightboxCount} aria-hidden="true">
        {currentIndex + 1} из {slides.length}
      </span>
      <button
        type="button"
        className="yarl__button"
        aria-label="Следующая фотография"
        onClick={() => next()}
      >
        <ChevronRight size={20} aria-hidden="true" />
      </button>
    </div>
  );
}

export function ProductLightbox({
  name,
  open,
  close,
  photos,
  selected,
  onSelect,
}: {
  name: string;
  open: boolean;
  close: () => void;
  photos: { src: string; alt: string }[];
  selected: number;
  onSelect: (index: number) => void;
}) {
  const reduceMotion = useMotionPreference();
  const titleId = useId();
  const hasMultiplePhotos = photos.length > 1;
  return (
    <Lightbox
      className={
        hasMultiplePhotos
          ? `${galleryStyles.productLightbox} ${galleryStyles.productLightboxMultiple}`
          : galleryStyles.productLightbox
      }
      open={open}
      close={close}
      index={selected}
      slides={photos}
      plugins={galleryPlugins}
      zoom={{
        maxZoomPixelRatio: 2,
        zoomInMultiplier: 1.5,
        scrollToZoom: true,
      }}
      toolbar={{
        buttons: [
          <h2 key="title" className="sr-only" id={titleId}>
            Фотографии {name}
          </h2>,
          'zoom',
          'close',
        ],
      }}
      carousel={{
        padding: 8,
        imageFit: 'contain',
        finite: !hasMultiplePhotos,
      }}
      animation={
        reduceMotion
          ? { fade: 0, navigation: 0, swipe: 0, zoom: 0 }
          : { fade: 200, navigation: 200, zoom: 200 }
      }
      portal={{
        container: {
          'aria-labelledby': titleId,
          onKeyDown: keepFocusInLightbox,
        },
      }}
      on={{ view: ({ index }) => onSelect(index) }}
      controller={{ closeOnBackdropClick: true }}
      labels={{
        Lightbox: `Фотографии ${name}`,
        'Photo gallery': 'Галерея фотографий',
        Carousel: 'Карусель',
        Slide: 'Фотография',
        '{index} of {total}': '{index} из {total}',
        Close: 'Закрыть галерею',
        'Zoom in': 'Увеличить фото',
        'Zoom out': 'Уменьшить фото',
      }}
      render={{
        iconClose: () => <X size={20} aria-hidden="true" />,
        iconZoomIn: () => <ZoomIn size={20} aria-hidden="true" />,
        iconZoomOut: () => <ZoomOut size={20} aria-hidden="true" />,
        buttonPrev: () => null,
        buttonNext: () => null,
        controls: hasMultiplePhotos ? () => <GalleryNavigation /> : undefined,
      }}
    />
  );
}
