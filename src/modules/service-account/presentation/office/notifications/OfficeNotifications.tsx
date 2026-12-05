import { OfficeListCount } from '../OfficeListCount';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { LinesSkeleton } from '@/shared/presentation/components/DataSkeleton';
import { TableSkeleton } from '../office-ui';
import Link from 'next/link';
import {
  notificationContacts,
  notificationDeliveries,
  notificationQueueHealth,
} from '../../../infra/office/notifications.queries';
import { type Search } from '@/modules/service-account/domain/office-search';
import {
  DataTable,
  Empty,
  Heading,
  OfficeDate,
  notificationState,
  notificationTime,
  OfficePagination,
  officeHref,
  OfficeViewNav,
  notificationKind,
  Panel,
  Status,
  when,
} from '../office-ui';

import { ActionField as Field } from '@/shared/presentation/components/forms/ActionForm';
import { OfficeFilterBar, recentFirstSort } from '../OfficeFilterBar';

const contactsPath = '/admin/notifications';
const deliveriesPath = contactsPath + '/deliveries';
const columns = [
  'Объект',
  'Событие',
  'Канал',
  'Состояние',
  'Обновление, МСК',
  'Попытки',
];

const contactSources = [
  { value: '', label: 'Все задачи' },
  { value: 'failed', label: 'После ошибки отправки' },
];
const deliveryStates = [
  { value: '', label: 'Все отправки' },
  { value: 'failed', label: 'Ошибки отправки' },
  { value: 'overdue', label: 'Просрочены' },
];

function NotificationNav({ deliveries = false }: { deliveries?: boolean }) {
  return (
    <OfficeViewNav
      label="Разделы уведомлений"
      items={[
        { href: contactsPath, label: 'Задачи связи', current: !deliveries },
        {
          href: deliveriesPath,
          label: 'История отправок',
          current: deliveries,
        },
      ]}
    />
  );
}

