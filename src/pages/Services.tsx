import Image from 'next/image';
import { ArrowRight, Check } from 'lucide-react';
import { services } from '../modules/site/data/services';
import { PageTitle } from '../modules/site/components/PageTitle';
import { EnquiryButton } from '../modules/site/components/EnquiryButton';
import { FinalCta, StepsSection } from '../modules/site/components/Sections';

export function Services() {
  return (
    <>
      <PageTitle
        title="Монтаж и обслуживание септиков"
        intro="Берём на себя установку и помогаем с дальнейшей эксплуатацией. Работаем в Москве и Московской области."
      />
      <div className="service-jump container">
        {services.map((service) => (
          <a key={service.id} href={`#${service.id}`}>
            {service.shortTitle}
            <ArrowRight size={20} aria-hidden="true" />
          </a>
        ))}
      </div>
      {services.map((service) => (
        <section
          className={`section service-detail ${service.id === 'maintenance' ? 'white-section' : ''}`}
          id={service.id}
          key={service.id}
        >
          <div className="detail-grid container">
            <div className="service-detail-photo">
              <Image
                sizes="(max-width: 767px) 100vw, 50vw"
                src={service.image}
                alt={service.imageAlt}
                loading="lazy"
                width={1600}
                height={901}
              />
            </div>
            <div>
              <h2>{service.title}</h2>
              <p className="section-intro">{service.description}</p>
              <h3 className="small-heading">Что входит</h3>
              <ul className="check-list">
                {service.includes.map((item) => (
                  <li key={item}>
                    <Check size={20} aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
              <p className="muted service-inputs">{service.needed}</p>
              <p className="cost-note">
                Стоимость рассчитывается по условиям участка
              </p>
              <EnquiryButton topic={service.topic}>
                {service.button}
              </EnquiryButton>
            </div>
          </div>
        </section>
      ))}
      <StepsSection />
      <FinalCta />
    </>
  );
}
