'use client';

import type { Product } from '@/modules/products/infra/models/product';
import { mediaFilename } from '@/shared/domain/media/image';
import { Modal } from '@/shared/presentation/components/Modal';
import { ZoomIn } from 'lucide-react';
import dynamic from 'next/dynamic';
import { catchError } from 'next/error';
import { useMemo, useState } from 'react';
import { ProductImage } from '../components/ProductImage';
import galleryStyles from '../styles/gallery.module.css';
import productDetailsStyles from '../styles/product-details.module.css';

const ProductLightbox = dynamic(
  () => import('./ProductLightbox').then((module) => module.ProductLightbox),
  { ssr: false }
);
const ProductLightboxBoundary = catchError(
  ({ open, onClose }: { open: boolean; onClose: () => void }) => (
    <Modal
      open={open}
      onClose={onClose}
      title="Не удалось открыть галерею"
      showHeading
      className="compact-modal"
    >
      <p>Обновите страницу и попробуйте снова.</p>
    </Modal>
  )
);

export function ProductGallery({
  name,
  images,
}: {
  name: string;
  images: Pick<Product['images'][number], 'path' | 'alt'>[];
}) {
  const [selected, setSelected] = useState(0);
  const [lightbox, setLightbox] = useState<'idle' | 'open' | 'closed'>('idle');
  const closeLightbox = () => setLightbox('closed');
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
            setLightbox('open');
          }}
          aria-label={`Открыть фото ${name}`}
          aria-haspopup="dialog"
        >
          <ProductImage
            sizes="(max-width: 767px) calc(100vw - 32px), (max-width: 1023px) min(720px, calc(100vw - 48px)), (max-width: 1264px) calc((100vw - 64px) * 7 / 12 - 10px), 690px"
            src={currentImage.src}
            alt={currentImage.alt}
            primary
          />
          <span className={galleryStyles.galleryOpen} aria-hidden="true">
            <ZoomIn size={20} />
          </span>
        </button>
      </div>
      <div className={productDetailsStyles.productGalleryDetails}>
        {gallery.length > 1 && (
          <div
            className={galleryStyles.galleryThumbnails}
            role="group"
            aria-label="Выбрать фотографию"
          >
            {gallery.map((photo, index) => (
              <button
                key={photo.src}
                type="button"
                onClick={() => setSelected(index)}
                aria-label={photo.label}
                aria-pressed={selected === index}
              >
                <ProductImage src={photo.src} alt="" thumbnail />
              </button>
            ))}
          </div>
        )}
        <p className={`caption ${galleryStyles.galleryCaption}`}>
          Комплектацию, доставку и монтаж согласуем при подборе.
        </p>
      </div>
      {lightbox !== 'idle' && (
        <ProductLightboxBoundary
          open={lightbox === 'open'}
          onClose={closeLightbox}
        >
          <ProductLightbox
            name={name}
            open={lightbox === 'open'}
            close={closeLightbox}
            photos={gallery}
            selected={selected}
            onSelect={setSelected}
          />
        </ProductLightboxBoundary>
      )}
    </>
  );
}
