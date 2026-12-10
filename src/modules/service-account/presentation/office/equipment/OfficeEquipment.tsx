import {
  OfficeResults,
  officeResultsId,
  officeResultsKey,
} from '../OfficeResults';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { TableSkeleton } from '../office-ui';
import { OfficeFilterBar, officeFilterPeriod } from '../OfficeFilterBar';
import { OfficeSearchField } from '../OfficeSearchField';
import Link from 'next/link';
import { OfficeDateField } from '../OfficeDateField';
import {
  officeDateRangeError,
  parseOfficeDate,
} from '../../../domain/office-date';
import { moscowDate } from '../../../domain/service-account';
import { equipmentList } from '../../../infra/office/equipment.queries';
import { type Search } from '@/shared/domain/office-search';
import {
  DataTable,
  Empty,
  Heading,
  OfficeViewNav,
  OfficeDate,
  officeHref,
  officeTableSort,
  Panel,
  Status,
} from '../office-ui';

export function OfficeEquipment({ search }: { search: Search }) {
  const equipmentColumns = [
    'Модель установки',
    '№ установки',
    'Клиент',
    'Объект',
    'Следующее обслуживание',
  ];

  const listPromise = equipmentList(search);

  const today = moscowDate();
  const path = '/admin/equipment';
  const sorting = officeTableSort(path, search, [
    {
      column: 'Следующее обслуживание',
      value: '',
      label: 'Сначала ближайшее обслуживание',
      direction: 'ascending',
    },
    {
      column: 'Следующее обслуживание',
      value: 'service-desc',
      label: 'Сначала позднее обслуживание',
      direction: 'descending',
    },
    {
      column: '№ установки',
      value: 'newest',
      label: 'Сначала добавленные установки',
      direction: 'descending',
    },
    {
      column: '№ установки',
      value: 'oldest',
      label: 'Сначала ранее добавленные установки',
      direction: 'ascending',
    },
    {
      column: 'Модель установки',
      value: 'name',
      label: 'По названию А–Я',
      direction: 'ascending',
    },
    {
      column: 'Модель установки',
      value: 'name-desc',
      label: 'По названию Я–А',
      direction: 'descending',
    },
  ]);
  const table = {
    columns: equipmentColumns,
    columnWidths: [25, 13, 16, 23, 23],
    sortColumns: sorting.columns,
    numericColumns: [1],
  };
  const href = officeHref(path, search);
  const dateError = officeDateRangeError(
    search.from,
    search.to,
    parseOfficeDate(search.from),
    parseOfficeDate(search.to)
  );
  return (
    <>
      <Heading
        title="Оборудование"
        description="Карточки установок и сроки следующего обслуживания."
        action={
          <Link className="action-button" href="/admin/equipment/new">
            Добавить установку
          </Link>
        }
      />
      <OfficeViewNav
        label="Списки оборудования"
        items={[
          {
            href: officeHref(path, {
              ...search,
              view: undefined,
              page: undefined,
            }),
            label: 'Все установки',
            current: search.view !== 'overdue',
          },
          {
            href: officeHref(path, {
              ...search,
              view: 'overdue',
              page: undefined,
            }),
            label: 'Просрочено обслуживание',
            current: search.view === 'overdue',
          },
        ]}
      />
      <OfficeFilterBar
        action={path}
        label="Поиск и фильтры оборудования"
        search={search}
        searchField={
          <OfficeSearchField
            name="q"
            label="Поиск установки"
            initial={search.q}
            placeholder="Адрес, телефон или серийный номер"
          />
        }
        sort={sorting.options}
        sortInTable
        reset={{ view: search.view }}
        context={{ view: search.view, customer: search.customer }}
        filters={[
          { name: 'q', label: 'Поиск' },
          {
            name: 'customer',
            label: 'Аккаунт клиента',
            value: '№' + search.customer,
          },
          {
            name: 'from',
            related: ['to'],
            label: 'Срок обслуживания',
            value: officeFilterPeriod(search.from, search.to),
          },
        ]}
        openAdvanced={Boolean(dateError)}
        advanced={
          <>
            <OfficeDateField
              name="from"
              label="Обслуживание с"
              initial={search.from}
              error={
                dateError?.field === 'from' ? dateError.message : undefined
              }
            />
            <OfficeDateField
              name="to"
              label="Обслуживание по"
              initial={search.to}
              error={dateError?.field === 'to' ? dateError.message : undefined}
            />
          </>
        }
      />
      <Panel title="Установки" id={officeResultsId}>
        <AsyncRegion
          value={listPromise}
          resetKey={officeResultsKey(search)}
          fallback={<TableSkeleton {...table} />}
        >
          {(list) => {
            const equipment = list.rows;
            return (
              <OfficeResults
                path="/admin/equipment"
                search={search}
                pagination={list}
              >
                {equipment.length ? (
                  <DataTable
                    {...table}
                    rows={equipment.map(({ equipment, product, customer }) => ({
                      key: equipment.id,
                      cells: [
                        <Link
                          key="equipment"
                          className="office-record-link"
                          aria-label={`${product} №${equipment.id}`}
                          href={officeHref('/admin/equipment/' + equipment.id, {
                            back: href,
                          })}
                        >
                          {product}
                        </Link>,
                        equipment.id,
                        customer,
                        equipment.locality + ', ' + equipment.address,
                        equipment.nextServiceOn ? (
                          <Status
                            tone={
                              equipment.nextServiceOn < today
                                ? 'attention'
                                : 'neutral'
                            }
                          >
                            {equipment.nextServiceOn < today && 'Просрочено: '}
                            <OfficeDate day={equipment.nextServiceOn} />
                          </Status>
                        ) : (
                          'Не назначено'
                        ),
                      ],
                    }))}
                  />
                ) : (
                  <Empty>Установок с такими условиями нет.</Empty>
                )}
              </OfficeResults>
            );
          }}
        </AsyncRegion>
      </Panel>
    </>
  );
}