export function OfficeNotifications({ search }: { search: Search }) {
  const state = {
    view: search.view,
    sort: search.sort,
    page: search.page ?? search.contactPage,
  };
  const failed = state.view === 'failed';
  const now = new Date();
  const list = notificationContacts(state);
  const back = officeHref(contactsPath, state);
  const resetKey = JSON.stringify(state);

  return (
    <>
      <Heading
        title="Уведомления"
        description="Задачи, по которым нужно связаться с клиентом."
      />
      <NotificationNav />
      <OfficeFilterBar
        action={contactsPath}
        label="Фильтры задач связи"
        search={state}
        sort={[
          { value: '', label: 'По ближайшему сроку' },
          { value: 'newest', label: 'Сначала новые' },
        ]}
        filters={[
          {
            name: 'view',
            label: 'Причина',
            value: contactSources.find(({ value }) => value === state.view)
              ?.label,
          },
        ]}
      >
        <Field
          name="view"
          label="Причина"
          initial={state.view}
          options={contactSources}
        />
      </OfficeFilterBar>
      <Panel
        title="Связаться с клиентами"
        id="manual-contacts"
        count={<OfficeListCount value={list} resetKey={resetKey} />}
      >
        <AsyncRegion
          value={list}
          resetKey={resetKey}
          fallback={<LinesSkeleton />}
        >
          {(page) => (
            <>
              {page.rows.length ? (
                <ul className="office-detail-list">
                  {page.rows.map((item) => {
                    const object = item.equipmentId ? 'equipment' : 'requests';
                    const id = item.equipmentId ?? item.requestId;
                    const label = item.equipmentId ? 'Установка' : 'Заявка';
                    return (
                      <li key={item.id} id={'contact-task-' + item.id}>
                        <div>
                          <strong>{item.customer ?? 'Клиент'}</strong>
                          <small className="office-meta">
                            <span>
                              {label} №{id}
                            </span>
                            {item.phone && (
                              <a href={'tel:' + item.phone}>{item.phone}</a>
                            )}
                          </small>
                          <p>{item.reason}</p>
                          {item.dueAt && (
                            <p className="office-meta">
                              {item.dueAt <= now && (
                                <Status tone="attention">Просрочено</Status>
                              )}
                              {item.serviceOn ? (
                                <span>
                                  Обслуживание{' '}
                                  <OfficeDate day={item.serviceOn} />
                                </span>
                              ) : (
                                <span>
                                  Выезд{' '}
                                  <time dateTime={item.dueAt.toISOString()}>
                                    {when.format(item.dueAt)}
                                  </time>{' '}
                                  МСК
                                </span>
                              )}
                            </p>
                          )}
                        </div>
                        <Link
                          href={
                            officeHref('/admin/' + object + '/' + id, {
                              back: back + '#contact-task-' + item.id,
                              task: String(item.id),
                            }) +
                            '#manual-contact-' +
                            item.id
                          }
                        >
                          Записать контакт
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <Empty>
                  {failed
                    ? 'Нет открытых задач после ошибки отправки.'
                    : 'Сейчас не нужно связываться с клиентами вручную.'}
                </Empty>
              )}
              <OfficePagination
                path={contactsPath}
                search={state}
                pagination={page}
                label="Страницы задач связи"
              />
            </>
          )}
        </AsyncRegion>
      </Panel>
    </>
  );
}

export function OfficeNotificationDeliveries({ search }: { search: Search }) {
  const delivery = search.delivery === 'all' ? '' : search.delivery;
  const state = {
    delivery,
    sort: search.sort,
    page: search.page ?? search.deliveryPage,
  };
  const now = new Date();
  const list = notificationDeliveries(state, now);
  const health = notificationQueueHealth(now);
  const back = officeHref(deliveriesPath, state);
  return (
    <>
      <Heading
        title="История отправок"
        description="Состояние автоматических уведомлений и очереди отправки."
      />
      <NotificationNav deliveries />
      <Panel title="Очередь отправки">
        <AsyncRegion value={health} fallback={<LinesSkeleton />}>
          {({ worker, workerLate, pending }) => (
            <>
              <dl className="office-definition">
                <div>
                  <dt>Последняя успешная обработка</dt>
                  <dd>
                    {worker ? (
                      <time dateTime={worker.lastSuccessAt.toISOString()}>
                        {when.format(worker.lastSuccessAt)} МСК
                      </time>
                    ) : (
                      'Нет успешных запусков'
                    )}
                    {worker && workerLate && (
                      <Status tone="attention">
                        Очередь давно не обрабатывалась
                      </Status>
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Просроченные отправки</dt>
                  <dd>
                    {pending ? (
                      <Link
                        href={officeHref(deliveriesPath, {
                          ...state,
                          delivery: 'overdue',
                          page: undefined,
                        })}
                      >
                        <Status tone="attention">
                          {pending.toLocaleString('ru-RU')}
                        </Status>
                      </Link>
                    ) : (
                      'Нет'
                    )}
                  </dd>
                </div>
              </dl>
              {(workerLate || pending > 0) && (
                <p className="office-muted">
                  Если очередь не обрабатывается, сообщите администратору. По
                  срочным событиям свяжитесь с клиентом из карточки заявки или
                  установки.
                </p>
              )}
            </>
          )}
        </AsyncRegion>
      </Panel>
      <OfficeFilterBar
        action={deliveriesPath}
        label="Фильтры истории отправок"
        search={state}
        compact
        sort={
          delivery === 'overdue'
            ? [
                { value: '', label: 'По ближайшему сроку' },
                { value: 'newest', label: 'Сначала новые' },
                { value: 'oldest', label: 'Сначала старые' },
              ]
            : recentFirstSort
        }
        filters={[
          {
            name: 'delivery',
            label: 'Состояние',
            advanced: true,
            value: deliveryStates.find(({ value }) => value === delivery)
              ?.label,
          },
        ]}
        advanced={
          <Field
            name="delivery"
            label="Состояние"
            initial={delivery}
            options={deliveryStates}
          />
        }
      />
      <Panel
        title="Отправки"
        id="notification-deliveries"
        count={
          <OfficeListCount value={list} resetKey={JSON.stringify(state)} />
        }
      >
        <AsyncRegion
          value={list}
          resetKey={JSON.stringify(state)}
          fallback={<TableSkeleton columns={columns} />}
        >
          {(queue) => (
            <>
              {queue.rows.length ? (
                <DataTable
                  numericColumns={[5]}
                  columns={columns}
                  rows={queue.rows.map((item) => ({
                    key: item.id,
                    id: 'delivery-' + item.id,
                    cells: [
                      item.equipmentId ? (
                        <Link
                          href={officeHref(
                            '/admin/equipment/' + item.equipmentId,
                            {
                              back: back + '#delivery-' + item.id,
                            }
                          )}
                        >
                          Установка №{item.equipmentId}
                        </Link>
                      ) : item.requestId ? (
                        <Link
                          href={
                            officeHref('/admin/requests/' + item.requestId, {
                              back: back + '#delivery-' + item.id,
                            }) + (item.visitId ? '#visit-' + item.visitId : '')
                          }
                        >
                          Заявка №{item.requestId}
                        </Link>
                      ) : (
                        'Объект не указан'
                      ),
                      <>
                        {notificationKind[item.kind]}
                        <small>
                          <time dateTime={item.eventAt.toISOString()}>
                            {when.format(item.eventAt)}
                          </time>
                        </small>
                        {item.visitId && <small>Выезд №{item.visitId}</small>}
                      </>,
                      item.channel === 'email' ? 'Email' : 'Кабинет',
                      <>
                        {item.isOverdue ? (
                          <Status tone="attention">Просрочено</Status>
                        ) : (
                          notificationState(item)
                        )}
                        {(item.failureReason || item.cancelReason) && (
                          <small>
                            {item.failureReason || item.cancelReason}
                          </small>
                        )}
                      </>,
                      <time
                        key="updated"
                        dateTime={notificationTime(item).toISOString()}
                      >
                        {when.format(notificationTime(item))}
                      </time>,
                      item.attempts,
                    ],
                  }))}
                />
              ) : (
                <Empty>
                  {delivery === 'overdue'
                    ? 'Нет просроченных отправок.'
                    : delivery === 'failed'
                      ? 'Ошибок отправки не зарегистрировано.'
                      : 'Здесь появится история, когда в очередь будут добавлены уведомления.'}
                </Empty>
              )}
              <OfficePagination
                path={deliveriesPath}
                search={state}
                pagination={queue}
                label="Страницы истории отправок"
              />
            </>
          )}
        </AsyncRegion>
      </Panel>
    </>
  );
}
