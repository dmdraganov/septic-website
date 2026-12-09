import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { ActionField as Field } from '@/shared/presentation/components/forms/ActionForm';
import {
  officeReturnHref,
  type Search,
} from '@/modules/service-account/domain/office-search';
import { reviewRows } from '../../../infra/office/reviews.queries';
import { OfficeFilterBar, recentFirstSort } from '../OfficeFilterBar';
import { OfficeListCount } from '../OfficeListCount';
import { OfficeSearchField } from '../OfficeSearchField';
import {
  Empty,
  Heading,
  officeHref,
  OfficePagination,
  OfficeViewNav,
  Panel,
} from '../office-ui';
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
const readyOption = { value: 'ready', label: 'Готовы к публикации' };

export function OfficeReviews({
  search,
  admin,
}: {
  search: Search;
  admin: boolean;
}) {
  const { view, ...rest } = search;
  const filters: Search = {
    ...rest,
    moderation:
      rest.publication === 'ready'
        ? undefined
        : (rest.moderation ?? (view === 'new' ? 'new' : undefined)),
    publication:
      !admin && rest.publication === 'ready' ? undefined : rest.publication,
  };
  const availablePublication = admin
    ? [...publicationOptions, readyOption]
    : publicationOptions;
  const listPromise = reviewRows(filters);
  const resetKey = JSON.stringify(filters);
  return (
    <>
      <Heading title="Отзывы" />
      {admin && (
        <OfficeViewNav
          label="Очереди отзывов"
          items={[
            {
              href: reviewPath,
              label: 'Все отзывы',
              current: !filters.publication && !filters.moderation,
            },
            {
              href: officeHref(reviewPath, { moderation: 'new' }),
              label: 'На модерации',
              current: filters.moderation === 'new',
            },
            {
              href: officeHref(reviewPath, { publication: 'ready' }),
              label: readyOption.label,
              current: filters.publication === 'ready',
            },
          ]}
        />
      )}
      <OfficeFilterBar
        action={reviewPath}
        label="Поиск и фильтры отзывов"
        search={filters}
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
            value: availablePublication.find(
              ({ value }) => value === filters.publication
            )?.label,
          },
        ]}
        advanced={
          <>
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
              options={availablePublication}
            />
          </>
        }
      />
      <section className={styles.list} aria-labelledby="office-review-list">
        <h2
          className={`office-count-heading ${styles.listTitle}`}
          id="office-review-list"
        >
          Список отзывов
          <span className="office-panel-count">
            <span className="sr-only">Всего: </span>
            <OfficeListCount value={listPromise} resetKey={resetKey} />
          </span>
        </h2>
        <OfficeReviewFeedback key={resetKey}>
          <AsyncRegion
            value={listPromise}
            resetKey={resetKey}
            fallback={<OfficeReviewCardSkeleton heading="h3" />}
          >
            {(list) => {
              if (!list.rows.length) {
                return (
                  <Empty>
                    {filters.publication === 'ready' && !filters.q
                      ? 'Нет одобренных отзывов с действующим разрешением на показ имени и фото.'
                      : filters.q || filters.moderation || filters.publication
                        ? 'По этим условиям ничего не найдено. Измените запрос или сбросьте фильтры.'
                        : 'Отзывов пока нет.'}
                  </Empty>
                );
              }
              const listHref = officeHref(reviewPath, {
                ...filters,
                page: list.page > 1 ? String(list.page) : undefined,
              });
              return (
                <>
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
                  <OfficePagination
                    path={reviewPath}
                    search={filters}
                    pagination={list}
                  />
                </>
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
        fallback={<OfficeReviewCardSkeleton />}
      >
        {({ rows: [review] }) =>
          review ? (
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
          )
        }
      </AsyncRegion>
    </>
  );
}
