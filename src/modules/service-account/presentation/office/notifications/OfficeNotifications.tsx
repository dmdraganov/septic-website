import { OfficeResults, officeResultsKey } from '../OfficeResults';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import {
  OfficeDefinitionSkeleton,
  OfficeListSkeleton,
} from '../OfficeSkeletons';
import { TableSkeleton } from '../office-ui';
import Link from 'next/link';
import {
  notificationContacts,
  notificationDeliveries,
  notificationQueueHealth,
} from '../../../infra/office/notifications.queries';
import { type Search } from '@/shared/domain/office-search';
import {
  DataTable,
  Empty,
  Heading,
  OfficeDate,
  notificationState,
  notificationTime,
  officeHref,
  officeTableSort,
  OfficeViewNav,
  notificationKind,
  Panel,
  Status,
  when,
} from '../office-ui';

import { ActionField as Field } from '@/shared/presentation/components/forms/ActionForm';
import { OfficeFilterBar } from '../OfficeFilterBar';

const contactsPath = '/admin/notifications';
const deliveriesPath = contactsPath + '/deliveries';
const contactSources = [
  { value: '', label: 'Все задачи' },
  { value: 'failed', label: 'После ошибки отправки' },
];
const deliveryStates = [
  { value: '', label: 'Все отправки' },
  { value: 'failed', label: 'Ошибки отправки' },
  { value: 'overdue', label: 'Просрочены' },
];

function NotificationNav({
  deliveries = false,
  pageSize,
}: {
  deliveries?: boolean;
  pageSize?: string;
}) {
  return (
    <OfficeViewNav
      label="Разделы уведомлений"
      items={[
        {
          href: officeHref(contactsPath, { pageSize }),
          label: 'Задачи связи',
          current: !deliveries,
        },
        {
          href: officeHref(deliveriesPath, { pageSize }),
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
    pageSize: search.pageSize,
  };
  const failed = state.view === 'failed';
  const now = new Date();
  const list = notificationContacts(state);
  const back = officeHref(contactsPath, state);
  const resetKey = officeResultsKey(state);

  return (
    <>
      <Heading
        title="Связь с клиентами"
        description="Задачи, по которым нужно связаться с клиентом."
      />
      <NotificationNav pageSize={state.pageSize} />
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
        advanced={
          <Field
            name="view"
            label="Причина"
            initial={state.view}
            options={contactSources}
          />
        }
      />
      <Panel title="Связаться с клиентами" id="manual-contacts">
        <AsyncRegion
          value={list}
          resetKey={resetKey}
          fallback={<OfficeListSkeleton action />}
        >
          {(page) => (
            <OfficeResults
              path={contactsPath}
              search={state}
              pagination={page}
              label="Страницы задач связи"
            >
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
                                item.eventAt && (
                                  <span>
                                    Выезд{' '}
                                    <time dateTime={item.eventAt.toISOString()}>
                                      {when.format(item.eventAt)}
                                    </time>{' '}
                                    МСК
                                  </span>
                                )
                              )}
                              {item.retryAt && (
                                <span>
                                  Повторить контакт{' '}
                                  <time dateTime={item.retryAt.toISOString()}>
                                    {when.format(item.retryAt)}, МСК
                                  </time>
                                  {' · '}Ответственный —{' '}
                                  {item.retryAssignee || 'не назначен'}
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
            </OfficeResults>
          )}
        </AsyncRegion>
      </Panel>
    </>
  );
}

export function OfficeNotificationDeliveries({ search }: { search: Search }) {
  const delivery = search.delivery === 'all' ? '' : search.delivery;
  const overdue = delivery === 'overdue';
  const columns = [
    'Объект',
    '№ отправки',
    'Событие',
    'Канал',
    'Состояние',
    'Обновление, МСК',
    ...(overdue ? ['Срок отправки'] : []),
    'Попытки',
  ];
  const state = {
    delivery,
    sort: !overdue && search.sort === 'delivery-desc' ? undefined : search.sort,
    page: search.page ?? search.deliveryPage,
    pageSize: search.pageSize,
  };
  const sorting = officeTableSort(
    deliveriesPath,
    state,
    overdue
      ? [
          {
            column: 'Срок отправки',
            value: '',
            label: 'По ближайшему сроку',
            direction: 'ascending',
          },
          {
            column: 'Срок отправки',
            value: 'delivery-desc',
            label: 'По самому позднему сроку',
            direction: 'descending',
          },
          {
            column: '№ отправки',
            value: 'newest',
            label: 'Сначала новые',
            direction: 'descending',
          },
          {
            column: '№ отправки',
            value: 'oldest',
            label: 'Сначала старые',
            direction: 'ascending',
          },
        ]
      : [
          {
            column: '№ отправки',
            value: '',
            label: 'Сначала новые',
            direction: 'descending',
          },
          {
            column: '№ отправки',
            value: 'oldest',
            label: 'Сначала старые',
            direction: 'ascending',
          },
        ]
  );
  const table = {
    columns: columns,
    columnWidths: overdue
      ? [15, 9, 13, 8, 15, 16, 14, 10]
      : [18, 10, 18, 9, 18, 17, 10],
    sortColumns: sorting.columns,
    numericColumns: [1, columns.length - 1],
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
      <NotificationNav deliveries pageSize={state.pageSize} />
      <Panel title="Очередь отправки" className="office-delivery-health">
        <AsyncRegion
          value={health}
          fallback={
            <OfficeDefinitionSkeleton
              labels={['Последняя успешная обработка', 'Просроченные отправки']}
            />
          }
        >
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
        sort={sorting.options}
        sortInTable
        filters={[
          {
            name: 'delivery',
            label: 'Состояние',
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
      <Panel title="Отправки" id="notification-deliveries">
        <AsyncRegion
          value={list}
          resetKey={officeResultsKey(state)}
          fallback={<TableSkeleton {...table} />}
        >
          {(queue) => (
            <OfficeResults
              path={deliveriesPath}
              search={state}
              pagination={queue}
              label="Страницы истории отправок"
            >
              {queue.rows.length ? (
                <DataTable
                  {...table}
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
                      item.id,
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
                        {item.contactTask && (
                          <>
                            <small>{item.contactTask.reason}</small>
                            <Link
                              className="office-text-link"
                              href={
                                officeHref(
                                  item.equipmentId
                                    ? '/admin/equipment/' + item.equipmentId
                                    : '/admin/requests/' + item.requestId,
                                  {
                                    back: back + '#delivery-' + item.id,
                                    task: String(item.contactTask.id),
                                  }
                                ) +
                                '#manual-contact-' +
                                item.contactTask.id
                              }
                            >
                              Открыть задачу связи №{item.contactTask.id}
                            </Link>
                          </>
                        )}
                      </>,
                      <time
                        key="updated"
                        dateTime={notificationTime(item).toISOString()}
                      >
                        {when.format(notificationTime(item))}
                      </time>,
                      ...(overdue
                        ? [
                            <time
                              key="due"
                              dateTime={item.availableAt.toISOString()}
                            >
                              {when.format(item.availableAt)}
                            </time>,
                          ]
                        : []),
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
            </OfficeResults>
          )}
        </AsyncRegion>
      </Panel>
    </>
  );
}
