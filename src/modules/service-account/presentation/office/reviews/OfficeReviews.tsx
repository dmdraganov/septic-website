import { OfficeListCount } from '../OfficeListCount';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { LinesSkeleton } from '@/shared/presentation/components/DataSkeleton';
import { ActionField as Field } from '@/shared/presentation/components/forms/ActionForm';
import { OfficeFilterBar, recentFirstSort } from '../OfficeFilterBar';
import { OfficeSearchField } from '../OfficeSearchField';
import Link from 'next/link';
import Image from 'next/image';
import { reviewRows } from '../../../infra/office/reviews.queries';
import {
  officeReturnHref,
  type Search,
} from '@/modules/service-account/domain/office-search';
import { reviewModerationSnapshot } from '@/modules/reviews/application/review-publication';
import {
  hasNamedReviewConsent,
  hasReviewPublicationConsent,
} from '@/modules/reviews/domain/review-consent';
import { HiddenFields as Hidden } from '@/shared/presentation/components/forms/ActionForm';
import {
  OfficeReviewAction,
  OfficeReviewFeedback,
} from './OfficeReviewActions';
import { saveReviewConditions, updateReview } from './review-actions';
import {
  Empty,
  Heading,
  officeHref,
  DataTable,
  TableSkeleton,
  OfficePagination,
  Panel,
  Status,
  when,
} from '../office-ui';

const reviewPath = '/admin/reviews';
const moderationLabels = {
  new: 'На модерации',
  accepted: 'Одобрен',
  rejected: 'Отклонён',
};
const moderationOptions = [
  { value: '', label: 'Любой статус' },
  ...Object.entries(moderationLabels).map(([value, label]) => ({
    value,
    label,
  })),
];
const publicationOptions = [
  { value: '', label: 'Любое состояние' },
  { value: 'published', label: 'На сайте' },
  { value: 'unpublished', label: 'Не опубликован' },
];
const columns = ['Автор и отзыв', 'Модерация', 'Публикация', 'Дата, МСК'];

function ModerationStatus({
  status,
}: {
  status: keyof typeof moderationLabels;
}) {
  return (
    <Status tone={status === 'new' ? 'attention' : 'neutral'}>
      {moderationLabels[status]}
    </Status>
  );
}

function PublicationStatus({ publishedAt }: { publishedAt: Date | null }) {
  return (
    <Status tone={publishedAt ? 'good' : 'neutral'}>
      {publishedAt ? 'На сайте' : 'Не опубликован'}
    </Status>
  );
}

export function OfficeReviews({ search }: { search: Search }) {
  const { view, ...rest } = search;
  const filters: Search = {
    ...rest,
    moderation: rest.moderation ?? (view === 'new' ? 'new' : undefined),
  };
  const listPromise = reviewRows(filters);
  const resetKey = JSON.stringify(filters);
  return (
    <>
      <Heading
        title="Отзывы"
        description="Найдите отзыв и откройте его карточку для модерации."
      />
      <OfficeFilterBar
        action={reviewPath}
        label="Поиск и фильтры отзывов"
        search={filters}
        sort={recentFirstSort}
        filters={[
          { name: 'q', label: 'Поиск' },
          {
            name: 'moderation',
            label: 'Модерация',
            value: moderationOptions.find(
              ({ value }) => value === filters.moderation
            )?.label,
          },
          {
            name: 'publication',
            label: 'Публикация',
            value: publicationOptions.find(
              ({ value }) => value === filters.publication
            )?.label,
          },
        ]}
      >
        <OfficeSearchField
          name="q"
          label="Автор, текст или номер заявки"
          initial={filters.q}
          placeholder="Имя, фраза или №123"
        />
        <Field
          name="moderation"
          label="Модерация"
          initial={filters.moderation}
          options={moderationOptions}
        />
        <Field
          name="publication"
          label="Публикация"
          initial={filters.publication}
          options={publicationOptions}
        />
      </OfficeFilterBar>
      <Panel
        title="Список отзывов"
        count={<OfficeListCount value={listPromise} resetKey={resetKey} />}
      >
        <AsyncRegion
          value={listPromise}
          resetKey={resetKey}
          fallback={<TableSkeleton columns={columns} />}
        >
          {(list) =>
            list.rows.length ? (
              <>
                <DataTable
                  columns={columns}
                  rows={list.rows.map((review) => ({
                    key: review.id,
                    id: 'review-' + review.id,
                    cells: [
                      <div key="review" className="office-review-summary">
                        <Link
                          className="office-record-link"
                          href={officeHref(reviewPath + '/' + review.id, {
                            back:
                              officeHref(reviewPath, {
                                ...filters,
                                page:
                                  list.page > 1 ? String(list.page) : undefined,
                              }) +
                              '#review-' +
                              review.id,
                          })}
                        >
                          {review.name ?? 'Клиент'} · заявка №{review.requestId}
                        </Link>
                        <p className="office-review-excerpt">{review.text}</p>
                      </div>,
                      <ModerationStatus
                        key="moderation"
                        status={review.status}
                      />,
                      <PublicationStatus
                        key="publication"
                        publishedAt={review.publicPublishedAt}
                      />,
                      <time
                        key="date"
                        dateTime={review.createdAt.toISOString()}
                      >
                        {when.format(review.createdAt)}
                      </time>,
                    ],
                  }))}
                />
                <OfficePagination
                  path={reviewPath}
                  search={filters}
                  pagination={list}
                />
              </>
            ) : (
              <Empty>
                {filters.q || filters.moderation || filters.publication
                  ? 'По этим условиям ничего не найдено. Измените запрос или сбросьте фильтры.'
                  : 'Отзывов пока нет.'}
              </Empty>
            )
          }
        </AsyncRegion>
      </Panel>
    </>
  );
}

