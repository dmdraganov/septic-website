'use client';

import { services, type Service } from '../data/services';
import { ArrowRight } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import servicesStyles from '../styles/services.module.css';

export function ServicesSection() {
  return (
    <section className="section white-section" aria-labelledby="services-title">
      <div className="container">
        <h2 id="services-title">От установки до обслуживания</h2>
        <div className={servicesStyles.servicesGrid}>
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
    <article className={servicesStyles.servicePreview}>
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
