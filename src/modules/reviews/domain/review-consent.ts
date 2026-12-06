import z from 'zod';

export const legacyReviewConsentVersion = '1';
export const reviewConsentVersion = '2';

export const reviewPublicationIdentitySchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, 'Укажите фамилию, имя и отчество при наличии')
    .max(150, 'Введите не более 150 символов'),
  email: z.string().trim().max(254).pipe(z.email('Введите электронную почту')),
});

export type ReviewPublicationIdentity = z.infer<
  typeof reviewPublicationIdentitySchema
>;

export const standardReviewPublication = {
  showName: true,
  showPhoto: true,
  conditions: '',
} as const;

export type ReviewPublicationAuthor = ReviewPublicationIdentity & {
  showName: boolean;
  showPhoto: boolean;
  restrictReuse?: boolean;
  conditions: string;
};

export type ReviewPublicationConsent = {
  author: ReviewPublicationAuthor;
  restriction?: string;
};

export function hasReviewPublicationConsent(
  version: string | null,
  consent: ReviewPublicationConsent | null
) {
  if (
    process.env.NODE_ENV !== 'production' &&
    (version === legacyReviewConsentVersion ||
      version === reviewConsentVersion) &&
    consent === null
  )
    return true;
  return version === reviewConsentVersion && consent !== null;
}

export function hasNamedReviewConsent(
  version: string | null,
  consent: ReviewPublicationConsent | null
) {
  return (
    hasReviewPublicationConsent(version, consent) &&
    consent?.author?.showName === true &&
    consent.author.showPhoto === true
  );
}
