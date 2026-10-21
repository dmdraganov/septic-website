'use client';

import Image from 'next/image';
import { useId, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Droplets,
  Factory,
  Headset,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  Phone,
  Users,
  Waves,
} from 'lucide-react';
import {
  availableProducts,
  faq,
  formatPrice,
  images,
  phone,
  steps,
  type Product,
} from '../data/site';
import { EnquiryButton } from './EnquiryButton';
import { useConsultant } from './Consultant';
import { formatSpec } from '../data/format';
import { services, type Service } from '../data/services';

export function Hero() {
  return (
    <section className="hero container" aria-labelledby="hero-title">
      <div className="hero-grid">
        <div className="hero-content">
          <h1 id="hero-title">
            Септики для
            <br className="desktop-break" /> загородного
            <br className="desktop-break" /> дома
          </h1>
          <p className="intro">
            Производство, монтаж и обслуживание в Москве и Московской области
          </p>
          <div className="hero-actions">
            <EnquiryButton />
            <Link className="button secondary" href="/#products">
              Смотреть модели
            </Link>
          </div>
        </div>
        <div className="hero-photo">
          <Image
            sizes="(max-width: 767px) 100vw, 50vw"
            src={images.installation}
            alt="Монтаж септика на участке загородного дома"
            loading="eager"
            fetchPriority="high"
            width={1920}
            height={1081}
          />
        </div>
      </div>
      <div className="benefits">
        <div className="benefit">
          <Factory aria-hidden="true" />
          <div>
            <p className="benefit-title">Производим</p>
            <p>Собственное оборудование для загородных домов.</p>
          </div>
        </div>
        <div className="benefit">
          <MapPin aria-hidden="true" />
          <div>
            <p className="benefit-title">Подбираем под участок</p>
            <p>Учитываем грунт, уровень воды и потребности семьи.</p>
          </div>
        </div>
        <div className="benefit">
          <Headset aria-hidden="true" />
          <div>
            <p className="benefit-title">Остаёмся на связи</p>
            <p>Помогаем с эксплуатацией и обслуживанием.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function ProductCard({ product }: { product: Product }) {
  const href = `/products/${product.slug}`;
  const users = formatSpec(product.users, 'человек');
  const capacity = formatSpec(product.capacity, 'м³/сутки');
  const drainage = formatSpec(product.drainage);
  return (
    <article className="product-card">
      <Link
        className="product-photo"
        href={href}
        tabIndex={-1}
        aria-hidden="true"
      >
        <Image
          sizes="(max-width: 767px) 100vw, 50vw"
          src={images.product}
          alt=""
          loading="lazy"
          width={1200}
          height={1200}
        />
      </Link>
      <div className="product-card-content">
        <h3>
          <Link href={href}>{product.name}</Link>
        </h3>
        {users ? <p className="product-users">Для {users}</p> : null}
        <p className="product-summary">{product.summary}</p>
        {capacity || drainage ? (
          <dl className="card-specs">
            {capacity ? (
              <div>
                <dt className="sr-only">Производительность</dt>
                <dd>
                  <Droplets size={20} aria-hidden="true" />
                  {capacity}
                </dd>
              </div>
            ) : null}
            {drainage ? (
              <div>
                <dt className="sr-only">Тип отвода</dt>
                <dd>{drainage}</dd>
              </div>
            ) : null}
          </dl>
        ) : null}
        <div className="card-bottom">
          <p className="price">{formatPrice(product.price)}</p>
          <p className="caption">Оборудование, без монтажа</p>
          <Link
            className="button secondary wide"
            href={href}
            aria-label={`Подробнее о ${product.name}`}
          >
            Подробнее
            <ArrowRight size={20} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}

export function ProductsSection() {
  const { openConsultant } = useConsultant();
  return (
    <section
      className="section products-section"
      id="products"
      aria-labelledby="products-title"
    >
      <div className="container">
        <h2 id="products-title">Септик под ваш ритм жизни</h2>
        <p className="section-intro">
          Подбор зависит от числа пользователей, грунта и уровня воды на
          участке.
        </p>
        {availableProducts.length ? (
          <div className="product-grid">
            {availableProducts.map((product) => (
              <ProductCard key={product.slug} product={product} />
            ))}
          </div>
        ) : (
          <div className="empty-catalog">
            <h3>Подбор оборудования</h3>
            <p>Поможем найти решение для вашего участка.</p>
            <EnquiryButton arrow={false} />
          </div>
        )}
        <p className="catalog-help">
          Не знаете, какая модель подойдёт?{' '}
          <button
            className="text-button"
            onClick={(event) => openConsultant(undefined, event.currentTarget)}
          >
            <MessageCircle size={20} aria-hidden="true" />
            Спросить ИИ-консультанта
          </button>
        </p>
      </div>
    </section>
  );
}

export function ServicesSection() {
  return (
    <section className="section white-section" aria-labelledby="services-title">
      <div className="container">
        <h2 id="services-title">От установки до обслуживания</h2>
        <div className="services-grid">
          {services.map((service) => (
            <ServiceCard key={service.id} service={service} />
          ))}
        </div>
      </div>
    </section>
  );
}

function ServiceCard({ service }: { service: Service }) {
  return (
    <article className="service-preview">
      <Image
        sizes="(max-width: 767px) 100vw, 50vw"
        src={service.image}
        alt={service.previewAlt}
        loading="lazy"
        width={service.imageWidth}
        height={service.imageHeight}
      />
      <h3>{service.title}</h3>
      <p>{service.previewDescription}</p>
      <Link className="arrow-link" href={`/services#${service.id}`}>
        {service.previewLink}
        <ArrowRight size={20} aria-hidden="true" />
      </Link>
    </article>
  );
}

export function StepsSection() {
  return (
    <section className="section" aria-labelledby="steps-title">
      <div className="container">
        <h2 id="steps-title">Понятный путь к комфорту</h2>
        <ol className="steps-grid">
          {steps.map((step, index) => (
            <li key={step.title}>
              <span className="step-number">0{index + 1}</span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function FaqItem({
  question,
  answer,
  initialOpen,
}: {
  question: string;
  answer: string;
  initialOpen: boolean;
}) {
  const [open, setOpen] = useState(initialOpen);
  const id = useId();
  return (
    <div className={`faq-item ${open ? 'is-open' : ''}`}>
      <h3>
        <button
          id={`${id}-question`}
          aria-expanded={open}
          aria-controls={`${id}-answer`}
          onClick={() => setOpen(!open)}
        >
          {question}
          {open ? <Minus aria-hidden="true" /> : <Plus aria-hidden="true" />}
        </button>
      </h3>
      <div
        id={`${id}-answer`}
        role="region"
        aria-labelledby={`${id}-question`}
        hidden={!open}
      >
        <p>{answer}</p>
      </div>
    </div>
  );
}
export function FaqSection() {
  return (
    <section className="section" id="faq" aria-labelledby="faq-title">
      <div className="faq-grid container">
        <div>
          <h2 id="faq-title">
            Разберёмся <br />в деталях
          </h2>
          <p className="section-intro">
            Не нашли ответ? Обсудим ваш участок по телефону.
          </p>
          <a className="arrow-link faq-phone" href={phone.href}>
            <span>
              <Phone aria-hidden="true" />
              {phone.label}
            </span>
          </a>
        </div>
        <div className="faq-list">
          {faq.map((item, index) => (
            <FaqItem key={item.question} {...item} initialOpen={index === 0} />
          ))}
        </div>
      </div>
    </section>
  );
}
export function FinalCta() {
  return (
    <section className="cta-section container" aria-labelledby="cta-title">
      <div className="cta-panel">
        <div>
          <h2 id="cta-title">
            Поможем выбрать септик
            <br className="desktop-break" /> для вашего участка
          </h2>
          <p>Расскажите о доме и участке. Мы предложим подходящее решение.</p>
        </div>
        <EnquiryButton className="button accent" />
      </div>
    </section>
  );
}

export function ProductHighlights({ product }: { product: Product }) {
  const highlights = [
    {
      label: 'Пользователи',
      value: formatSpec(product.users, 'человек'),
      Icon: Users,
    },
    {
      label: 'Производительность',
      value: formatSpec(product.capacity, 'м³/сутки'),
      Icon: Droplets,
    },
    { label: 'Тип отвода', value: formatSpec(product.drainage), Icon: Waves },
  ].filter((item) => item.value !== null);
  if (!highlights.length) return null;
  return (
    <dl className="product-highlights">
      {highlights.map(({ label, value, Icon }) => (
        <div key={label}>
          <dt>
            <Icon aria-hidden="true" />
            {label}
          </dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
