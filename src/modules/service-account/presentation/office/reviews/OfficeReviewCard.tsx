import Image from 'next/image';
import Link from 'next/link';
import { Skeleton } from '@/shared/presentation/components/Skeleton';
import { reviewModerationSnapshot } from '@/modules/reviews/application/review-publication';
import { publicReviewView } from '@/modules/reviews/domain/public-review-view';
import {
  hasNamedReviewConsent,
  hasReviewPublicationConsent,
} from '@/modules/reviews/domain/review-consent';
import { ReviewCard } from '@/modules/reviews/presentation/components/ReviewCard';
import {
  ActionField,
  HiddenFields,
} from '@/shared/presentation/components/forms/ActionForm';
import type { reviewRows } from '../../../infra/office/reviews.queries';
import { Disclosure, officeHref, Panel, Status, when } from '../office-ui';
import { OfficeReviewAction } from './OfficeReviewActions';
import { saveReviewConditions, updateReview } from './review-actions';
import styles from './reviews.module.css';

type OfficeReview = Awaited<ReturnType<typeof reviewRows>>['rows'][number];

export const moderationLabels = {
  new: 'На модерации',
  accepted: 'Одобрен',
  rejected: 'Отклонён',
};

const actions = {
  accept: { label: 'Одобрить', pending: 'Одобряем…', primary: true },
  reject: {
    label: 'Отклонить',
    pending: 'Отклоняем…',
    confirmation: 'Отзыв получит статус «Отклонён».',
  },
  publish: {
    label: 'Опубликовать',
    pending: 'Публикуем…',
    primary: true,
    confirmation:
      'Посетителям станут видны имя, фото, текст, дата и модель, если она указана в заявке. Проверьте согласие автора и согласованные условия.',
  },
  unpublish: {
    label: 'Снять с публикации',
    pending: 'Снимаем с публикации…',
    confirmation: 'Текст и фото будут скрыты с сайта.',
  },
  revokeConsent: {
    label: 'Зафиксировать отзыв разрешения на публикацию',
    pending: 'Фиксируем отзыв разрешения…',
    confirmation:
      'Примените это действие по требованию автора. Отзыв и фото будут скрыты с сайта. Повторно опубликовать отзыв по этому разрешению будет нельзя.',
  },
} satisfies Record<
  string,
  { label: string; pending: string; primary?: boolean; confirmation?: string }
>;

export function OfficeReviewCardSkeleton({ heading }: { heading?: 'h3' }) {
  return (
    <div aria-hidden="true">
      <Panel
        title={<Skeleton className="h-5 w-32" />}
        heading={heading}
        className={styles.card}
        action={
          <div className={styles.statuses}>
            <Skeleton className="h-6 w-24" />
            <Skeleton className="h-6 w-28" />
          </div>
        }
      >
        <div className={styles.content}>
          <Skeleton className="h-14 w-14" />
          <div className={styles.body}>
            <div className={styles.placeholderText}>
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-3/5" />
            </div>
            <div className={styles.placeholderMeta}>
              <Skeleton className="h-3 w-32" />
            </div>
          </div>
        </div>
        <div className={styles.actions}>
          <Skeleton className="h-11 w-28" />
          <Skeleton className="h-6 w-40" />
        </div>
        <div className={`office-disclosure ${styles.placeholderDisclosure}`}>
          <Skeleton className="h-3 w-36" />
        </div>
      </Panel>
    </div>
  );
}

