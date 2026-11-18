import { OfficeFilterForm, OfficeFilterSubmit } from '../OfficeFilterForm';
import Link from 'next/link';
import { PackagePlus } from 'lucide-react';
import { officeProducts } from '@/modules/products/application/management/office-catalog';
import { type Search } from '../../../domain/office-search';
import { paginateOffice, rowTotal } from '../../../infra/office/pagination';
import { ActionField as Field } from '@/shared/presentation/components/forms/ActionForm';
import {
  DataTable,
  Empty,
  Heading,
  money,
  OfficePagination,
  officeHref,
  Panel,
  Status,
} from '../office-ui';

export async function OfficeCatalog({
  search: { draftDeleted, ...search },
}: {
  search: Search;
}) {
  const path = '/admin/catalog';
  const list = await paginateOffice(
    search,
    (limit, offset) => officeProducts(search).limit(limit).offset(offset),
    rowTotal
  );
  const filtered = search.q || search.publication;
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
      <OfficeFilterForm
        key={JSON.stringify(search)}
        className="office-filters"
        action={path}
      >
        <Field
          name="q"
          type="search"
          label="Поиск модели"
          initial={search.q}
          maxLength={100}
          placeholder="ТАНОС 5…"
        />
        <Field
          name="publication"
          label="Состояние"
          initial={search.publication}
          options={[
            { value: '', label: 'Все модели' },
            { value: 'published', label: 'Опубликованы' },
            { value: 'draft', label: 'Есть черновик' },
            { value: 'unpublished', label: 'Не опубликованы' },
            { value: 'archived', label: 'В архиве' },
          ]}
        />
        <OfficeFilterSubmit pendingLabel="Ищем…">Найти</OfficeFilterSubmit>
        {filtered && (
          <Link className="office-text-link" href={path}>
            Сбросить
          </Link>
        )}
      </OfficeFilterForm>
      <Panel title="Модели" count={list.total}>
        {list.rows.length ? (
          <DataTable
            columns={[
              'Модель',
              'Последняя опубликованная цена',
              'Публикация',
              'Черновик',
            ]}
            numericColumns={[1]}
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
      </Panel>
      <OfficePagination path={path} search={search} pagination={list} />
    </>
  );
}
