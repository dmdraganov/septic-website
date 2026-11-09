import type { LegalDocumentKind } from '../domain/legal-document-kind';
import type { FindConsentDocumentOptions } from '../infra/models/consent-document';
import { legalDocumentRepositories } from './repositories';

export function getLegalDocumentHistory(
  kind: LegalDocumentKind,
  options: FindConsentDocumentOptions
) {
  return legalDocumentRepositories[kind].findAll({
    ...options,
    sort: options.sort ?? { field: 'publishedAt', direction: 'desc' },
    filters: { ...options.filters, status: 'published' },
  });
}
