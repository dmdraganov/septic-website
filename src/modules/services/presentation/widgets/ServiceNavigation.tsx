import { ArrowRight } from 'lucide-react';
import { services } from '../data/services';

export function ServiceNavigation() {
  return (
    <div className="service-jump container">
      {services.map((service) => (
        <a key={service.id} href={`#${service.id}`}>
          {service.shortTitle}
          <ArrowRight size={20} aria-hidden="true" />
        </a>
      ))}
    </div>
  );
}
