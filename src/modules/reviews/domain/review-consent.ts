import z from 'zod';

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

type ReviewPublicationAuthor = ReviewPublicationIdentity & {
  showName: boolean;
  showPhoto: boolean;
  restrictReuse?: boolean;
  conditions: string;
};

export type ReviewPublicationConsent = {
  author: ReviewPublicationAuthor;
  restriction?: string;
  // Keep the publication block for previously recorded author restrictions.
  publicationHold?: string;
};
