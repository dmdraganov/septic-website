import { isClosedRequest } from '@/modules/requests/domain/request-status';
import {
  OfficeResults,
  officeResultsId,
  officeResultsKey,
} from '../OfficeResults';
import type { ReactNode } from 'react';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { OfficeListSkeleton, OfficeRegionLoading } from '../OfficeSkeletons';
import { TableSkeleton } from '../office-ui';
import { OfficeFilterBar } from '../OfficeFilterBar';
import { OfficeSearchField } from '../OfficeSearchField';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  clientDetailResources,
  hasAnotherAdmin,
  pagedClientList,
} from '../../../infra/office/clients.queries';
import { officeRoleLabels as roleLabels, requestLabels } from '../labels';
import { officeReturnHref, type Search } from '@/shared/domain/office-search';
import { ActionField as Field } from '@/shared/presentation/components/forms/ActionForm';
import { OfficeRoleForm } from './OfficeRoleForm';
import {
  DataTable,
  Disclosure,
  Empty,
  Heading,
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
    ...(access
      ? []
      : ([
          {
            column: 'Открытые заявки',
            value: 'open-requests-desc',
            label: 'Сначала больше открытых заявок',
            direction: 'descending',
          },
          {
            column: 'Открытые заявки',
            value: 'open-requests-asc',
            label: 'Сначала меньше открытых заявок',
            direction: 'ascending',
          },
        ] as const)),
  ]);
  const table = {
    columns: [
      'Имя',
      ...(access ? ['Роль'] : []),
      '№ аккаунта',
      'Электронная почта',
      'Телефон',
      ...(access ? [] : ['Открытые заявки']),
    ],
    columnWidths: access ? [23, 16, 13, 30, 18] : [22, 13, 29, 19, 17],
    sortColumns: sorting.columns,
    numericColumns: access ? [2] : [1, 4],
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
            : 'Найдите аккаунт клиента и его заявки. Гостевые обращения ищите в «Заявках» по телефону.'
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
            placeholder="№123, имя, фамилия, телефон или почта"
          />
        }
        sort={sorting.options}
        sortInTable="standard"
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
            : [
                {
                  name: 'withOpenRequests',
                  label: 'Открытые заявки',
                  value: 'Есть',
                },
              ]),
        ]}
        advanced={
          access ? (
            <Field
              name="accessRole"
              label="Роль"
              initial={search.accessRole}
              options={roleOptions}
            />
          ) : (
            <Field
              name="withOpenRequests"
              label="Открытые заявки"
              initial={search.withOpenRequests}
              options={[
                { value: '', label: 'Все клиенты' },
                { value: 'yes', label: 'Есть открытые заявки' },
              ]}
            />
          )
        }
      />
      <Panel
        title={access ? 'Аккаунты и роли' : 'Аккаунты клиентов'}
        id={officeResultsId}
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
      >
        <AsyncRegion
          value={listPromise}
          resetKey={officeResultsKey(search)}
          fallback={<TableSkeleton {...table} />}
        >
          {(list) => {
            const clients = list.rows;
            return (
              <OfficeResults path={path} search={search} pagination={list}>
                {clients.length ? (
                  <DataTable
                    {...table}
                    rows={clients.map((client) => {
                      const name =
                        [client.name?.trim(), client.surname?.trim()]
                          .filter(Boolean)
                          .join(' ') || 'Без имени';
                      const details = officeHref(path + '/' + client.id, {
                        back: officeHref(path, search),
                      });
                      return {
                        key: client.id,
                        cells: [
                          <Link
                            key="name"
                            className="office-record-link"
                            href={details}
                          >
                            {name}
                          </Link>,
                          ...(access
                            ? [roleLabels[client.role] ?? client.role]
                            : []),
                          client.id,
                          client.email,
                          client.phone ? (
                            <a key="phone" href={'tel:' + client.phone}>
                              {client.phone}
                            </a>
                          ) : (
                            'Не указан'
                          ),
                          ...(!access
                            ? [
                                client.openRequests > 0 ? (
                                  <Link
                                    key="requests"
                                    href={details + '#client-requests'}
                                    aria-label={`${name}, аккаунт №${client.id}: открытых заявок — ${client.openRequests}`}
                                  >
                                    {client.openRequests}
                                  </Link>
                                ) : (
                                  0
                                ),
                              ]
                            : []),
                        ],
                      };
                    })}
                  />
                ) : (
                  <Empty>
                    {search.q ||
                    (access ? search.accessRole : search.withOpenRequests)
                      ? 'Аккаунты не найдены. Измените или сбросьте фильтры.'
                      : access
                        ? 'Аккаунтов пока нет.'
                        : 'Клиенты появятся здесь после регистрации.'}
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
        return (
          <OfficeRoleForm
            key={id}
            user={user}
            ownAccount={actorId === id}
            lastAdmin={lastAdmin}
          />
        );
      })
    : undefined;
  function slot(
    name: keyof ReturnType<typeof clientSlots>,
    fallback: ReactNode
  ) {
    const value = resources.then(async (data) => {
      return clientSlots({
        id,
        search,
        access,
        requests: await data.requests,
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
          {slot('requests', <OfficeListSkeleton />)}
        </Panel>
      </div>
      {slot('archive', null)}
    </>
  );
}
function clientSlots({
  id,
  search,
  access,
  requests,
}: {
  id: number;
  search: Search;
  access: boolean;
  requests: Awaited<
    NonNullable<Awaited<ReturnType<typeof clientDetailResources>>>['requests']
  >;
}) {
  const path = access ? '/admin/access' : '/admin/clients';
  const back = officeReturnHref(search.back, [path, '/admin/audit']) ?? path;
  const detailHref = officeHref(path + '/' + id, { back });
  const requestLink = (requestId: number, anchor: string) =>
    officeHref('/admin/requests/' + requestId, {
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
