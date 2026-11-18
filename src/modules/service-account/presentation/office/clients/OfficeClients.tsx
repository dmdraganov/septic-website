import { OfficeFilterForm, OfficeFilterSubmit } from '../OfficeFilterForm';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  clientDetail,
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

export async function OfficeClients({
  search,
  access = false,
}: {
  search: Search;
  access?: boolean;
}) {
  const list = await pagedClientList(search, access);
  const clients = list.rows;
  const path = access ? '/admin/access' : '/admin/clients';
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
      <OfficeFilterForm
        key={JSON.stringify(search)}
        className="office-filters"
        action={path}
      >
        <Field
          name="q"
          label="Поиск аккаунта"
          type="search"
          initial={search.q}
          placeholder="№123, имя, телефон или почта…"
          maxLength={100}
        />
        {access && (
          <Field
            name="accessRole"
            label="Роль"
            initial={search.accessRole}
            options={[
              { value: '', label: 'Все аккаунты' },
              { value: 'staff', label: 'Все сотрудники' },
              ...Object.entries(roleLabels).map(([value, label]) => ({
                value,
                label,
              })),
            ]}
          />
        )}
        <OfficeFilterSubmit pendingLabel="Ищем…">Найти</OfficeFilterSubmit>
        {(search.q || (access && search.accessRole)) && (
          <Link className="office-text-link" href={path}>
            Сбросить фильтры
          </Link>
        )}
      </OfficeFilterForm>
      <Panel title={access ? 'Аккаунты и роли' : 'Аккаунты клиентов'}>
        {clients.length ? (
          <DataTable
            columns={
              access ? ['Аккаунт', 'Телефон', 'Роль'] : ['Аккаунт', 'Телефон']
            }
            rows={clients.map((client) => ({
              key: client.id,
              cells: [
                <>
                  <Link
                    className="office-record-link"
                    href={officeHref(path + '/' + client.id, {
                      back: officeHref(path, search),
                    })}
                  >
                    {client.name ?? client.email}
                  </Link>
                  <small>№{client.id}</small>
                  {client.name && <small>{client.email}</small>}
                </>,
                client.phone ? (
                  <a href={'tel:' + client.phone}>{client.phone}</a>
                ) : (
                  'Не указан'
                ),
                ...(access ? [roleLabels[client.role] ?? client.role] : []),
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
      </Panel>
      <OfficePagination path={path} search={search} pagination={list} />
    </>
  );
}

export async function OfficeClient({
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
  const data = await clientDetail(id);
  if (!data) notFound();
  const { user, requests, equipment, records } = data;
  const lastAdmin =
    admin && user.role === 'admin' && !(await hasAnotherAdmin(user.id));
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
    ({ status }) => status !== 'completed' && status !== 'cancelled'
  );
  const archivedRequests = requests.filter(
    ({ status }) => status === 'completed' || status === 'cancelled'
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
  return (
    <>
      <Heading
        title={user.name ?? user.email}
        description={`Аккаунт №${user.id}. ${roleLabels[user.role] ?? user.role}`}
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
          <OfficeRoleForm
            key={user.id}
            user={user}
            ownAccount={actorId === user.id}
            lastAdmin={lastAdmin}
          />
        </Panel>
      )}
      <div className="office-grid office-grid-two">
        <Panel title="Контакты">
          <dl className="office-definition">
            <div>
              <dt>Электронная почта</dt>
              <dd>
                <a href={'mailto:' + user.email}>{user.email}</a>
              </dd>
            </div>
            <div>
              <dt>Телефон</dt>
              <dd>
                {user.phone ? (
                  <a href={'tel:' + user.phone}>{user.phone}</a>
                ) : (
                  'Не указан'
                )}
              </dd>
            </div>
          </dl>
          {!access && admin && (
            <Disclosure title="Изменить роль">
              <OfficeRoleForm
                key={user.id}
                user={user}
                ownAccount={actorId === user.id}
                lastAdmin={lastAdmin}
              />
            </Disclosure>
          )}
        </Panel>
        <Panel id="client-requests" title="Открытые заявки">
          {activeRequests.length ? (
            requestItems(activeRequests, 'client-requests')
          ) : (
            <Empty>У клиента нет открытых заявок.</Empty>
          )}
        </Panel>
        <Panel id="client-installations" title="Установки">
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
        </Panel>
        <Panel id="client-work" title="Работы">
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
        </Panel>
      </div>
      {!!archivedRequests.length && (
        <Panel id="client-request-history" title="История заявок">
          <Disclosure title={`Закрытые заявки (${archivedRequests.length})`}>
            {requestItems(archivedRequests, 'client-request-history')}
          </Disclosure>
        </Panel>
      )}
    </>
  );
}
