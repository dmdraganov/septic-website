import { OfficeListCount } from '@/modules/service-account/presentation/office/OfficeListCount';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { TableSkeleton } from '@/modules/service-account/presentation/office/office-ui';
import { OfficeFilterBar } from '@/modules/service-account/presentation/office/OfficeFilterBar';
import { OfficeSearchField } from '@/modules/service-account/presentation/office/OfficeSearchField';
import Link from 'next/link';
import { PackagePlus } from 'lucide-react';
import { officeProducts } from '@/modules/products/application/management/office-catalog';
import { type Search } from '@/modules/service-account/domain/office-search';
import {
  paginateOffice,
  rowTotal,
} from '@/modules/service-account/infra/office/pagination';
import { ActionField as Field } from '@/shared/presentation/components/forms/ActionForm';
import {
  DataTable,
  Empty,
  Heading,
  money,
  OfficePagination,
  officeHref,
  officeTableSort,
  Panel,
  Status,
} from '@/modules/service-account/presentation/office/office-ui';

export function OfficeCatalog({
  search: { draftDeleted, ...search },
}: {
  search: Search;
}) {
  const catalogColumns = [
    'Модель',
    'Последняя опубликованная цена',
    'Публикация',
    'Черновик',
  ];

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
      column: 'Последняя опубликованная цена',
      value: 'price-asc',
      label: 'Сначала дешевле',
      direction: 'ascending',
    },
    {
      column: 'Последняя опубликованная цена',
      value: 'price-desc',
      label: 'Сначала дороже',
      direction: 'descending',
    },
  ]);
  const table = {
    columns: catalogColumns,
    columnWidths: [32, 25, 22, 21],
    sortColumns: sorting.columns,
    numericColumns: [1],
  };
  const listPromise = paginateOffice(
    search,
    (limit, offset) => officeProducts(search).limit(limit).offset(offset),
    rowTotal
  );
  const filtered = search.q || search.publication;
  const publicationOptions = [
    { value: '', label: 'Все модели' },
    { value: 'published', label: 'Опубликованы' },
    { value: 'draft', label: 'Есть черновик' },
    { value: 'unpublished', label: 'Не опубликованы' },
    { value: 'archived', label: 'В архиве' },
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
            placeholder="ТАНОС 5"
          />
        }
        sort={sorting.options}
        sortInTable
        filters={[
          { name: 'q', label: 'Поиск' },
          {
            name: 'publication',
            label: 'Публикация',
            value: publicationOptions.find(
              ({ value }) => value === search.publication
            )?.label,
          },
        ]}
        advanced={
          <Field
            name="publication"
            label="Публикация"
            initial={search.publication}
            options={publicationOptions}
          />
        }
      />
      <Panel
        title="Модели"
        count={
          <OfficeListCount
            value={listPromise}
            resetKey={JSON.stringify(search)}
          />
        }
      >
        <AsyncRegion
          value={listPromise}
          resetKey={JSON.stringify(search)}
          fallback={<TableSkeleton {...table} />}
        >
          {(list) => {
            return (
              <>
                {list.rows.length ? (
                  <DataTable
                    {...table}
                    rows={list.rows.map(({ product, draft, draftName }) => ({
                      key: product.id,
                      cells: [
                        <div key="name">
                          <Link
                            key="name"
                            className="office-record-link"
                            href={officeHref(path + '/' + product.id, {
                              back: officeHref(path, search),
                            })}
                          >
                            {product.name}
                          </Link>
                          {draftName && draftName !== product.name && (
                            <small>Черновик: {draftName}</small>
                          )}
                        </div>,
                        product.publishedAt
                          ? money.format(Number(product.price))
                          : 'Пока нет',
                        <Status
                          key="status"
                          tone={
                            product.publishedAt && !product.deletedAt
                              ? 'good'
                              : 'neutral'
                          }
                        >
                          {product.deletedAt
                            ? 'Архив'
                            : product.publishedAt
                              ? 'Опубликована'
                              : 'Не опубликована'}
                        </Status>,
                        draft ? 'Есть изменения' : 'Нет',
                      ],
                    }))}
                  />
                ) : (
                  <Empty>
                    {filtered
                      ? 'Модели с такими условиями не найдены. Измените фильтры или сбросьте их.'
                      : 'Добавьте первую модель, чтобы подготовить карточку для сайта.'}
                  </Empty>
                )}
                <OfficePagination
                  path={path}
                  search={search}
                  pagination={list}
                />
              </>
            );
          }}
        </AsyncRegion>
      </Panel>
    </>
  );
}
