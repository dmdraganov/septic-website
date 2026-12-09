import { isClosedRequest } from '@/modules/requests/domain/request-status';
import { OfficeListCount } from '../OfficeListCount';
import type { ReactNode } from 'react';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { OfficeListSkeleton, OfficeRegionLoading } from '../OfficeSkeletons';
import { TableSkeleton } from '../office-ui';
import { OfficeFilterBar } from '../OfficeFilterBar';
import { OfficeSearchField } from '../OfficeSearchField';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  clientDetail,
  clientDetailResources,
  hasAnotherAdmin,
  pagedClientList,
} from '../../../infra/office/clients.queries';
import { staffDirectory } from '../../../infra/office/lookups.queries';
import { previewStaffAssignments } from '../../../infra/office/staff-assignments';
import { officeRoleLabels as roleLabels, requestLabels } from '../labels';
import {
  officeReturnHref,
  type Search,
} from '@/modules/service-account/domain/office-search';
import { ActionField as Field } from '@/shared/presentation/components/forms/ActionForm';
import { OfficeRoleForm } from './OfficeRoleForm';
import {
  DataTable,
  OfficeDate,
  Disclosure,
  Empty,
  Heading,
  OfficePagination,
  officeHref,
  officeTableSort,
  Panel,
  Status,
  when,
} from '../office-ui';