export function OfficeReviewDetail({
  id,
  search,
  admin,
}: {
  id: string;
  search: Search;
  admin: boolean;
}) {
  const requestBack = officeReturnHref(search.back, [
    /^\/admin\/requests\/\d+$/,
  ]);
  const auditBack = admin
    ? officeReturnHref(search.back, ['/admin/audit'])
    : undefined;
  const listBack = officeReturnHref(search.back, [reviewPath]);
  return (
    <>
      <Heading
        title="Отзыв"
        back={
          requestBack
            ? { href: requestBack, label: 'К заявке' }
            : auditBack
              ? { href: auditBack, label: 'К журналу' }
              : { href: listBack ?? reviewPath, label: 'К списку отзывов' }
        }
      />
      <AsyncRegion
        value={reviewRows({}, id)}
        resetKey={id}
        fallback={<LinesSkeleton lines={6} />}
      >
        {({ rows: [review] }) =>
          review ? (
            <OfficeReviewFeedback>
              <ReviewModeration
                review={review}
                admin={admin}
                requestBack={requestBack}
                reviewBack={listBack ?? auditBack}
              />
            </OfficeReviewFeedback>
          ) : (
            <Panel title="Отзыв недоступен">
              <Empty>Вернитесь к списку отзывов или к заявке.</Empty>
            </Panel>
          )
        }
      </AsyncRegion>
    </>
  );
}

