import { services } from '../data/services';
import serviceDetailsStyles from '../styles/service-details.module.css';

export function ServiceNavigation() {
  return (
    <nav
      className={`${serviceDetailsStyles.serviceJump} container`}
      aria-label="Разделы услуг"
    >
      {services.map((service) => (
        <a key={service.id} href={`#${service.id}`}>
          {service.shortTitle}
        </a>
      ))}
    </nav>
  );
}
