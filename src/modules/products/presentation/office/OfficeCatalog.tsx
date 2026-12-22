import { OfficeRecordCard } from '@/modules/service-account/presentation/office/components/OfficeRecordCard';
import {
  OfficeResults,
  officeResultsId,
  officeResultsKey,
} from '@/modules/service-account/presentation/office/OfficeResults';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { TableSkeleton } from '@/modules/service-account/presentation/office/office-ui';
import { OfficeFilterBar } from '@/modules/service-account/presentation/office/OfficeFilterBar';
import { OfficeSearchField } from '@/modules/service-account/presentation/office/OfficeSearchField';
import Link from 'next/link';
import { PackagePlus } from 'lucide-react';
import { officeProducts } from '@/modules/products/application/management/office-catalog';
import { type Search } from '@/shared/domain/office-search';
import { paginateOffice, rowTotal } from '@/shared/infra/db/office-pagination';
import { ActionField as Field } from '@/shared/presentation/components/forms/ActionForm';
import {
  DataTable,
  Empty,
  Heading,
  money,
  officeHref,
  officeTableSort,
  Panel,
  Status,
} from '@/modules/service-account/presentation/office/office-ui';
import styles from './office-catalog.module.css';
import { formatProductDischarge } from '../ui/lib/format';

export function OfficeCatalog({
  search: { draftDeleted, ...input },
}: {
  search: Search;
}) {
  const search =
    input.publication === 'draft'
      ? { ...input, publication: undefined, draft: input.draft || 'yes' }
      : input;
  const catalogColumns = ['Модель', 'Цена', 'Публикация'];

  const path = '/admin/catalog';
  const sorting = officeTableSort(path, search, [
    {
      column: 'Модель',
      value: '',
      label: 'По названию А–Я',
      direction: 'ascending',
    },
    {
      column: 'Модель',
      value: 'name-desc',
      label: 'По названию Я–А',
      direction: 'descending',
    },
    {
      column: 'Цена',
      value: 'price-asc',
      label: 'Сначала дешевле',
      direction: 'ascending',
    },
    {
      column: 'Цена',
      value: 'price-desc',
      label: 'Сначала дороже',
      direction: 'descending',
    },
  ]);
  const table = {
    cardLayout: 'standard' as const,
    columns: catalogColumns,
    columnWidths: [46, 26, 28],
    sortColumns: sorting.columns,
    numericColumns: [1],
  };
  const listPromise = paginateOffice(
    search,
    (limit, offset) => officeProducts(search).limit(limit).offset(offset),
    rowTotal
  );
  const filtered =
    search.q || search.publication || search.draft || search.recommendation;
  const publicationOptions = [
    { value: '', label: 'Все модели' },
    { value: 'published', label: 'Опубликованы' },
    { value: 'unpublished', label: 'Не опубликованы' },
    { value: 'archived', label: 'В архиве' },
  ];
  const draftOptions = [
    { value: '', label: 'Все модели' },
    { value: 'yes', label: 'Есть черновик' },
    { value: 'no', label: 'Без черновика' },
  ];
  const recommendationOptions = [
    { value: '', label: 'Все модели' },
    { value: 'yes', label: 'Да' },
    { value: 'no', label: 'Нет' },
  ];
  return (
    <>
      <Heading
        title="Каталог"
        description="Карточки септиков, фотографии и публикация на сайте."
        action={
          <Link
            className="action-button"
            href={officeHref(path + '/new', { back: officeHref(path, search) })}
          >
            <PackagePlus size={19} aria-hidden />
            Новая модель
          </Link>
        }
      />
      {draftDeleted === '1' && (
        <p className="action-message" role="status">
          Черновик удалён.
        </p>
      )}
      <OfficeFilterBar
        action={path}
        label="Поиск и фильтры каталога"
        search={search}
        searchField={
          <OfficeSearchField
            name="q"
            label="Поиск модели"
            initial={search.q}
            placeholder="Найти модель…"
          />
        }
        sort={sorting.options}
        sortInTable="standard"
        filters={[
          { name: 'q', label: 'Поиск' },
          {
            name: 'publication',
            label: 'Публикация',
            value: publicationOptions.find(
              ({ value }) => value === search.publication
            )?.label,
          },
          {
            name: 'draft',
            label: 'Черновик',
            value: draftOptions.find(({ value }) => value === search.draft)
              ?.label,
          },
          {
            name: 'recommendation',
            label: 'На главной',
            value: recommendationOptions.find(
              ({ value }) => value === search.recommendation
            )?.label,
          },
        ]}
        advanced={
          <>
            <Field
              name="publication"
              label="Публикация"
              initial={search.publication}
              options={publicationOptions}
            />
            <Field
              name="draft"
              label="Черновик"
              initial={search.draft}
              options={draftOptions}
            />
            <Field
              name="recommendation"
              label="На главной"
              initial={search.recommendation}
              options={recommendationOptions}
            />
          </>
        }
      />
      <Panel title="Модели" id={officeResultsId}>
        <AsyncRegion
          value={listPromise}
          resetKey={officeResultsKey(search)}
          fallback={<TableSkeleton {...table} />}
        >
          {(list) => {
            return (
              <OfficeResults path={path} search={search} pagination={list}>
                {list.rows.length ? (
                  <DataTable
                    {...table}
                    rows={list.rows.map(
                      ({ product, draft, displayName, displayDischarge }) => {
                        const published =
                          product.publishedAt && !product.deletedAt;
                        const title = (
                          <Link
                            className="office-record-link"
                            href={officeHref(path + '/' + product.id, {
                              back:
                                officeHref(path, search) +
                                `#product-${product.id}`,
                            })}
                          >
                            {displayName}
                          </Link>
                        );
                        const model = (
                          <>
                            <small>
                              {formatProductDischarge({
                                dischargeType: displayDischarge,
                              })}{' '}
                              отвод
                            </small>
                            {product.publishedAt &&
                              displayName !== product.name && (
                                <small>
                                  {published ? 'На сайте' : 'В архиве'}:{' '}
                                  {product.name}
                                </small>
                              )}
                          </>
                        );
                        const tags =
                          draft || (published && product.recommended) ? (
                            <div className={styles.publicationTags}>
                              {draft && <Status>Есть черновик</Status>}
                              {published && product.recommended && (
                                <Status>На главной</Status>
                              )}
                            </div>
                          ) : null;
                        const price = (
                          <div className={styles.price}>
                            {product.publishedAt ? (
                              <>
                                <small>
                                  {published
                                    ? 'Цена на сайте'
                                    : 'Последняя цена'}
                                </small>
                                <span>
                                  {money.format(Number(product.price))}
                                </span>
                              </>
                            ) : (
                              'Не публиковалась'
                            )}
                          </div>
                        );
                        const status = (
                          <Status tone={published ? 'good' : 'neutral'}>
                            {product.deletedAt
                              ? 'Архив'
                              : published
                                ? 'Опубликована'
                                : 'Не опубликована'}
                          </Status>
                        );
                        return {
                          key: product.id,
                          id: `product-${product.id}`,
                          cells: [
                            <div key="name">
                              {title}
                              {model}
                              {tags}
                            </div>,
                            price,
                            status,
                          ],
                          card: (
                            <OfficeRecordCard title={title} status={status}>
                              <div>{model}</div>
                              {price}
                              {tags}
                            </OfficeRecordCard>
                          ),
                        };
                      }
                    )}
                  />
                ) : (
                  <Empty>
                    {filtered
                      ? 'Модели с такими условиями не найдены. Измените фильтры или сбросьте их.'
                      : 'Добавьте первую модель, чтобы подготовить карточку для сайта.'}
                  </Empty>
                )}
              </OfficeResults>
            );
          }}
        </AsyncRegion>
      </Panel>
    </>
  );
}