function ReviewModeration({
  review,
  admin,
  requestBack,
  reviewBack,
}: {
  review: Awaited<ReturnType<typeof reviewRows>>['rows'][number];
  admin: boolean;
  requestBack?: string;
  reviewBack?: string;
}) {
  const canRevoke = Boolean(
    review.consentAt && review.consentVersion && !review.revokedAt
  );
  const consent =
    canRevoke &&
    hasReviewPublicationConsent(
      review.consentVersion,
      review.publicationConsent
    );
  const publication = review.publicationConsent?.author;
  const expectedState = reviewModerationSnapshot(review);
  const canPublish =
    canRevoke &&
    Boolean(review.name?.trim()) &&
    hasNamedReviewConsent(review.consentVersion, review.publicationConsent);
  return (
    <Panel
      title={review.name ?? 'Клиент'}
      id={'review-' + review.id}
      action={
        <div className="office-meta">
          <ModerationStatus status={review.status} />
          <PublicationStatus publishedAt={review.publicPublishedAt} />
        </div>
      }
    >
      <div className="office-review">
        <a
          href={'/api/admin' + review.avatar}
          target="_blank"
          rel="noreferrer"
          aria-label="Открыть фото автора отзыва в новой вкладке"
        >
          <Image
            unoptimized
            src={'/api/admin' + review.avatar}
            alt={
              'Фото автора отзыва' + (review.name ? ' — ' + review.name : '')
            }
            width={88}
            height={88}
          />
        </a>
        <div>
          <p className="office-pre-wrap">{review.text}</p>
          <small className="office-meta">
            <time dateTime={review.createdAt.toISOString()}>
              {when.format(review.createdAt)}
            </time>
            <span>{review.model ?? 'Без модели'}</span>
            <Link
              href={
                requestBack ??
                officeHref('/admin/requests/' + review.requestId, {
                  back: officeHref(reviewPath + '/' + review.id, {
                    back: reviewBack,
                  }),
                }) + '#review-invitation'
              }
            >
              Заявка №{review.requestId}
            </Link>
          </small>
          <p>
            <Status tone={consent ? 'good' : 'neutral'}>
              {consent
                ? 'Согласие подтверждено'
                : review.revokedAt
                  ? 'Согласие отозвано'
                  : canRevoke
                    ? 'Согласие требует обновления'
                    : 'Нет согласия на публикацию'}
            </Status>
          </p>
          {publication && (
            <div className="office-muted">
              <p>
                Подтверждение автора · {publication.fullName} ·{' '}
                {publication.email}
              </p>
              {review.publicationDocumentId && (
                <Link
                  className="office-text-link"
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
              <p>
                Разрешено показать текст, дату и модель
                {publication.showName ? ', имя' : ''}
                {publication.showPhoto ? ', фото' : ''}.
              </p>
              {publication.restrictReuse && (
                <p>{review.publicationConsent?.restriction}</p>
              )}
              {publication.conditions && (
                <p className="office-pre-wrap">{publication.conditions}</p>
              )}
            </div>
          )}
        </div>
      </div>
      {review.status === 'accepted' && canPublish && !review.publishedAt && (
        <p className="office-muted">
          {admin
            ? 'Отзыв готов к публикации.'
            : 'Отзыв готов. Опубликовать его может администратор.'}
        </p>
      )}
      {admin && canPublish && !review.publishedAt && (
        <details>
          <summary>Согласованные условия публикации</summary>
          <OfficeReviewAction
            action={saveReviewConditions}
            submit="Сохранить условия"
            pendingLabel="Сохраняем условия…"
            secondary
          >
            <Hidden
              fields={{
                operation: 'recordReviewPublicationConditions',
                reviewId: review.id,
                expectedState,
              }}
            />
            <Field
              label="Условия автора"
              name="conditions"
              type="textarea"
              initial={publication?.conditions}
              required
              maxLength={400}
              hint="Укажите согласованный с автором текст для публикации рядом с отзывом."
            />
            <Field
              label="Подтверждение автора"
              name="confirmationReference"
              required
              maxLength={200}
              hint="Укажите дату и тему письма или ссылку на подтверждение. Это увидят только сотрудники."
            />
          </OfficeReviewAction>
        </details>
      )}
      <div className="action-row">
        {(
          [
            review.status !== 'accepted' && ['accept', 'Одобрить'],
            review.status !== 'rejected' &&
              (admin || !review.publishedAt) && [
                'reject',
                review.publishedAt
                  ? 'Снять с публикации и отклонить'
                  : 'Отклонить',
              ],
            admin &&
              review.status === 'accepted' &&
              canPublish &&
              !review.publishedAt && ['publish', 'Опубликовать'],
            admin && review.publishedAt && ['unpublish', 'Снять с публикации'],
            canRevoke && ['revokeConsent', 'Зафиксировать отзыв согласия'],
          ] as const
        )
          .filter((item): item is string[] => Array.isArray(item))
          .map(([action, label]) => (
            <OfficeReviewAction
              key={action}
              action={updateReview}
              submit={label}
              pendingLabel={
                action === 'revokeConsent'
                  ? 'Фиксируем отзыв…'
                  : action === 'publish'
                    ? 'Публикуем…'
                    : action === 'accept'
                      ? 'Одобряем…'
                      : action === 'reject'
                        ? 'Отклоняем…'
                        : 'Снимаем с публикации…'
              }
              secondary={action !== 'accept' && action !== 'publish'}
              inline
              confirmation={
                action === 'revokeConsent'
                  ? 'Зафиксируйте отзыв согласия, если автор потребовал прекратить публикацию. Отзыв и фото будут скрыты, разрешение на публикацию прекратит действовать.'
                  : action === 'publish'
                    ? 'Посетителям станут видны имя, фото, текст, дата и модель, если она указана в заявке. Проверьте согласие автора и согласованные условия.'
                    : action === 'unpublish'
                      ? 'Текст и фото будут скрыты с сайта.'
                      : action === 'reject'
                        ? review.publishedAt
                          ? 'Текст и фото будут скрыты с сайта. Отзыв получит статус «Отклонён».'
                          : 'Отзыв получит статус «Отклонён» и уйдёт из очереди модерации.'
                        : undefined
              }
            >
              <Hidden
                fields={{
                  operation: 'review',
                  reviewId: review.id,
                  expectedState,
                  action,
                }}
              />
            </OfficeReviewAction>
          ))}
      </div>
    </Panel>
  );
}
