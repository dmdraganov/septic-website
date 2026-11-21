import type { Graph } from 'schema-dts';
import { brandName, serviceArea } from '../data/company';
import { phone } from '../data/contacts';

export function organizationId(origin: string): string {
  return new URL('/#organization', origin).href;
}

export function siteStructuredData(origin: string): Graph['@graph'] {
  const url = new URL('/', origin).href;
  const companyId = organizationId(origin);

  return [
    {
      '@type': 'Organization',
      '@id': companyId,
      name: brandName,
      url,
      telephone: phone.raw,
      areaServed: serviceArea,
    },
    {
      '@type': 'WebSite',
      '@id': new URL('/#website', origin).href,
      name: brandName,
      url,
      publisher: { '@id': companyId },
    },
  ];
}
