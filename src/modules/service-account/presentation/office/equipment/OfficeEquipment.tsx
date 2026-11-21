import { OfficeListCount } from '../OfficeListCount';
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
import { type Search } from '@/modules/service-account/domain/office-search';
import { HiddenFields as Hidden } from '@/shared/presentation/components/forms/ActionForm';
import {
  DataTable,
  Empty,
  Heading,
  OfficePagination,
  OfficeViewNav,
  OfficeDate,
  officeHref,
  Panel,
  Status,
} from '../office-ui';

export function OfficeEquipment({ search }: { search: Search }) {
  const equipmentColumns = [
    'Установка',
    'Клиент',
    'Объект',
    'Следующее обслуживание',
  ];

  const listPromise = equipmentList(search);

  const today = moscowDate();
  const path = '/admin/equipment';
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
        sort={[
          { value: '', label: 'По сроку обслуживания' },
          { value: 'newest', label: 'Сначала добавленные установки' },
          { value: 'name', label: 'По названию модели' },
        ]}
        reset={{ view: search.view }}
        hidden={
          <Hidden fields={{ view: search.view, customer: search.customer }} />
        }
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
            advanced: true,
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
      >
        <OfficeSearchField
          name="q"
          label="Поиск установки"
          initial={search.q}
          placeholder="Адрес, телефон или серийный номер"
        />
      </OfficeFilterBar>
      <Panel
        title="Установки"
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
          fallback={<TableSkeleton columns={equipmentColumns} />}
        >
          {(list) => {
            const equipment = list.rows;
            return (
              <>
                {equipment.length ? (
                  <DataTable
                    columns={equipmentColumns}
                    rows={equipment.map(({ equipment, product, customer }) => ({
                      key: equipment.id,
                      cells: [
                        <Link
                          key="equipment"
                          className="office-record-link"
                          href={officeHref('/admin/equipment/' + equipment.id, {
                            back: href,
                          })}
                        >
                          {product} №{equipment.id}
                        </Link>,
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
                <OfficePagination
                  path="/admin/equipment"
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
