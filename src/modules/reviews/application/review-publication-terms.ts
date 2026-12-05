import { createHash } from 'node:crypto';
import { getSiteOrigin } from '@/shared/config/site-origin';
import { legalDetails } from '@/shared/config/legal-details';
import {
  reviewConsentVersion,
  reviewPublicationRestriction,
  reviewPublicationScope,
  reviewPublicationTerm,
  type ReviewPublicationTerms,
} from '../domain/review-consent';

export function getReviewPublicationTerms(): ReviewPublicationTerms | null {
  const { operator } = legalDetails;
  const site = getSiteOrigin();
  if (!operator || !site) return null;

  const terms = {
    operator,
    site,
    scope: reviewPublicationScope,
    term: reviewPublicationTerm,
    restriction: reviewPublicationRestriction,
  };
  const revision = createHash('sha256')
    .update(JSON.stringify([reviewConsentVersion, terms]))
    .digest('hex');
  return { ...terms, revision };
}
