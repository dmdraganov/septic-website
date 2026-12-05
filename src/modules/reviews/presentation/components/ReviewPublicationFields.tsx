import { FormField } from '@/shared/presentation/components/forms/FormField';
import type { ReviewPublicationTerms } from '../../domain/review-consent';
import type { useReviewForm } from '../hooks/useReviewForm';

export function ReviewPublicationFields({
  expanded,
  terms,
  register,
  errors,
}: {
  expanded: boolean;
  terms: ReviewPublicationTerms;
  register: ReturnType<typeof useReviewForm>['register'];
  errors: ReturnType<typeof useReviewForm>['errors']['publication'];
}) {
  const { operator, site } = terms;
  return (
    <div className="consent-field">
      <label className="consent-control">
        <input
          type="checkbox"
          aria-controls={expanded ? 'review-publication-details' : undefined}
          {...register('publicationConsent')}
        />
        <span>Разрешаю опубликовать отзыв</span>
      </label>
      {expanded && (
        <fieldset className="request-fields" id="review-publication-details">
          <legend className="sr-only">Согласие на публикацию отзыва</legend>
          <p className="caption">
            {terms.scope} Адрес сайта {site}. Оператор {operator.name}, ИНН{' '}
            {operator.inn}, ОГРН или ОГРНИП {operator.ogrn}, {operator.address}.
          </p>
          <FormField
            id="review-publication-full-name"
            label="Фамилия, имя и отчество при наличии *"
            error={errors?.fullName?.message}
          >
            <input
              id="review-publication-full-name"
              autoComplete="name"
              required
              maxLength={150}
              aria-invalid={Boolean(errors?.fullName)}
              aria-describedby={
                errors?.fullName
                  ? 'review-publication-full-name-error'
                  : undefined
              }
              {...register('publication.fullName')}
            />
          </FormField>
          <FormField
            id="review-publication-email"
            label="Почта для связи по согласию *"
            error={errors?.email?.message}
          >
            <input
              id="review-publication-email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              aria-invalid={Boolean(errors?.email)}
              aria-describedby={
                errors?.email ? 'review-publication-email-error' : undefined
              }
              {...register('publication.email')}
            />
            <p className="caption">
              ФИО и почта используются для подтверждения согласия.
            </p>
          </FormField>
          <div className="consent-field">
            <label className="consent-control">
              <input type="checkbox" {...register('publication.showName')} />
              <span>Показать имя из отзыва</span>
            </label>
            <label className="consent-control">
              <input type="checkbox" {...register('publication.showPhoto')} />
              <span>Показать фото автора</span>
            </label>
            <label className="consent-control">
              <input
                type="checkbox"
                {...register('publication.restrictReuse')}
              />
              <span>{terms.restriction}</span>
            </label>
          </div>
          <FormField
            id="review-publication-conditions"
            label="Другие условия или запреты на обработку"
            error={errors?.conditions?.message}
          >
            <textarea
              id="review-publication-conditions"
              maxLength={400}
              rows={3}
              aria-invalid={Boolean(errors?.conditions)}
              aria-describedby={
                errors?.conditions
                  ? 'review-publication-conditions-error'
                  : undefined
              }
              {...register('publication.conditions')}
            />
            <p className="caption">
              До 400 символов. Условия видны посетителям сайта. Не указывайте в
              них контакты.
            </p>
          </FormField>
          <p className="caption">
            {terms.term} Чтобы отозвать согласие, напишите на{' '}
            <a href={'mailto:' + operator.email}>{operator.email}</a>. Укажите
            ФИО, контакт для ответа и какие сведения нужно убрать.
          </p>
        </fieldset>
      )}
    </div>
  );
}
