import { RequestButton } from '@/modules/requests/presentation/ui/components/RequestButton';
import { Check } from 'lucide-react';
import Image from 'next/image';
import { services } from '../data/services';
import serviceDetailsStyles from '../styles/service-details.module.css';

export function ServiceDetails() {
  return (
    <>
      {services.map((service) => (
        <section
          className={`section ${serviceDetailsStyles.serviceDetail} ${service.id === 'maintenance' ? 'white-section' : ''}`}
          id={service.id}
          key={service.id}
        >
          <div className={`${serviceDetailsStyles.detailGrid} container`}>
            <div className={serviceDetailsStyles.serviceDetailPhoto}>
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
              <h3 className={serviceDetailsStyles.smallHeading}>Что входит</h3>
              <ul className={serviceDetailsStyles.checkList}>
                {service.includes.map((item) => (
                  <li key={item}>
                    <Check size={20} aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
              <p className={`muted ${serviceDetailsStyles.serviceInputs}`}>
                {service.needed}
              </p>
              <p className={serviceDetailsStyles.costNote}>
                Стоимость рассчитывается по условиям участка
              </p>
              <RequestButton topicCode={service.topic}>
                {service.button}
              </RequestButton>
            </div>
          </div>
        </section>
      ))}
    </>
  );
}
