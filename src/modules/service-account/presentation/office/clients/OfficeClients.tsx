import { OfficeFilterForm } from '../OfficeFilterForm';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  clientDetail,
  pagedClientList,
} from '../../../infra/office/clients.queries';
import { officeRoleLabels as roleLabels, requestLabels } from '../labels';
import { type Search } from '@/modules/service-account/domain/office-search';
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
} from '../office-ui';

export async function OfficeClients({
  search,
  access = false,
}: {
  search: Search;
  access?: boolean;
}) {
  const list = await pagedClientList(search);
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
      <OfficeFilterForm className="office-filters" action={path}>
        <Field
          name="q"
          label="Поиск аккаунта"
          type="search"
          initial={search.q}
          placeholder="Номер, имя, телефон или email"
          maxLength={100}
        />
        <button className="action-button action-secondary">Найти</button>
      </OfficeFilterForm>
      <Panel title={access ? 'Аккаунты и роли' : 'Аккаунты клиентов'}>
        {clients.length ? (
          <DataTable
            columns={['Аккаунт', 'Телефон', 'Роль']}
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
                  {client.name && <small>{client.email}</small>}
                </>,
                client.phone ? (
                  <a href={'tel:' + client.phone}>{client.phone}</a>
                ) : (
                  'Не указан'
                ),
                roleLabels[client.role] ?? client.role,
              ],
            }))}
          />
        ) : (
          <Empty>Аккаунты не найдены. Уточните запрос.</Empty>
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
  access = false,
}: {
  id: number;
  search: Search;
  admin: boolean;
  access?: boolean;
}) {
  const data = await clientDetail(id);
  if (!data) notFound();
  const { user, requests, equipment, records } = data;
  const path = access ? '/admin/access' : '/admin/clients';
  const source = search.back;
  const back =
    source === path || source?.startsWith(path + '?') ? source : path;
  return (
    <>
      <Heading
        title={user.name ?? user.email}
        description={roleLabels[user.role] ?? user.role}
        back={{
          href: back,
          label: access ? 'К ролям' : 'К клиентам',
        }}
      />
      <div className="office-grid office-grid-two">
        <Panel title="Контакты">
          <dl className="office-definition">
            <div>
              <dt>Email</dt>
              <dd>{user.email}</dd>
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
          {admin && (
            <Disclosure title="Изменить роль">
              <OfficeRoleForm key={user.id} user={user} />
            </Disclosure>
          )}
        </Panel>
        <Panel title="Заявки">
          {requests.length ? (
            <ul className="office-detail-list">
              {requests.map((item) => (
                <li key={item.id}>
                  <Link href={'/admin/requests/' + item.id}>
                    {item.topic} №{item.id}
                  </Link>
                  <Status>{requestLabels[item.status]}</Status>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>У аккаунта пока нет связанных заявок.</Empty>
          )}
        </Panel>
        <Panel title="Установки">
          {equipment.length ? (
            <ul className="office-detail-list">
              {equipment.map(({ equipment, product }) => (
                <li key={equipment.id}>
                  <div>
                    <Link href={'/admin/equipment/' + equipment.id}>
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
        <Panel title="Работы">
          {records.length ? (
            <ul className="office-detail-list">
              {records.map(({ service_records: item }) => (
                <li key={item.id}>
                  <div>
                    <strong>
                      <OfficeDate day={item.performedOn} />
                    </strong>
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
    </>
  );
}
