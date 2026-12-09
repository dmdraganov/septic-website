import type { Review } from './review';
import type { ReviewPublicationConsent } from './review-consent';

export function publicReviewView(row: {
  id: string;
  name: string | null;
  avatar: string;
  text: string | null;
  isExample: boolean;
  publication: ReviewPublicationConsent | null;
  publicationDocumentId: number | null;
  createdAt: Date;
  slug: string | null;
  productName: string | null;
}): Review {
  return {
    id: row.id,
    author:
      (!row.publication || row.publication.author.showName ? row.name : null) ||
      'Клиент «Септимы»',
    text: (row.isExample ? row.text?.replace(/^Демо · /u, '') : row.text) ?? '',
    avatar:
      !row.publication || row.publication.author.showPhoto ? row.avatar : '',
    publicationDocumentId: row.publicationDocumentId ?? undefined,
    publicationConditions: row.publication
      ? [
          row.publication.author.restrictReuse
            ? row.publication.restriction
            : '',
          row.publication.author.conditions,
        ]
          .filter(Boolean)
          .join(' ')
      : undefined,
    date: row.createdAt.toISOString(),
    productSlug: row.slug ?? undefined,
    productName: row.productName ?? undefined,
    status: 'accepted',
  };
}
