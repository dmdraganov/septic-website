import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { ActionField as Field } from '@/shared/presentation/components/forms/ActionForm';
import { officeReturnHref, type Search } from '@/shared/domain/office-search';
import {
  reviewCounts,
  reviewRows,
} from '../../../infra/office/reviews.queries';
import { OfficeFilterBar, recentFirstSort } from '../OfficeFilterBar';
import { OfficeResults, officeResultsKey } from '../OfficeResults';
import { OfficeSearchField } from '../OfficeSearchField';
import { Empty, Heading, officeHref, OfficeViewNav, Panel } from '../office-ui';
import { OfficeReviewFeedback } from './OfficeReviewActions';
import {
  OfficeReviewCard,
  OfficeReviewCardSkeleton,
  moderationLabels,
} from './OfficeReviewCard';
import styles from './reviews.module.css';

const reviewPath = '/admin/reviews';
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

export function OfficeReviews({
  search,
  admin,
}: {
  search: Search;
  admin: boolean;
}) {
  const { q, sort, pageSize, page } = search;
  const base = { q, sort, pageSize };
  const ready = admin && search.publication === 'ready';
  const pending = !ready && search.moderation === 'new';
  const queue = ready
    ? { publication: 'ready' }
    : pending
      ? { moderation: 'new' }
      : {};
  const filters: Search = {
    ...base,
    page,
    moderation: ready ? undefined : search.moderation,
    publication: ready
      ? 'ready'
      : publicationOptions.find((option) => option.value === search.publication)
          ?.value,
  };
  const listPromise = reviewRows(filters);
  const resetKey = officeResultsKey(filters);
  return (
    <>
      <Heading title="Отзывы" />
      <AsyncRegion
        value={reviewCounts(filters, admin)}
        resetKey={q}
        fallback={<p>Считаем отзывы…</p>}
      >
        {(counts) => (
          <OfficeViewNav
            label="Очереди отзывов"
            items={[
              {
                href: officeHref(reviewPath, base),
                label: `Все (${counts.all})`,
                current: !pending && !ready,
              },
              {
                href: officeHref(reviewPath, {
                  moderation: 'new',
                  ...base,
                }),
                label: `На модерации (${counts.pending})`,
                current: pending,
              },
              ...(admin
                ? [
                    {
                      href: officeHref(reviewPath, {
                        publication: 'ready',
                        ...base,
                      }),
                      label: `Готовы к публикации (${counts.ready})`,
                      current: ready,
                    },
                  ]
                : []),
            ]}
          />
        )}
      </AsyncRegion>
      <OfficeFilterBar
        action={reviewPath}
        label="Поиск и фильтры отзывов"
        search={filters}
        context={queue}
        reset={queue}
        searchField={
          <OfficeSearchField
            name="q"
            label="Автор, текст или номер заявки"
            initial={filters.q}
            placeholder="Имя, фраза или №123"
          />
        }
        sort={recentFirstSort}
        filters={[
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
        advanced={
          !ready && (
            <>
              {!pending && (
                <Field
                  name="moderation"
                  label="Модерация"
                  initial={filters.moderation}
                  options={moderationOptions}
                />
              )}
              <Field
                name="publication"
                label="Публикация"
                initial={filters.publication}
                options={publicationOptions}
              />
            </>
          )
        }
      />
      <section
        id="office-results"
        className={styles.list}
        aria-labelledby="office-review-list"
      >
        <h2 className="sr-only" id="office-review-list">
          Список отзывов
        </h2>
        <OfficeReviewFeedback key={resetKey}>
          <AsyncRegion
            value={listPromise}
            resetKey={resetKey}
            fallback={<OfficeReviewCardSkeleton heading="h3" />}
          >
            {(list) => {
              const listHref = officeHref(reviewPath, {
                ...filters,
                page: list.page > 1 ? String(list.page) : undefined,
              });
              return (
                <OfficeResults
                  path={reviewPath}
                  search={filters}
                  pagination={list}
                >
                  {list.rows.length ? (
                    <ul className={styles.list} role="list">
                      {list.rows.map((review) => (
                        <li key={review.id}>
                          <OfficeReviewCard
                            review={review}
                            admin={admin}
                            heading="h3"
                            returnHref={listHref + '#review-' + review.id}
                          />
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <Empty>
                      {filters.publication === 'ready' && !filters.q
                        ? 'Нет одобренных отзывов с действующим разрешением на показ имени и фото.'
                        : filters.q || filters.moderation || filters.publication
                          ? 'По этим условиям ничего не найдено. Измените запрос или сбросьте фильтры.'
                          : 'Отзывов пока нет.'}
                    </Empty>
                  )}
                </OfficeResults>
              );
            }}
          </AsyncRegion>
        </OfficeReviewFeedback>
      </section>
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
      <AsyncRegion
        value={reviewRows({}, id)}
        resetKey={id}
        fallback={<OfficeReviewCardSkeleton />}
      >
        {({ rows: [review] }) => (
          <>
            <Heading
              title={review ? `Отзыв по заявке №${review.requestId}` : 'Отзыв'}
              back={
                requestBack
                  ? { href: requestBack, label: 'К заявке' }
                  : auditBack
                    ? { href: auditBack, label: 'К журналу' }
                    : {
                        href: listBack ?? reviewPath,
                        label: 'К списку отзывов',
                      }
              }
            />
            {review ? (
              <OfficeReviewFeedback>
                <OfficeReviewCard
                  review={review}
                  admin={admin}
                  requestBack={requestBack}
                  returnHref={officeHref(reviewPath + '/' + review.id, {
                    back: listBack ?? auditBack,
                  })}
                />
              </OfficeReviewFeedback>
            ) : (
              <Panel title="Отзыв недоступен">
                <Empty>Вернитесь к списку отзывов или к заявке.</Empty>
              </Panel>
            )}
          </>
        )}
      </AsyncRegion>
    </>
  );
}
