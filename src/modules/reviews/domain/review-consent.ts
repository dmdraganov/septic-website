import z from 'zod';

export const legacyReviewConsentVersion = '1';
export const reviewConsentVersion = '2';

export const reviewPublicationScope =
  'Публикация текста отзыва, даты и модели на сайте для ознакомления посетителей с опытом клиентов.';
export const reviewPublicationTerm =
  'Согласие действует до отзыва или прекращения работы сайта.';
export const reviewPublicationRestriction =
  'Посетителям разрешён просмотр. Дальнейшее распространение и иная обработка запрещены.';

export const reviewPublicationAuthorSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, 'Укажите фамилию, имя и отчество при наличии')
    .max(150, 'Введите не более 150 символов'),
  email: z.string().trim().max(254).pipe(z.email('Введите электронную почту')),
  showName: z.boolean(),
  showPhoto: z.boolean(),
  restrictReuse: z.boolean(),
  conditions: z.string().trim().max(400, 'Введите не более 400 символов'),
});

export type ReviewPublicationAuthor = z.infer<
  typeof reviewPublicationAuthorSchema
>;

export const initialReviewPublicationAuthor: ReviewPublicationAuthor = {
  fullName: '',
  email: '',
  showName: false,
  showPhoto: false,
  restrictReuse: false,
  conditions: '',
};

export type ReviewPublicationTerms = {
  operator: {
    name: string;
    address: string;
    inn: string;
    ogrn: string;
    email: string;
  };
  site: string;
  scope: string;
  term: string;
  restriction: string;
  revision: string;
};

export type ReviewPublicationConsent = ReviewPublicationTerms & {
  author: ReviewPublicationAuthor;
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
