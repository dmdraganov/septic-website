'use client';

import type { Product } from '@/modules/products/infra/models/product';
import { Modal } from '@/shared/presentation/components/Modal';
import { ChevronLeft, ChevronRight, Expand } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';

export function ProductGallery({
  name,
  images,
}: {
  name: string;
  images: Product['images'];
}) {
  const [selected, setSelected] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const gallery = images.map((image, index) => ({
    src: image.path,
    label: image.alt || `Фото ${index + 1}`,
  }));
  const currentImage = gallery[selected];
  if (!currentImage) {
    return (
      <div className="product-gallery">
        <p className="caption">Фотографии {name} скоро появятся.</p>
      </div>
    );
  }
  return (
    <>
      <div className="product-gallery">
        <button
          className="gallery-main"
          onClick={() => setExpanded(true)}
          aria-label={`Открыть фотографии ${name}`}
        >
          <Image
            sizes="(max-width: 767px) 100vw, 50vw"
            src={currentImage.src}
            unoptimized={!currentImage.src.startsWith('/images/')}
            alt={`${name}: ${currentImage.label}`}
            width={1200}
            height={1200}
            loading="eager"
            fetchPriority="high"
          />
          <span className="expand-icon">
            <Expand size={20} aria-hidden="true" />
          </span>
        </button>
      </div>
      <div className="product-gallery-details">
        <div className="gallery-thumbnails" aria-label="Выбрать фотографию">
          {gallery.map((item, index) => (
            <button
              key={item.src}
              onClick={() => setSelected(index)}
              aria-label={item.label}
              aria-pressed={selected === index}
            >
              <Image
                sizes="(max-width: 767px) 100vw, 50vw"
                src={item.src}
                unoptimized={!item.src.startsWith('/images/')}
                alt={item.label}
                width={160}
                height={120}
              />
            </button>
          ))}
        </div>
        <p className="caption gallery-caption">
          Комплектацию, доставку и монтаж согласуем при подборе.
        </p>
      </div>
      <Modal
        open={expanded}
        onClose={() => setExpanded(false)}
        title={`Фотографии ${name}`}
        className="gallery-modal"
      >
        <h2 data-initial-focus tabIndex={-1}>
          Фотографии {name}
        </h2>
        <div className="lightbox-image">
          <Image
            sizes="(max-width: 767px) 100vw, 50vw"
            src={currentImage.src}
            unoptimized={!currentImage.src.startsWith('/images/')}
            alt={`${name}: ${currentImage.label}`}
            width={1200}
            height={1200}
          />
        </div>
        <div className="lightbox-controls">
          <button
            className="icon-button"
            aria-label="Предыдущая фотография"
            onClick={() =>
              setSelected((selected + gallery.length - 1) % gallery.length)
            }
          >
            <ChevronLeft aria-hidden="true" />
          </button>
          <span role="status">
            {selected + 1} / {gallery.length} · {currentImage.label}
          </span>
          <button
            className="icon-button"
            aria-label="Следующая фотография"
            onClick={() => setSelected((selected + 1) % gallery.length)}
          >
            <ChevronRight aria-hidden="true" />
          </button>
        </div>
      </Modal>
    </>
  );
}
