import { isClosedRequest } from '@/modules/requests/domain/request-status';
import {
  OfficeResults,
  officeResultsId,
  officeResultsKey,
} from '../OfficeResults';
import { Mail, Phone, Plus, ShieldCheck } from 'lucide-react';
import { ContactDeadline, RequestBadge } from '../requests/office-request-ui';
import { OfficeRecordCard } from '../components/OfficeRecordCard';
import styles from './profile.module.css';
import listStyles from './clients.module.css';
import { accessFilters, closureSummary } from './client-profile';
import {
  OfficeFilterForm,
  OfficeFilterSort,
  OfficeFilterSubmit,
} from '../OfficeFilterForm';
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
  openAssignmentCount,
  pagedClientList,
} from '../../../infra/office/clients.queries';
import { officeRoleLabels as roleLabels } from '../labels';
import { officeReturnHref, type Search } from '@/shared/domain/office-search';
import { ActionField as Field } from '@/shared/presentation/components/forms/ActionForm';
import { OfficeRoleForm } from './OfficeRoleForm';
import {
  DataTable,
  calendarDate,
  OfficeViewNav,
  Empty,
  Heading,
  officeHref,
  officeTableSort,
  Panel,
  Status,
} from '../office-ui';

function fullName(user: { name: string | null; surname: string | null }) {
  return [user.name?.trim(), user.surname?.trim()].filter(Boolean).join(' ');
}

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
      column: 'Имя и № аккаунта',
      value: 'name',
      label: 'По имени А–Я',
      direction: 'ascending',
    },
    {
      column: 'Имя и № аккаунта',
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
    cardLayout: 'standard' as const,
    columns: [
      'Имя и № аккаунта',
      'Контакты',
      access ? 'Роль' : 'Открытые заявки',
    ],
    columnWidths: [35, 40, 25],
    numericColumns: access ? [] : [2],
  };
  const { role, scope, tabs, reset } = accessFilters(search);
  const placeholder = 'Имя, телефон, почта или №…';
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
      {access ? (
        <>
          <OfficeViewNav label="Область поиска" items={tabs} />
          <OfficeFilterForm
            key={officeHref(path, search)}
            action={path}
            className={listStyles.row}
            aria-label="Поиск и фильтры доступа"
            preserveScroll
          >
            {search.pageSize && (
              <input type="hidden" name="pageSize" value={search.pageSize} />
            )}
            <div className="office-filter-search">
              <OfficeSearchField
                name="q"
                label="Поиск аккаунта"
                initial={search.q}
                placeholder={placeholder}
              />
              <OfficeFilterSubmit iconOnly search pendingLabel="Ищем…">
                Найти
              </OfficeFilterSubmit>
            </div>
            <Field
              name="accessRole"
              label="Роль"
              initial={role}
              options={[
                {
                  value: scope,
                  label: scope === 'staff' ? 'Все сотрудники' : 'Все аккаунты',
                },
                ...(scope === 'staff'
                  ? ['admin', 'manager']
                  : ['user', 'admin', 'manager']
                ).map((value) => ({ value, label: roleLabels[value] })),
              ]}
            />
            <OfficeFilterSort initial={search.sort} options={sorting.options} />
            {role !== scope && (
              <Link className="office-text-link" href={reset}>
                Сбросить фильтры
              </Link>
            )}
            {search.q && (
              <Link
                className="office-text-link"
                href={officeHref(path, {
                  ...search,
                  q: undefined,
                  page: undefined,
                })}
              >
                Очистить поиск
              </Link>
            )}
          </OfficeFilterForm>
        </>
      ) : (
        <OfficeFilterBar
          action={path}
          label="Поиск клиентов"
          search={search}
          searchField={
            <OfficeSearchField
              name="q"
              label="Поиск аккаунта"
              initial={search.q}
              placeholder={placeholder}
            />
          }
          sort={sorting.options}
          filters={[
            { name: 'q', label: 'Поиск' },
            {
              name: 'withOpenRequests',
              label: 'Открытые заявки',
              value: 'Есть',
            },
          ]}
          advanced={
            <Field
              name="withOpenRequests"
              label="Открытые заявки"
              initial={search.withOpenRequests}
              options={[
                { value: '', label: 'Все клиенты' },
                { value: 'yes', label: 'Есть открытые заявки' },
              ]}
            />
          }
        />
      )}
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
                      const name = fullName(client) || 'Без имени';
                      const rowId = `${access ? 'account' : 'client'}-${client.id}`;
                      const details = officeHref(path + '/' + client.id, {
                        back: officeHref(path, search) + '#' + rowId,
                      });
                      const title = (
                        <Link className="office-record-link" href={details}>
                          <span>
                            {name}{' '}
                            <small className={listStyles.accountNumber}>
                              №{client.id}
                            </small>
                          </span>
                        </Link>
                      );
                      const contacts = (
                        <div className={listStyles.contacts}>
                          {client.phone ? (
                            <a href={'tel:' + client.phone}>{client.phone}</a>
                          ) : (
                            'Телефон не указан'
                          )}
                          <a href={'mailto:' + client.email}>{client.email}</a>
                        </div>
                      );
                      const role = roleLabels[client.role] ?? client.role;
                      const requestCount =
                        client.openRequests > 0 ? (
                          <Link
                            className={listStyles.open}
                            href={details + '#client-requests'}
                            aria-label={`${name}, аккаунт №${client.id}: открытых заявок — ${client.openRequests}`}
                          >
                            {client.openRequests}
                          </Link>
                        ) : (
                          0
                        );
                      return {
                        key: client.id,
                        id: rowId,
                        cells: [title, contacts, access ? role : requestCount],
                        card: (
                          <OfficeRecordCard
                            title={title}
                            status={
                              access ? <Status>{role}</Status> : undefined
                            }
                            facts={
                              access
                                ? undefined
                                : [
                                    {
                                      label: 'Открытые заявки',
                                      value: requestCount,
                                    },
                                  ]
                            }
                          >
                            {contacts}
                          </OfficeRecordCard>
                        ),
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
  const back =
    officeReturnHref(search.back, [
      path,
      '/admin/audit',
      /^\/admin\/requests\/[1-9]\d*$/u,
      ...(access ? [`/admin/clients/${id}`] : []),
    ]) ?? path;
  const fromRequest = back.startsWith('/admin/requests/');
  const detailPath = `${path}/${id}`;
  const closed = search.status === 'closed';
  const detailHref = (archive: boolean, returnTo: string | undefined = back) =>
    officeHref(detailPath, {
      back: returnTo,
      status: archive ? 'closed' : undefined,
    });
  const requestBack =
    detailHref(closed, fromRequest ? '' : back) + '#client-requests';
  const resetKey = JSON.stringify([id, search]);
  const roleForm =
    access && admin
      ? resources.then(async ({ user }) => {
          const [assignments, anotherAdmin] = await Promise.all([
            user.role === 'user' ? null : openAssignmentCount(id),
            user.role === 'admin' ? hasAnotherAdmin(id) : true,
          ]);
          return (
            <>
              {user.role !== 'user' && (
                <Panel
                  title="Назначенные сотруднику"
                  count={assignments ?? undefined}
                >
                  {assignments === null && (
                    <p>Количество открытых заявок сейчас недоступно.</p>
                  )}
                  <Link
                    className="office-text-link"
                    href={officeHref('/admin/requests', {
                      status: 'open',
                      assignee: String(id),
                      back: detailHref(closed),
                    })}
                  >
                    Открыть назначения в очереди
                  </Link>
                </Panel>
              )}
              <OfficeRoleForm
                key={id}
                user={{
                  id,
                  name: fullName(user),
                  email: user.email,
                  role: user.role,
                }}
                ownAccount={actorId === id}
                lastAdmin={!anotherAdmin}
                assignments={assignments}
              />
            </>
          );
        })
      : undefined;
  return (
    <div className={styles.profile}>
      <Heading
        title={
          <AsyncRegion
            value={resources}
            label={null}
            fallback="Аккаунт"
            errorFallback="Аккаунт"
          >
            {({ user }) => {
              const name = fullName(user);
              return (
                <span className="office-record-title">
                  <span aria-hidden className={styles.avatar}>
                    {(name || user.email).slice(0, 1).toUpperCase()}
                  </span>
                  {name || 'Без имени'}
                  <Status tone={user.role === 'user' ? 'neutral' : 'info'}>
                    {roleLabels[user.role] ?? user.role}
                  </Status>
                </span>
              );
            }}
          </AsyncRegion>
        }
        description={
          <AsyncRegion
            value={resources}
            label={null}
            fallback={`Аккаунт №${id}`}
            errorFallback={`Аккаунт №${id}`}
          >
            {({ user }) => (
              <span className={styles.contacts}>
                <span>
                  Аккаунт №{id}
                  {actorId === id && ' (ваш аккаунт)'}
                </span>
                {user.phone ? (
                  <a href={'tel:' + user.phone}>
                    <Phone size={16} aria-hidden />
                    {user.phone}
                  </a>
                ) : (
                  'Телефон не указан'
                )}
                <a href={'mailto:' + user.email}>
                  <Mail size={16} aria-hidden />
                  {user.email}
                </a>
              </span>
            )}
          </AsyncRegion>
        }
        action={
          !access && (
            <div className={listStyles.row}>
              <Link
                className="action-button"
                href={officeHref('/admin/requests/new', {
                  clientId: String(id),
                  back: detailHref(closed),
                })}
              >
                <Plus size={18} aria-hidden /> Новая заявка
              </Link>
              {admin && (
                <Link
                  className="office-text-link"
                  href={officeHref(`/admin/access/${id}`, {
                    back: detailHref(closed),
                  })}
                >
                  <ShieldCheck size={18} aria-hidden /> Управление доступом
                </Link>
              )}
            </div>
          )
        }
        back={{
          href: back,
          label: fromRequest
            ? 'К заявке'
            : back.startsWith('/admin/clients/')
              ? 'К клиенту'
              : back.startsWith('/admin/audit')
                ? 'К журналу'
                : access
                  ? 'К списку аккаунтов'
                  : 'К клиентам',
        }}
      />
      {roleForm && (
        <div id="access-role" className={styles.profile}>
          <AsyncRegion
            value={roleForm}
            resetKey={String(id)}
            fallback={
              <OfficeRegionLoading>
                Загружаем настройки доступа…
              </OfficeRegionLoading>
            }
          >
            {(form) => form}
          </AsyncRegion>
        </div>
      )}
      <div id="client-requests">
        <AsyncRegion
          value={resources.then((data) => data.requests)}
          resetKey={resetKey}
          fallback={
            <Panel title={access ? 'Обращения как клиента' : 'Заявки'}>
              <OfficeListSkeleton />
            </Panel>
          }
        >
          {(requests) => {
            if (!requests.length && !access)
              return <Empty>У клиента пока нет заявок.</Empty>;
            const items = requests.filter(
              (item) => isClosedRequest(item.status) === closed
            );
            const closedCount = closed
              ? items.length
              : requests.length - items.length;
            const now = new Date();
            return (
              <Panel
                title={access ? 'Обращения как клиента' : 'Заявки'}
                count={requests.length}
              >
                {!requests.length ? (
                  <Empty>Обращений как клиента пока нет.</Empty>
                ) : (
                  <>
                    <OfficeViewNav
                      label="Статус заявок"
                      items={[
                        {
                          href: detailHref(false) + '#client-requests',
                          label: `Открытые (${requests.length - closedCount})`,
                          current: !closed,
                        },
                        {
                          href: detailHref(true) + '#client-requests',
                          label: `Закрытые (${closedCount})`,
                          current: closed,
                        },
                      ]}
                    />
                    {items.length ? (
                      <ul className={styles.requests}>
                        {items.map((item) => (
                          <li key={item.id}>
                            <div>
                              <Link
                                className="office-text-link"
                                href={officeHref('/admin/requests/' + item.id, {
                                  back: requestBack,
                                })}
                              >
                                {item.topic} №{item.id}
                              </Link>
                              <small>
                                {[item.locality, item.address]
                                  .filter(Boolean)
                                  .join(', ') || 'Объект не указан'}
                              </small>
                            </div>
                            <RequestBadge status={item.status} />
                            {closed ? (
                              <>
                                <div>
                                  <small>Дата закрытия</small>
                                  {item.closedAt
                                    ? calendarDate.format(item.closedAt)
                                    : 'Не указана'}
                                </div>
                                <div>
                                  <small>
                                    {item.status === 'cancelled'
                                      ? 'Причина закрытия'
                                      : 'Итог'}
                                  </small>
                                  {closureSummary(item)}
                                </div>
                              </>
                            ) : (
                              <>
                                <div>
                                  <small>Ответственный</small>
                                  {item.assignee ??
                                    item.assigneeEmail ??
                                    'Не назначен'}
                                </div>
                                <div>
                                  <small>Следующий контакт, МСК</small>
                                  <ContactDeadline
                                    date={item.nextContactAt}
                                    now={now}
                                    active
                                  />
                                </div>
                              </>
                            )}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <Empty>
                        {closed
                          ? 'Закрытых заявок нет.'
                          : 'Открытых заявок нет.'}
                      </Empty>
                    )}
                  </>
                )}
              </Panel>
            );
          }}
        </AsyncRegion>
      </div>
    </div>
  );
}
