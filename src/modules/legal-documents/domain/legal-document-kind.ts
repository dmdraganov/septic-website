export const legalDocuments = {
  consent: {
    title: 'Согласие на обработку персональных данных',
    href: '/consent',
  },
  privacy: {
    title: 'Политика обработки персональных данных',
    href: '/privacy',
  },
  'review-publication': {
    title: 'Согласие на публикацию отзыва',
    href: '/reviews/consent',
  },
} as const;

export type LegalDocumentKind = keyof typeof legalDocuments;

export function isLegalDocumentKind(
  value: unknown
): value is LegalDocumentKind {
  return typeof value === 'string' && Object.hasOwn(legalDocuments, value);
}

export function reviewPublicationDocumentHref(id?: number | null) {
  const { href } = legalDocuments['review-publication'];
  return id ? `${href}?version=${id}` : href;
}