export function OfficeReviewCard({
  review,
  admin,
  heading,
  requestBack,
  returnHref,
}: {
  review: OfficeReview;
  admin: boolean;
  heading?: 'h3';
  requestBack?: string;
  returnHref: string;
}) {
  const author = review.name?.trim();
  const hasConsentRecord = Boolean(
    review.consentAt && review.consentVersion && !review.revokedAt
  );
  const hasConsent =
    hasConsentRecord &&
    Boolean(review.publicationConsent?.author) &&
    hasReviewPublicationConsent(
      review.consentVersion,
      review.publicationConsent
    );
  const canPublish =
    hasConsentRecord &&
    Boolean(author) &&
    hasNamedReviewConsent(review.consentVersion, review.publicationConsent);

  const publication = review.publicationConsent?.author;
  const accepted = review.status === 'accepted';
  const canReject =
    review.status !== 'rejected' && (admin || !review.publishedAt);
  const canEditConditions = admin && canPublish && !review.publishedAt;
  const expectedState = reviewModerationSnapshot(review);
  const fields = { reviewId: review.id, expectedState };

  const consentLabel = review.revokedAt
    ? 'Согласие отозвано'
    : hasConsent
      ? 'Согласие подтверждено'
      : hasConsentRecord
        ? 'Согласие требует обновления'
        : 'Нет согласия на публикацию';
  const publicPreview =
    admin && accepted && (canPublish || review.publicPublishedAt)
      ? publicReviewView({
          ...review,
          publication: review.publicationConsent,
          slug: review.modelSlug,
          productName: review.model,
        })
      : null;

  function actionForm(action: keyof typeof actions) {
    const config: (typeof actions)[keyof typeof actions] = actions[action];
    const hidesAndRejects = action === 'reject' && Boolean(review.publishedAt);
    return (
      <OfficeReviewAction
        action={updateReview}
        requestId={review.requestId}
        submit={
          hidesAndRejects ? 'Снять с публикации и отклонить' : config.label
        }
        pendingLabel={config.pending}
        secondary={!('primary' in config && config.primary)}
        protectChanges={false}
        inline
        confirmation={
          hidesAndRejects
            ? 'Текст и фото будут скрыты с сайта. Отзыв получит статус «Отклонён».'
            : 'confirmation' in config
              ? config.confirmation
              : undefined
        }
      >
        <HiddenFields fields={{ ...fields, operation: 'review', action }} />
      </OfficeReviewAction>
    );
  }

  return (
    <Panel
      id={'review-' + review.id}
      title={author || 'Клиент'}
      heading={heading}
      className={styles.card}
      action={
        <div className={styles.statuses}>
          <Status tone={review.status === 'new' ? 'attention' : 'neutral'}>
            {moderationLabels[review.status]}
          </Status>
          <Status tone={review.publicPublishedAt ? 'good' : 'neutral'}>
            {review.publicPublishedAt ? 'На сайте' : 'Не опубликован'}
          </Status>
        </div>
      }
    >
      <div className={styles.content}>
        <a
          className={styles.photo}
          href={'/api/admin' + review.avatar}
          target="_blank"
          rel="noreferrer"
          aria-label="Открыть фото автора отзыва в новой вкладке"
        >
          <Image
            unoptimized
            src={'/api/admin' + review.avatar}
            alt={
              author ? `Фото автора отзыва — ${author}` : 'Фото автора отзыва'
            }
            width={56}
            height={56}
          />
        </a>
        <div className={styles.body}>
          <p className={styles.text}>{review.text}</p>
          <div className={styles.meta}>
            <Link
              className="office-text-link"
              href={
                requestBack ??
                officeHref('/admin/requests/' + review.requestId, {
                  back: returnHref,
                }) + '#review-invitation'
              }
            >
              Заявка №{review.requestId}
            </Link>
            {review.model && <span>{review.model}</span>}
            <time dateTime={review.createdAt.toISOString()}>
              {when.format(review.createdAt)} МСК
            </time>
          </div>
        </div>
      </div>
      <div className={styles.actions}>
        <div className="action-row">
          {!accepted && actionForm('accept')}
          {canReject && !review.publishedAt && actionForm('reject')}
        </div>
        <div className="action-row">
          {admin &&
            accepted &&
            canPublish &&
            !review.publishedAt &&
            actionForm('publish')}
          {admin && review.publishedAt && actionForm('unpublish')}
        </div>
        <div className={styles.consent}>
          <Status tone={hasConsent ? 'good' : 'neutral'}>{consentLabel}</Status>
          {accepted && !review.publishedAt && canPublish && !admin && (
            <p>Опубликовать может администратор.</p>
          )}
          {accepted && !review.publishedAt && !canPublish && (
            <p>Проверьте условия ниже перед публикацией.</p>
          )}
        </div>
      </div>
      {publicPreview && (
        <Disclosure title="Предпросмотр на сайте">
          <ReviewCard
            review={publicPreview}
            previewAvatarSrc={'/api/admin' + publicPreview.avatar}
          />
        </Disclosure>
      )}
      <Disclosure title="Условия публикации">
        <dl className={styles.permissions}>
          <div>
            <dt>Имя для сайта</dt>
            <dd>{author || 'Не указано'}</dd>
          </div>
          <div>
            <dt>Показ имени</dt>
            <dd>
              {!hasConsent
                ? 'Действующее разрешение не подтверждено'
                : publication?.showName
                  ? 'Разрешён'
                  : 'Автор не разрешил'}
            </dd>
          </div>
          <div>
            <dt>Показ фото</dt>
            <dd>
              {!hasConsent
                ? 'Действующее разрешение не подтверждено'
                : publication?.showPhoto
                  ? 'Разрешён'
                  : 'Автор не разрешил'}
            </dd>
          </div>
        </dl>
        {accepted && !canPublish && !review.publishedAt && (
          <p className="office-muted">
            {review.revokedAt
              ? 'Автор отозвал разрешение. Оставьте отзыв скрытым.'
              : 'Если автор хочет опубликовать отзыв, попросите его подтвердить имя для сайта и разрешение на показ имени и фото.'}
          </p>
        )}
        {publication && (
          <div className={styles.conditions}>
            <p>
              Подтверждение автора · {publication.fullName} ·{' '}
              {publication.email}
            </p>
            {admin && review.publicationDocumentId && (
              <Link
                className={`office-text-link ${styles.documentLink}`}
                href={
                  '/admin/documents/review-publication/' +
                  review.publicationDocumentId
                }
                target="_blank"
                rel="noreferrer"
              >
                Редакция согласия №{review.publicationDocumentId}
              </Link>
            )}
            {publication.restrictReuse && (
              <p>{review.publicationConsent?.restriction}</p>
            )}
            {publication.conditions && (
              <p className={styles.text}>{publication.conditions}</p>
            )}
          </div>
        )}
        {canEditConditions && (
          <div className={styles.conditionsForm}>
            <OfficeReviewAction
              action={saveReviewConditions}
              requestId={review.requestId}
              submit="Сохранить условия"
              pendingLabel="Сохраняем условия…"
              secondary
            >
              <HiddenFields
                fields={{
                  ...fields,
                  operation: 'recordReviewPublicationConditions',
                }}
              />
              <ActionField
                label="Условия автора"
                name="conditions"
                type="textarea"
                initial={publication?.conditions}
                required
                maxLength={400}
                hint="Укажите согласованный с автором текст для публикации рядом с отзывом."
              />
              <ActionField
                label="Подтверждение автора"
                name="confirmationReference"
                required
                maxLength={200}
                hint="Укажите дату и тему письма или ссылку на подтверждение. Это увидят только сотрудники."
              />
            </OfficeReviewAction>
          </div>
        )}
        {(hasConsentRecord || (canReject && review.publishedAt)) && (
          <div className="action-row">
            {hasConsentRecord && actionForm('revokeConsent')}
            {canReject && review.publishedAt && actionForm('reject')}
          </div>
        )}
      </Disclosure>
    </Panel>
  );
}
