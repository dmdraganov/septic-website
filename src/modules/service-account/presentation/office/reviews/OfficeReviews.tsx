import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { LinesSkeleton } from '@/shared/presentation/components/DataSkeleton';
import Link from 'next/link';
import Image from 'next/image';
import { reviewRows } from '../../../infra/office/reviews.queries';
import {
  officeReturnHref,
  type Search,
} from '@/modules/service-account/domain/office-search';
import { reviewModerationSnapshot } from '@/modules/reviews/application/review-publication';
import { HiddenFields as Hidden } from '@/shared/presentation/components/forms/ActionForm';
import {
  OfficeReviewAction,
  OfficeReviewFeedback,
} from './OfficeReviewActions';
import {
  Empty,
  Heading,
  officeHref,
  OfficeViewNav,
  OfficePagination,
  Panel,
  Status,
  when,
} from '../office-ui';

const moderationLabels = {
  new: 'На модерации',
  accepted: 'Одобрен',
  rejected: 'Отклонён',
};

export function OfficeReviews({
  search,
  admin,
}: {
  search: Search;
  admin: boolean;
}) {
  const filter = search.view;
  const focused = Boolean(search.review);
  const back = officeReturnHref(search.back, [/^\/admin\/requests\/\d+$/]);
  const auditBack = admin
    ? officeReturnHref(search.back, ['/admin/audit'])
    : undefined;
  const listPromise = reviewRows(search);
  return (
    <>
      <Heading
        title={focused ? 'Отзыв' : 'Отзывы'}
        description="Проверьте отзыв, фотографию и согласие автора на публикацию."
        back={
          auditBack
            ? { href: auditBack, label: 'К журналу' }
            : back
              ? { href: back, label: 'К заявке' }
              : focused
                ? { href: '/admin/reviews', label: 'К списку отзывов' }
                : undefined
        }
      />
      <OfficeViewNav
        label="Списки отзывов"
        items={[
          {
            href: '/admin/reviews?view=new',
            label: 'На модерации',
            current: !focused && filter === 'new',
          },
          {
            href: '/admin/reviews',
            label: 'Все отзывы',
            current: !focused && filter !== 'new',
          },
        ]}
      />
      <AsyncRegion
        value={listPromise}
        resetKey={JSON.stringify(search)}
        fallback={<LinesSkeleton lines={6} />}
      >
        {(list) => {
          const reviews = list.rows;
          return (
            <>
              <OfficeReviewFeedback>
                {reviews.length ? (
                  <div className="office-stack">
                    {reviews.map((review) => {
                      const consent = Boolean(
                        review.consentAt &&
                        review.consentVersion &&
                        !review.revokedAt
                      );
                      const hasConsentLink = Boolean(review.consentTokenHash);
                      const expectedState = reviewModerationSnapshot(review);
                      return (
                        <div key={review.id} id={'review-' + review.id}>
                          <Panel
                            title={review.name ?? 'Клиент'}
                            action={
                              <div className="office-meta">
                                <Status
                                  tone={
                                    review.status === 'new'
                                      ? 'attention'
                                      : 'neutral'
                                  }
                                >
                                  {moderationLabels[review.status]}
                                </Status>
                                <Status
                                  tone={review.publishedAt ? 'good' : 'neutral'}
                                >
                                  {review.publishedAt
                                    ? 'На сайте'
                                    : 'Не опубликован'}
                                </Status>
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
                                    'Фото автора отзыва' +
                                    (review.name ? ' — ' + review.name : '')
                                  }
                                  width={88}
                                  height={88}
                                />
                              </a>
                              <div>
                                <p className="office-pre-wrap">{review.text}</p>
                                <small className="office-meta">
                                  <time
                                    dateTime={review.createdAt.toISOString()}
                                  >
                                    {when.format(review.createdAt)}
                                  </time>
                                  <span>{review.model ?? 'Без модели'}</span>
                                  <Link
                                    href={
                                      back ??
                                      officeHref(
                                        '/admin/requests/' + review.requestId,
                                        {
                                          back:
                                            officeHref(
                                              '/admin/reviews',
                                              search
                                            ) +
                                            '#review-' +
                                            review.id,
                                        }
                                      ) + '#review-invitation'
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
                                        : 'Ожидает согласия автора'}
                                  </Status>
                                </p>
                              </div>
                            </div>
                            {review.status === 'accepted' &&
                              !review.publishedAt && (
                                <p className="office-muted">
                                  {consent
                                    ? admin
                                      ? 'Отзыв готов к публикации.'
                                      : 'Отзыв готов. Опубликовать его может администратор.'
                                    : review.userId
                                      ? 'Попросите автора подтвердить согласие в личном кабинете.'
                                      : 'Попросите автора подтвердить согласие по ссылке.'}
                                </p>
                              )}
                            <div className="action-row">
                              {(
                                [
                                  review.status !== 'accepted' && [
                                    'accept',
                                    'Одобрить',
                                  ],
                                  review.status !== 'rejected' &&
                                    (admin || !review.publishedAt) && [
                                      'reject',
                                      review.publishedAt
                                        ? 'Снять с публикации и отклонить'
                                        : 'Отклонить',
                                    ],
                                  admin &&
                                    review.status === 'accepted' &&
                                    consent &&
                                    !review.publishedAt && [
                                      'publish',
                                      'Опубликовать',
                                    ],
                                  admin &&
                                    review.publishedAt && [
                                      'unpublish',
                                      'Снять с публикации',
                                    ],
                                  !review.userId && [
                                    'consentLink',
                                    hasConsentLink
                                      ? 'Перевыпустить ссылку на согласие'
                                      : 'Создать ссылку на согласие',
                                  ],
                                ] as const
                              )
                                .filter((item): item is string[] =>
                                  Array.isArray(item)
                                )
                                .map(([action, label]) => (
                                  <OfficeReviewAction
                                    key={action}
                                    submit={label}
                                    pendingLabel={
                                      action === 'publish'
                                        ? 'Публикуем…'
                                        : action === 'accept'
                                          ? 'Одобряем…'
                                          : action === 'reject'
                                            ? 'Отклоняем…'
                                            : action === 'unpublish'
                                              ? 'Снимаем с публикации…'
                                              : 'Готовим ссылку…'
                                    }
                                    secondary={
                                      action !== 'accept' &&
                                      action !== 'publish'
                                    }
                                    inline
                                    confirmation={
                                      action === 'publish'
                                        ? 'Текст и фото будут доступны посетителям сайта.'
                                        : action === 'unpublish'
                                          ? 'Текст и фото будут скрыты с сайта.'
                                          : action === 'reject'
                                            ? review.publishedAt
                                              ? 'Текст и фото будут скрыты с сайта. Отзыв получит статус «Отклонён».'
                                              : 'Отзыв получит статус «Отклонён» и уйдёт из очереди модерации.'
                                            : action === 'consentLink' &&
                                                hasConsentLink
                                              ? 'Прежняя ссылка для управления согласием перестанет работать. Передайте автору новую ссылку.'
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
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <Panel
                    title={
                      focused
                        ? 'Отзыв недоступен'
                        : filter === 'new'
                          ? 'На модерации'
                          : 'Отзывы'
                    }
                  >
                    <Empty>
                      {focused
                        ? 'Вернитесь к списку отзывов или к заявке.'
                        : filter === 'new'
                          ? 'Все отзывы в очереди проверены.'
                          : 'Отзывов пока нет.'}
                    </Empty>
                  </Panel>
                )}
                {!focused && (
                  <OfficePagination
                    path="/admin/reviews"
                    search={search}
                    pagination={list}
                  />
                )}
              </OfficeReviewFeedback>
            </>
          );
        }}
      </AsyncRegion>
    </>
  );
}
