'use client';

import Image from 'next/image';
import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Expand,
  MessageCircle,
} from 'lucide-react';
import { formatPrice, images, products } from '../modules/site/data/site';
import { formatSpec } from '../modules/site/data/format';
import { Breadcrumbs } from '../modules/site/components/PageTitle';
import { EnquiryButton } from '../modules/site/components/EnquiryButton';
import { Modal } from '../modules/site/components/Modal';
import {
  FinalCta,
  ProductHighlights,
} from '../modules/site/components/Sections';
import { NotFound } from './Utility';
import { ReviewsSection } from '../modules/site/components/Reviews';
import { useConsultant } from '../modules/site/components/Consultant';

const gallery = [
  { src: images.product, label: 'Общий вид оборудования' },
  { src: images.installation, label: 'Пример монтажа на участке' },
  { src: images.production, label: 'Работа с оборудованием в мастерской' },
];
export function ProductPage({ slug }: { slug: string }) {
  const product = products.find((model) => model.slug === slug);
  const { openConsultant } = useConsultant();
  const [selected, setSelected] = useState(0);
  const [expanded, setExpanded] = useState(false);
  if (!product) return <NotFound />;
  if (!product.visible)
    return (
      <section className="utility-page container">
        <h1>Модель сейчас недоступна в каталоге</h1>
        <p className="intro">
          Поможем подобрать подходящее оборудование для вашего участка.
        </p>
        <EnquiryButton arrow={false} />
      </section>
    );
  const specs = [
    ['Количество пользователей', formatSpec(product.users, 'человек')],
    ['Производительность', formatSpec(product.capacity, 'м³/сутки')],
    ['Пиковый сброс', formatSpec(product.peak, 'л')],
    ['Тип отвода', formatSpec(product.drainage)],
    ['Высота', formatSpec(product.height, 'мм')],
    ['Ширина', formatSpec(product.width, 'мм')],
    ['Длина', formatSpec(product.length, 'мм')],
    ['Вес', formatSpec(product.weight, 'кг')],
    ['Энергопотребление', formatSpec(product.energy, 'кВт·ч/сутки')],
    ['Глубина подвода трубы', formatSpec(product.pipe, 'мм')],
  ];
  return (
    <>
      <div className="product-page container">
        <Breadcrumbs title={product.name} product />
        <div className="product-detail-grid">
          <div className="product-gallery">
            <button
              className="gallery-main"
              onClick={() => setExpanded(true)}
              aria-label={`Открыть фотографии ${product.name}`}
            >
              <Image
                sizes="(max-width: 767px) 100vw, 50vw"
                src={gallery[selected].src}
                alt={`${product.name}: ${gallery[selected].label}`}
                width={1200}
                height={1200}
                loading="eager"
                fetchPriority="high"
              />
              <span className="expand-icon">
                <Expand size={20} aria-hidden="true" />
              </span>
            </button>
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
                    alt=""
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
          <div className="product-overview">
            <h1>{product.name}</h1>
            <p className="intro">{product.summary}</p>
            <ProductHighlights product={product} />
            <p className="price product-price">{formatPrice(product.price)}</p>
            <p className="caption">Оборудование, без доставки и монтажа</p>
            <EnquiryButton
              className="button wide"
              topic="Покупка септика"
              model={product.name}
            >
              Оставить заявку
            </EnquiryButton>
            <p className="caption overview-note">
              Проверим, подходит ли модель условиям вашего участка.
            </p>
            <button
              className="text-button consultant-product-trigger"
              onClick={(event) => openConsultant(product, event.currentTarget)}
            >
              <MessageCircle size={20} aria-hidden="true" />
              Спросить ИИ об этой модели
            </button>
            <Link className="arrow-link" href="/#products">
              <ArrowLeft size={20} aria-hidden="true" />
              Все модели
            </Link>
          </div>
        </div>
        <div className="product-description">
          <h2>О модели</h2>
          <p>{product.description}</p>
        </div>
        <section className="characteristics" aria-labelledby="specs-title">
          <h2 id="specs-title">Характеристики</h2>
          <dl className="spec-table">
            {specs.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value ?? 'Уточняется'}</dd>
              </div>
            ))}
          </dl>
          <div className="spec-notes">
            <p>
              <strong>Пиковый сброс</strong> — объём одновременного поступления
              стоков.
            </p>
            {formatSpec(product.drainage) ? (
              <p>
                <strong>{product.drainage} отвод</strong> —{' '}
                {product.drainage === 'Самотёчный'
                  ? 'вода движется за счёт уклона трубы.'
                  : 'вода отводится с помощью насоса.'}
              </p>
            ) : null}
            <p>
              Глубину подвода трубы и схему подключения уточним с учётом
              расположения канализации в доме и условий участка.
            </p>
          </div>
        </section>
      </div>
      <ReviewsSection productSlug={product.slug} />
      <FinalCta />
      <Modal
        open={expanded}
        onClose={() => setExpanded(false)}
        title={`Фотографии ${product.name}`}
        className="gallery-modal"
      >
        <h2 data-initial-focus tabIndex={-1}>
          Фотографии {product.name}
        </h2>
        <div className="lightbox-image">
          <Image
            sizes="(max-width: 767px) 100vw, 50vw"
            src={gallery[selected].src}
            alt={`${product.name}: ${gallery[selected].label}`}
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
            {selected + 1} / {gallery.length} · {gallery[selected].label}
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
