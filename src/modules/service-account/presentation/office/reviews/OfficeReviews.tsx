import Link from 'next/link';
import Image from 'next/image';
import { reviewRows } from '../../../infra/office/reviews.queries';
import { type Search } from '@/modules/service-account/domain/office-search';
import { HiddenFields as Hidden } from '@/shared/presentation/components/forms/ActionForm';
import { OfficeForm } from '../OfficeForm';
import { officeAction } from '../office-actions';
import {
  Empty,
  Heading,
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

export async function OfficeReviews({
  search,
  admin,
}: {
  search: Search;
  admin: boolean;
}) {
  const filter = search.view;
  const list = await reviewRows(search);
  const reviews = list.rows;
  return (
    <>
      <Heading
        title="Отзывы"
        description="Проверьте отзыв, фотографию и согласие автора на публикацию."
      />
      <nav className="office-tabs" aria-label="Списки отзывов">
        <Link
          href="/admin/reviews?view=new"
          aria-current={filter === 'new' ? 'page' : undefined}
        >
          На модерации
        </Link>
        <Link
          href="/admin/reviews"
          aria-current={filter !== 'new' ? 'page' : undefined}
        >
          Все отзывы
        </Link>
      </nav>
      {reviews.length ? (
        <div className="office-stack">
          {reviews.map((review) => {
            const consent = Boolean(review.consentAt && !review.revokedAt);
            return (
              <div key={review.id} id={'review-' + review.id}>
                <Panel
                  title={review.name ?? 'Клиент'}
                  action={
                    <Status
                      tone={
                        review.publishedAt
                          ? 'good'
                          : review.status === 'new'
                            ? 'attention'
                            : 'neutral'
                      }
                    >
                      {review.publishedAt
                        ? 'Опубликован'
                        : moderationLabels[review.status]}
                    </Status>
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
                        <time dateTime={review.createdAt.toISOString()}>
                          {when.format(review.createdAt)}
                        </time>
                        <span>{review.model ?? 'Без модели'}</span>
                        <Link href={'/admin/requests/' + review.requestId}>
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
                          consent &&
                          !review.publishedAt && ['publish', 'Опубликовать'],
                        admin &&
                          review.publishedAt && [
                            'unpublish',
                            'Снять с публикации',
                          ],
                        !review.userId && ['consentLink', 'Ссылка для автора'],
                      ] as const
                    )
                      .filter((item): item is string[] => Array.isArray(item))
                      .map(([action, label]) => (
                        <OfficeForm
                          key={action}
                          action={officeAction}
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
                            action !== 'accept' && action !== 'publish'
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
                                  : undefined
                          }
                        >
                          <Hidden
                            fields={{
                              operation: 'review',
                              reviewId: review.id,
                              action,
                            }}
                          />
                        </OfficeForm>
                      ))}
                  </div>
                </Panel>
              </div>
            );
          })}
        </div>
      ) : (
        <Panel title={filter === 'new' ? 'На модерации' : 'Отзывы'}>
          <Empty>В этом списке пока нет отзывов.</Empty>
        </Panel>
      )}
      <OfficePagination
        path="/admin/reviews"
        search={search}
        pagination={list}
      />
    </>
  );
}
