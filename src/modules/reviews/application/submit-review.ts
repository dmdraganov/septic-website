import { checkCurrentConsentRevision } from '@/modules/legal-documents/application/read-legal-documents';
import { profileAvatarPath } from '@/shared/domain/media/image';
import { encodeImage } from '@/shared/infra/media/encode-image';
import { localMedia } from '@/shared/infra/media/local-media';
import { storeBoundImage } from '@/shared/infra/media/media-bindings';
import { reviewRepository } from '../infra/repositories/review.repo';
import type { ReviewSubmissionSource } from '../domain/review';
import type {
  ReviewPublicationAuthor,
  reviewConsentVersion,
} from '../domain/review-consent';
import { getReviewInviteState } from './get-review-invite-state';
import { getReviewPublicationTerms } from './review-publication-terms';

type ReviewSubmission = {
  name: string;
  text: string;
  consentVersionId: number;
  publicationConsentVersion?: typeof reviewConsentVersion;
  publication?: ReviewPublicationAuthor & { revision: string };
  expectedAvatarPath?: string;
  submissionId?: string;
} & (
  { token: string; requestId?: never } | { requestId: number; token?: never }
);

type ReviewAuthor = { id: number; avatarPath: string | null };

export type ReviewSubmissionResult =
  | { kind: 'created' }
  | { kind: 'session-required' }
  | { kind: 'avatar-changed'; currentAvatarPath: string | null }
  | { kind: 'avatar-unavailable' }
  | { kind: 'publication-changed' }
  | { kind: 'invitation-unavailable' }
  | { kind: 'request-unavailable' };

export async function submitReview(
  {
    token,
    requestId,
    name,
    text,
    consentVersionId,
    publicationConsentVersion,
    publication,
    expectedAvatarPath,
    submissionId,
  }: ReviewSubmission,
  getAuthor: () => Promise<ReviewAuthor | null>,
  readAvatar: () => File
): Promise<ReviewSubmissionResult> {
  const alreadySaved = (source: ReviewSubmissionSource) =>
    submissionId ? reviewRepository.hasSubmission(submissionId, source) : false;
  const invitation = token === undefined ? null : { token };
  if (invitation && (await alreadySaved(invitation)))
    return { kind: 'created' };

  const user = await getAuthor();
  const account =
    user && requestId !== undefined ? { requestId, userId: user.id } : null;
  const source = invitation ?? account;
  if (!source) return { kind: 'session-required' };
  if (account && (await alreadySaved(account))) return { kind: 'created' };

  const unavailable =
    'token' in source ? 'invitation-unavailable' : 'request-unavailable';
  const available =
    'token' in source
      ? await getReviewInviteState(source.token)
      : await reviewRepository.canReview(source.requestId, source.userId);
  if (available === 'error')
    throw new Error('Could not check review invitation');
  if (available !== true && available !== 'available') {
    return (await alreadySaved(source))
      ? { kind: 'created' }
      : { kind: unavailable };
  }

  const consentDocument = await checkCurrentConsentRevision(consentVersionId);
  const terms = publication ? getReviewPublicationTerms() : null;
  if (
    (publication && terms?.revision !== publication.revision) ||
    Boolean(publication) !== Boolean(publicationConsentVersion)
  )
    return { kind: 'publication-changed' };
  const publicationConsent =
    terms && publication
      ? {
          ...terms,
          author: {
            fullName: publication.fullName,
            email: publication.email,
            showName: publication.showName,
            showPhoto: publication.showPhoto,
            restrictReuse: publication.restrictReuse,
            conditions: publication.conditions,
          },
        }
      : null;

  const currentAvatar = profileAvatarPath(user?.avatarPath);
  if (
    expectedAvatarPath !== undefined &&
    expectedAvatarPath !== (currentAvatar ?? '')
  )
    return { kind: 'avatar-changed', currentAvatarPath: currentAvatar };

  const bytes = currentAvatar
    ? await localMedia.read('avatars', currentAvatar)
    : await encodeImage(readAvatar(), 'avatar');
  if (!bytes) {
    const latestAvatar = profileAvatarPath((await getAuthor())?.avatarPath);
    return latestAvatar === currentAvatar
      ? { kind: 'avatar-unavailable' }
      : { kind: 'avatar-changed', currentAvatarPath: latestAvatar };
  }

  const created = await storeBoundImage(
    'reviews',
    bytes,
    async (avatarPath) => {
      const review = {
        name,
        text,
        avatarPath,
        userId: user?.id ?? null,
        consentDocumentId: consentDocument.id,
        publicationConsentAt: publicationConsent ? new Date() : null,
        publicationConsentVersion,
        publicationConsent,
        submissionId,
      };
      return 'token' in source
        ? reviewRepository.create(source.token, review)
        : reviewRepository.createFromAccount(source.requestId, {
            ...review,
            userId: source.userId,
          });
    }
  );
  if (created || (await alreadySaved(source))) return { kind: 'created' };
  return { kind: unavailable };
}