export function OfficeClients({
  search,
  access = false,
}: {
  search: Search;
  access?: boolean;
}) {
  const clientColumns = ['Имя', '№ аккаунта', 'Электронная почта', 'Телефон'];
  if (access) clientColumns.push('Роль');

  const listPromise = pagedClientList(search, access);
  const phoneQuery = search.q?.trim();
  const searchesPhone =
    !!phoneQuery &&
    /^[+\d\s().-]+$/.test(phoneQuery) &&
    phoneQuery.replace(/\D/g, '').length >= 7;

  const path = access ? '/admin/access' : '/admin/clients';
  const sorting = officeTableSort(path, search, [
    {
      column: '№ аккаунта',
      value: '',
      label: 'Сначала новые аккаунты',
      direction: 'descending',
    },
    {
      column: '№ аккаунта',
      value: 'oldest',
      label: 'Сначала старые аккаунты',
      direction: 'ascending',
    },
    {
      column: 'Имя',
      value: 'name',
      label: 'По имени А–Я',
      direction: 'ascending',
    },
    {
      column: 'Имя',
      value: 'name-desc',
      label: 'По имени Я–А',
      direction: 'descending',
    },
  ]);
  const table = {
    columns: clientColumns,
    columnWidths: access ? [22, 16, 26, 22, 14] : [24, 17, 34, 25],
    sortColumns: sorting.columns,
    numericColumns: [1],
  };
  const roleOptions = [
    { value: '', label: 'Все аккаунты' },
    { value: 'staff', label: 'Все сотрудники' },
    ...Object.entries(roleLabels).map(([value, label]) => ({ value, label })),
  ];
  return (
    <>
      <Heading
        title={access ? 'Доступ' : 'Клиенты'}
        description={
          access
            ? 'Выдавайте и отзывайте доступ сотрудников.'
            : 'Найдите аккаунт клиента, его заявки и установки. Гостевые обращения ищите в «Заявках» по телефону.'
        }
      />
      <OfficeFilterBar
        action={path}
        label={access ? 'Поиск и фильтры доступа' : 'Поиск клиентов'}
        search={search}
        searchField={
          <OfficeSearchField
            name="q"
            label="Поиск аккаунта"
            initial={search.q}
            placeholder="№123, имя, телефон или почта"
          />
        }
        sort={sorting.options}
        sortInTable
        filters={[
          { name: 'q', label: 'Поиск' },
          ...(access
            ? [
                {
                  name: 'accessRole',
                  label: 'Роль',
                  value: roleOptions.find(
                    ({ value }) => value === search.accessRole
                  )?.label,
                },
              ]
            : []),
        ]}
        advanced={
          access && (
            <Field
              name="accessRole"
              label="Роль"
              initial={search.accessRole}
              options={roleOptions}
            />
          )
        }
      />
      <Panel
        title={access ? 'Аккаунты и роли' : 'Аккаунты клиентов'}
        action={
          !access &&
          searchesPhone && (
            <Link
              className="office-text-link"
              href={officeHref('/admin/requests', {
                q: phoneQuery,
                back: officeHref(path, search),
              })}
            >
              Найти заявки по этому телефону
            </Link>
          )
        }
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
            const clients = list.rows;
            return (
              <>
                {clients.length ? (
                  <DataTable
                    {...table}
                    rows={clients.map((client) => ({
                      key: client.id,
                      cells: [
                        <Link
                          key="name"
                          className="office-record-link"
                          href={officeHref(path + '/' + client.id, {
                            back: officeHref(path, search),
                          })}
                        >
                          {client.name?.trim() || 'Без имени'}
                        </Link>,
                        client.id,
                        client.email,
                        client.phone ? (
                          <a href={'tel:' + client.phone}>{client.phone}</a>
                        ) : (
                          'Не указан'
                        ),
                        ...(access
                          ? [roleLabels[client.role] ?? client.role]
                          : []),
                      ],
                    }))}
                  />
                ) : (
                  <Empty>
                    {search.q || (access && search.accessRole)
                      ? 'Аккаунты не найдены. Измените или сбросьте фильтры.'
                      : access
                        ? 'Аккаунтов пока нет.'
                        : 'Клиенты появятся здесь после регистрации.'}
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

export function OfficeClient({
  id,
  search,
  admin,
  actorId,
  access = false,
}: {
  id: number;
  search: Search;
  admin: boolean;
  actorId: number;
  access?: boolean;
}) {
  const resources = clientDetailResources(id).then((result) => {
    if (!result) notFound();
    return result;
  });
  const path = access ? '/admin/access' : '/admin/clients';
  const back = officeReturnHref(search.back, [path, '/admin/audit']) ?? path;
  const resetKey = JSON.stringify([id, search]);
  const roleForm = admin
    ? resources.then(async ({ user }) => {
        const lastAdmin = user.role === 'admin' && !(await hasAnotherAdmin(id));
        const assignments =
          !lastAdmin && user.role !== 'user'
            ? await Promise.all([
                previewStaffAssignments(id),
                staffDirectory(),
              ]).then(([snapshot, staff]) => ({
                ...snapshot,
                href: officeHref('/admin/requests', {
                  status: 'open',
                  assignee: String(id),
                  back: officeHref(path + '/' + id, { back }) + '#access-role',
                }),
                recipients: staff
                  .filter((employee) => employee.id !== id)
                  .map((employee) => ({
                    value: String(employee.id),
                    label: employee.name
                      ? `${employee.name} · ${employee.email}`
                      : employee.email,
                  })),
              }))
            : undefined;
        return (
          <OfficeRoleForm
            key={id}
            user={user}
            ownAccount={actorId === id}
            lastAdmin={lastAdmin}
            assignments={assignments}
          />
        );
      })
    : undefined;
  function slot(
    name: keyof ReturnType<typeof clientSlots>,
    key: 'requests' | 'equipment' | 'records',
    fallback: ReactNode
  ) {
    const value = resources.then(async (data) => {
      return clientSlots({
        id,
        search,
        access,
        data: {
          requests: [],
          equipment: [],
          records: [],
          [key]: await data[key],
        },
      })[name];
    });
    return (
      <AsyncRegion value={value} resetKey={resetKey} fallback={fallback}>
        {(content) => content}
      </AsyncRegion>
    );
  }
  return (
    <>
      <Heading
        title={
          <AsyncRegion
            value={resources}
            label={null}
            fallback="Аккаунт"
            errorFallback="Аккаунт"
          >
            {({ user }) => user.name ?? user.email}
          </AsyncRegion>
        }
        description={
          <AsyncRegion
            value={resources}
            label={null}
            fallback={`Аккаунт №${id}`}
            errorFallback={`Аккаунт №${id}`}
          >
            {({ user }) =>
              `Аккаунт №${id}. ${roleLabels[user.role] ?? user.role}`
            }
          </AsyncRegion>
        }
        back={{
          href: back,
          label: back.startsWith('/admin/audit')
            ? 'К журналу'
            : access
              ? 'К ролям'
              : 'К клиентам',
        }}
      />
      {access && roleForm && (
        <Panel id="access-role" title="Роль и права">
          <AsyncRegion
            value={roleForm}
            resetKey={resetKey}
            fallback={
              <OfficeRegionLoading>
                Загружаем настройки доступа…
              </OfficeRegionLoading>
            }
          >
            {(form) => form}
          </AsyncRegion>
        </Panel>
      )}
      <div className="office-grid office-grid-two">
        <Panel title="Контакты">
          <dl className="office-definition">
            <div>
              <dt>Электронная почта</dt>
              <dd>
                <AsyncRegion
                  value={resources}
                  label={null}
                  fallback="…"
                  errorFallback="Недоступно"
                >
                  {({ user }) => (
                    <a href={'mailto:' + user.email}>{user.email}</a>
                  )}
                </AsyncRegion>
              </dd>
            </div>
            <div>
              <dt>Телефон</dt>
              <dd>
                <AsyncRegion
                  value={resources}
                  label={null}
                  fallback="…"
                  errorFallback="Недоступно"
                >
                  {({ user }) =>
                    user.phone ? (
                      <a href={'tel:' + user.phone}>{user.phone}</a>
                    ) : (
                      'Не указан'
                    )
                  }
                </AsyncRegion>
              </dd>
            </div>
          </dl>
          {!access && roleForm && (
            <Disclosure id="access-role" title="Изменить роль">
              <AsyncRegion
                value={roleForm}
                resetKey={resetKey}
                fallback={
                  <OfficeRegionLoading>
                    Загружаем настройки доступа…
                  </OfficeRegionLoading>
                }
              >
                {(form) => form}
              </AsyncRegion>
            </Disclosure>
          )}
        </Panel>
        <Panel
          id="client-requests"
          title={access ? 'Обращения как клиента' : 'Открытые заявки'}
        >
          {slot('requests', 'requests', <OfficeListSkeleton />)}
        </Panel>
        <Panel id="client-installations" title="Установки">
          {slot('equipment', 'equipment', <OfficeListSkeleton />)}
        </Panel>
        <Panel id="client-work" title="Работы">
          {slot('records', 'records', <OfficeListSkeleton />)}
        </Panel>
      </div>
      {slot('archive', 'requests', null)}
    </>
  );
}
function clientSlots({
  id,
  search,
  access,
  data,
}: {
  id: number;
  search: Search;
  access: boolean;
  data: Pick<
    NonNullable<Awaited<ReturnType<typeof clientDetail>>>,
    'requests' | 'equipment' | 'records'
  >;
}) {
  const { requests, equipment, records } = data;
  const path = access ? '/admin/access' : '/admin/clients';
  const back = officeReturnHref(search.back, [path, '/admin/audit']) ?? path;
  const detailHref = officeHref(path + '/' + id, { back });
  const requestLink = (requestId: number, anchor: string) =>
    officeHref('/admin/requests/' + requestId, {
      back: detailHref + '#' + anchor,
    });
  const equipmentLink = (equipmentId: number, anchor: string) =>
    officeHref('/admin/equipment/' + equipmentId, {
      back: detailHref + '#' + anchor,
    });
  const activeRequests = requests.filter(
    ({ status }) => !isClosedRequest(status)
  );
  const archivedRequests = requests.filter(({ status }) =>
    isClosedRequest(status)
  );
  const requestItems = (items: typeof requests, anchor: string) => (
    <ul className="office-detail-list">
      {items.map((item) => (
        <li key={item.id}>
          <div>
            <Link href={requestLink(item.id, anchor)}>
              {item.topic} №{item.id}
            </Link>
            {item.nextContactAt && (
              <small>
                Следующий контакт:{' '}
                <time dateTime={item.nextContactAt.toISOString()}>
                  {when.format(item.nextContactAt)}
                </time>
              </small>
            )}
          </div>
          <Status>{requestLabels[item.status]}</Status>
        </li>
      ))}
    </ul>
  );
  return {
    requests: (
      <>
        {activeRequests.length ? (
          requestItems(activeRequests, 'client-requests')
        ) : (
          <Empty>У клиента нет открытых заявок.</Empty>
        )}
      </>
    ),
    equipment: (
      <>
        {equipment.length ? (
          <ul className="office-detail-list">
            {equipment.map(({ equipment, product }) => (
              <li key={equipment.id}>
                <div>
                  <Link
                    href={equipmentLink(equipment.id, 'client-installations')}
                  >
                    {product} №{equipment.id}
                  </Link>
                  <small>{equipment.address}</small>
                  <small>
                    Следующее обслуживание:{' '}
                    {equipment.nextServiceOn ? (
                      <OfficeDate day={equipment.nextServiceOn} />
                    ) : (
                      'не назначено'
                    )}
                  </small>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>У аккаунта пока нет установок.</Empty>
        )}
      </>
    ),
    records: (
      <>
        {records.length ? (
          <ul className="office-detail-list">
            {records.map(({ item, product, address }) => (
              <li key={item.id}>
                <div>
                  <strong>
                    <OfficeDate day={item.performedOn} />
                  </strong>
                  <Link href={equipmentLink(item.equipmentId, 'client-work')}>
                    {product} №{item.equipmentId}
                  </Link>
                  <small>{address}</small>
                  <p>{item.summary}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>Работы пока не зафиксированы.</Empty>
        )}
      </>
    ),
    archive: (
      <>
        {!!archivedRequests.length && (
          <Panel id="client-request-history" title="История заявок">
            <Disclosure title={`Закрытые заявки (${archivedRequests.length})`}>
              {requestItems(archivedRequests, 'client-request-history')}
            </Disclosure>
          </Panel>
        )}
      </>
    ),
  };
}
