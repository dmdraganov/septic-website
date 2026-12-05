'use client';

import type { Product } from '@/modules/products/infra/models/product';
import { mediaFilename } from '@/shared/domain/media/image';
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react';
import Image from 'next/image';
import { useId, useMemo, useState, type KeyboardEvent } from 'react';
import Lightbox, {
  useController,
  useLightboxState,
  useMotionPreference,
} from 'yet-another-react-lightbox';
import Zoom from 'yet-another-react-lightbox/plugins/zoom';
import 'yet-another-react-lightbox/styles.css';
import galleryStyles from '../styles/gallery.module.css';
import productDetailsStyles from '../styles/product-details.module.css';

const galleryPlugins = [Zoom];

type GalleryPhoto = {
  src: string;
  label: string;
  alt: string;
};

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

function GalleryThumbnails({
  photos,
  selected,
  onSelect,
}: {
  photos: GalleryPhoto[];
  selected: number;
  onSelect: (index: number) => void;
}) {
  return (
    <div
      className={galleryStyles.galleryThumbnails}
      role="group"
      aria-label="Выбрать фотографию"
    >
      {photos.map((photo, index) => (
        <button
          key={photo.src}
          type="button"
          onClick={() => onSelect(index)}
          aria-label={photo.label}
          aria-pressed={selected === index}
        >
          <Image
            sizes="80px"
            src={photo.src}
            unoptimized
            alt=""
            width={160}
            height={120}
          />
        </button>
      ))}
    </div>
  );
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

export function ProductGallery({
  name,
  images,
}: {
  name: string;
  images: Pick<Product['images'][number], 'path' | 'alt'>[];
}) {
  const [selected, setSelected] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const reduceMotion = useMotionPreference();
  const titleId = useId();
  const gallery = useMemo(
    () =>
      images
        .filter(({ path }) =>
          mediaFilename('products', path.replace(/^\/api\/admin/, ''))
        )
        .map((image, index) => {
          const label = image.alt || `Фото ${index + 1}`;
          return { src: image.path, label, alt: `${name}: ${label}` };
        }),
    [images, name]
  );
  const currentImage = gallery[selected];
  const hasMultiplePhotos = gallery.length > 1;
  if (!currentImage) {
    return (
      <div className={productDetailsStyles.productGallery}>
        <p className="caption">Фото готовится</p>
      </div>
    );
  }
  return (
    <>
      <div className={productDetailsStyles.productGallery}>
        <button
          type="button"
          className={galleryStyles.galleryMain}
          onClick={(event) => {
            event.currentTarget.focus({ preventScroll: true });
            setExpanded(true);
          }}
          aria-label={`Открыть фото ${name}`}
          aria-haspopup="dialog"
        >
          <Image
            sizes="(max-width: 767px) calc(100vw - 32px), (max-width: 1023px) 720px, (max-width: 1264px) 55vw, 663px"
            src={currentImage.src}
            unoptimized
            alt={currentImage.alt}
            width={1200}
            height={1200}
            loading="eager"
            fetchPriority="high"
          />
          <span className={galleryStyles.galleryOpen} aria-hidden="true">
            <ZoomIn size={20} />
          </span>
        </button>
      </div>
      <div className={productDetailsStyles.productGalleryDetails}>
        {hasMultiplePhotos && (
          <GalleryThumbnails
            photos={gallery}
            selected={selected}
            onSelect={setSelected}
          />
        )}
        <p className={`caption ${galleryStyles.galleryCaption}`}>
          Комплектацию, доставку и монтаж согласуем при подборе.
        </p>
      </div>
      <Lightbox
        className={
          hasMultiplePhotos
            ? `${galleryStyles.productLightbox} ${galleryStyles.productLightboxMultiple}`
            : galleryStyles.productLightbox
        }
        open={expanded}
        close={() => setExpanded(false)}
        index={selected}
        slides={gallery}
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
        on={{ view: ({ index }) => setSelected(index) }}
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
    </>
  );
}
