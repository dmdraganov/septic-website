import Image from 'next/image';
import Link from 'next/link';
import { Skeleton } from '@/shared/presentation/components/Skeleton';
import { reviewModerationSnapshot } from '@/modules/reviews/application/review-publication';
import { reviewPublicationDocumentHref } from '@/modules/legal-documents/domain/legal-document-kind';
import { HiddenFields } from '@/shared/presentation/components/forms/ActionForm';
import type { reviewRows } from '../../../infra/office/reviews.queries';
import { officeHref, Panel, Status, when } from '../office-ui';
import { OfficeReviewAction } from './OfficeReviewActions';
import { updateReview } from './review-actions';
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
    confirmation: 'Текст и фото будут скрыты с сайта. Согласие сохранится.',
  },
  revokeConsent: {
    label: 'Зафиксировать отзыв согласия',
    pending: 'Фиксируем отзыв согласия…',
    confirmation:
      'Отзыв и фото будут скрыты. Повторная публикация по этому согласию будет недоступна.',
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
  const { canPublish, hasConsent } = review;

  const publication = review.publicationConsent?.author;
  const accepted = review.status === 'accepted';
  const canReject =
    review.status !== 'rejected' && (admin || !review.publishedAt);
  const canUnpublish = admin && Boolean(review.publishedAt);
  const canPublishNow = admin && accepted && canPublish && !review.publishedAt;
  const publicationHold = review.publicationConsent?.publicationHold;
  const expectedState = reviewModerationSnapshot(review);
  const fields = { reviewId: review.id, expectedState, operation: 'review' };

  const consentLabel = review.revokedAt
    ? 'Согласие отозвано'
    : hasConsent
      ? 'Согласие подтверждено'
      : hasConsentRecord
        ? 'Согласие не подтверждено'
        : 'Нет согласия на публикацию';

  function actionForm(action: keyof typeof actions) {
    const config: (typeof actions)[keyof typeof actions] = actions[action];
    const hidesAndRejects = action === 'reject' && Boolean(review.publishedAt);
    return (
      <div className={styles.reviewAction} data-review-action={action}>
        <OfficeReviewAction
          action={updateReview}
          requestId={review.requestId}
          submit={
            hidesAndRejects ? 'Снять с публикации и отклонить' : config.label
          }
          pendingLabel={config.pending}
          secondary={!('primary' in config && config.primary)}
          destructive={action === 'reject'}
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
          <HiddenFields fields={{ ...fields, action }} />
        </OfficeReviewAction>
      </div>
    );
  }

  const detail = !heading;
  const reason =
    publicationHold != null
      ? `Публикация заблокирована по требованию автора. ${publicationHold}`
      : !hasConsent
        ? 'Для публикации нужно действующее согласие на показ имени и фото.'
        : !canPublish
          ? 'Для публикации нужно имя автора.'
          : !accepted
            ? 'Сначала одобрите отзыв. Одобрение не публикует его на сайте.'
            : !admin
              ? 'Опубликовать может администратор.'
              : undefined;
  return (
    <Panel
      id={'review-' + review.id}
      title={
        <span className={styles.content}>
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
          <span className={styles.body}>
            {detail ? (
              author || 'Клиент'
            ) : (
              <Link
                className="office-text-link"
                href={officeHref('/admin/reviews/' + review.id, {
                  back: returnHref,
                })}
              >
                {author || 'Открыть отзыв'}
              </Link>
            )}
            <time dateTime={review.createdAt.toISOString()}>
              {when.format(review.createdAt)} МСК
            </time>
          </span>
        </span>
      }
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
      <p className={styles.text}>{review.text}</p>
      <div className={styles.footer}>
        <div className={styles.meta}>
          <div className={styles.requestMeta}>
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
          </div>
          <span className={hasConsent ? styles.confirmedConsent : undefined}>
            {consentLabel}
          </span>
        </div>
        {detail && (
          <div className={styles.conditions}>
            <h3>Согласие на публикацию</h3>
            {review.consentAt && (
              <p className="inline-meta">
                <span>Дата согласия</span>
                <time dateTime={review.consentAt.toISOString()}>
                  {when.format(review.consentAt)} МСК
                </time>
              </p>
            )}
            {publication && (
              <p className="inline-meta">
                <span>ФИО и почта</span>
                <span>{publication.fullName}</span>
                <span>{publication.email}</span>
              </p>
            )}
            {review.revokedAt && (
              <p className="inline-meta">
                <span>Отзыв согласия зафиксирован</span>
                <time dateTime={review.revokedAt.toISOString()}>
                  {when.format(review.revokedAt)} МСК
                </time>
              </p>
            )}
            {review.publicationDocumentId && (
              <Link
                className={`office-text-link ${styles.documentLink}`}
                href={reviewPublicationDocumentHref(
                  review.publicationDocumentId
                )}
                target="_blank"
                rel="noreferrer"
              >
                Редакция согласия №{review.publicationDocumentId}
              </Link>
            )}
            {publication && (
              <p>
                Показ имени: {publication.showName ? 'разрешён' : 'запрещён'}.
                Показ фото: {publication.showPhoto ? 'разрешён' : 'запрещён'}.
              </p>
            )}
            {publication?.restrictReuse && (
              <p>
                {review.publicationConsent?.restriction ||
                  'Повторное использование ограничено.'}
              </p>
            )}
            {publication && (
              <p className={styles.text}>
                Дополнительные условия: {publication.conditions || 'нет'}.
              </p>
            )}
          </div>
        )}
        {!review.publicPublishedAt && reason && (
          <p className={styles.actionNote}>{reason}</p>
        )}
        {!admin && review.publishedAt && (
          <p className={styles.actionNote}>
            Перед отклонением администратор должен снять отзыв с публикации.
          </p>
        )}
        {(!accepted || canReject || canPublishNow || canUnpublish) && (
          <div className={styles.group}>
            {detail && <h3>Действия с отзывом</h3>}
            <div className={styles.actions}>
              {canUnpublish && actionForm('unpublish')}
              {canPublishNow && actionForm('publish')}
              {!accepted && actionForm('accept')}
              {canReject && actionForm('reject')}
            </div>
          </div>
        )}
        {detail && hasConsentRecord && (
          <div className={styles.group}>
            <h3>Требование автора</h3>
            <p>
              Текст и фото исчезнут с сайта. Повторная публикация по этому
              согласию станет невозможна.
            </p>
            {actionForm('revokeConsent')}
          </div>
        )}
      </div>
    </Panel>
  );
}
