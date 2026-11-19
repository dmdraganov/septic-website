import { services } from '../data/services';

export function ServiceNavigation() {
  return (
    <nav className="service-jump container" aria-label="Разделы услуг">
      {services.map((service) => (
        <a key={service.id} href={`#${service.id}`}>
          {service.shortTitle}
        </a>
      ))}
    </nav>
  );
}
