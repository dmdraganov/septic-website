import { isClosedRequest } from '@/modules/requests/domain/request-status';
import { OfficeListCount } from '../OfficeListCount';
import type { ReactNode } from 'react';
import { LinesSkeleton } from '@/shared/presentation/components/DataSkeleton';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { Skeleton } from '@/shared/presentation/components/Skeleton';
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

  const path = access ? '/admin/access' : '/admin/clients';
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
            : 'Найдите аккаунт, связанные заявки и историю обслуживания.'
        }
      />
      <OfficeFilterBar
        action={path}
        label={access ? 'Поиск и фильтры доступа' : 'Поиск клиентов'}
        search={search}
        sort={[
          { value: '', label: 'Сначала новые аккаунты' },
          { value: 'oldest', label: 'Сначала старые аккаунты' },
          { value: 'name', label: 'По имени' },
        ]}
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
      >
        <OfficeSearchField
          name="q"
          label="Поиск аккаунта"
          initial={search.q}
          placeholder="№123, имя, телефон или почта"
        />
        {access && (
          <Field
            name="accessRole"
            label="Роль"
            initial={search.accessRole}
            options={roleOptions}
          />
        )}
      </OfficeFilterBar>
      <Panel
        title={access ? 'Аккаунты и роли' : 'Аккаунты клиентов'}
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
          fallback={<TableSkeleton columns={clientColumns} />}
        >
          {(list) => {
            const clients = list.rows;
            return (
              <>
                {clients.length ? (
                  <DataTable
                    columns={clientColumns}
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
  function slot(
    name: keyof ReturnType<typeof clientSlots>,
    key: 'requests' | 'equipment' | 'records' | 'lastAdmin',
    fallback: ReactNode
  ) {
    const value = resources.then(async (data) => {
      const part =
        key === 'lastAdmin'
          ? {
              lastAdmin:
                data.user.role === 'admin' && !(await hasAnotherAdmin(id)),
            }
          : { [key]: await data[key] };
      return clientSlots({
        id,
        search,
        admin,
        actorId,
        access,
        data: {
          user: data.user,
          requests: [],
          equipment: [],
          records: [],
          ...part,
        },
        lastAdmin: 'lastAdmin' in part && Boolean(part.lastAdmin),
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
            fallback={<Skeleton className="h-8 w-56" />}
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
      {access && admin && (
        <Panel id="access-role" title="Роль и права">
          {slot('roleInline', 'lastAdmin', <LinesSkeleton />)}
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
                  fallback={<Skeleton className="h-4 w-40" />}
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
                  fallback={<Skeleton className="h-4 w-32" />}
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
          {!access && admin && (
            <Disclosure title="Изменить роль">
              {slot('role', 'lastAdmin', <LinesSkeleton />)}
            </Disclosure>
          )}
        </Panel>
        <Panel id="client-requests" title="Открытые заявки">
          {slot('requests', 'requests', <LinesSkeleton lines={4} />)}
        </Panel>
        <Panel id="client-installations" title="Установки">
          {slot('equipment', 'equipment', <LinesSkeleton lines={4} />)}
        </Panel>
        <Panel id="client-work" title="Работы">
          {slot('records', 'records', <LinesSkeleton lines={4} />)}
        </Panel>
      </div>
      {slot('archive', 'requests', null)}
    </>
  );
}
function clientSlots({
  id,
  search,

  actorId,
  access,
  data,
  lastAdmin,
}: {
  id: number;
  search: Search;
  admin: boolean;
  actorId: number;
  access: boolean;
  data: NonNullable<Awaited<ReturnType<typeof clientDetail>>>;
  lastAdmin: boolean;
}) {
  const { user, requests, equipment, records } = data;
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
    role: (
      <>
        <OfficeRoleForm
          key={user.id}
          user={user}
          ownAccount={actorId === user.id}
          lastAdmin={lastAdmin}
        />
      </>
    ),
    roleInline: (
      <>
        <OfficeRoleForm
          key={user.id}
          user={user}
          ownAccount={actorId === user.id}
          lastAdmin={lastAdmin}
        />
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
