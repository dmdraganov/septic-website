import type { Service } from 'schema-dts';
import { serviceArea } from '@/shared/presentation/data/company';
import { organizationId } from '@/shared/presentation/structured-data/site';
import { services } from './data/services';

export function serviceStructuredData(pageUrl: URL): Service[] {
  return services.map((service) => {
    const url = new URL(`#${service.id}`, pageUrl).href;

    return {
      '@type': 'Service',
      '@id': url,
      name: service.title,
      description: service.description,
      url,
      provider: { '@id': organizationId(pageUrl.origin) },
      areaServed: serviceArea,
    };
  });
}
