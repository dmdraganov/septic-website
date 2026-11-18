import Link from 'next/link';
import { notificationRows } from '../../../infra/office/notifications.queries';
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
  notificationKind,
  Panel,
  Status,
  when,
} from '../office-ui';

export async function OfficeNotifications({ search }: { search: Search }) {
  const now = new Date();
  const failed = search.view === 'failed';
  const path = '/admin/notifications';
  const delivery = search.delivery ?? (failed ? 'failed' : 'all');
  const state = {
    ...search,
    delivery,
    deliveryPage: search.deliveryPage ?? search.page,
    page: undefined,
  };
  const data = await notificationRows(state, now);
  const back = officeHref(path, state);
  const filterLink = (change: Search, anchor: string) =>
    officeHref(path, { ...state, ...change }) + '#' + anchor;
  const workerLate = data.workerLate;
  return (
    <>
      <Heading
        title="Уведомления"
        description="Отправка напоминаний и задачи связаться с клиентом."
      />
      <Panel
        id="manual-contacts"
        title="Связаться с клиентами"
        count={data.manual.total}
      >
        <nav className="office-tabs" aria-label="Фильтр задач связи">
          <Link
            href={filterLink(
              { view: undefined, contactPage: undefined },
              'manual-contacts'
            )}
            aria-current={!failed ? 'page' : undefined}
          >
            Все задачи связи
          </Link>
          <Link
            href={filterLink(
              { view: 'failed', contactPage: undefined },
              'manual-contacts'
            )}
            aria-current={failed ? 'page' : undefined}
          >
            После ошибки отправки
          </Link>
        </nav>
        {data.manual.rows.length ? (
          <ul className="office-detail-list">
            {data.manual.rows.map((item) => {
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
                            Обслуживание <OfficeDate day={item.serviceOn} />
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
          path={path}
          search={state}
          pagination={data.manual}
          pageParam="contactPage"
          label="Страницы задач связи"
          anchor="manual-contacts"
        />
      </Panel>
      <Panel id="notification-deliveries" title="История отправок">
        <dl className="office-definition">
          <div>
            <dt>Обработчик</dt>
            <dd>
              <Status tone={workerLate ? 'attention' : 'neutral'}>
                {data.worker
                  ? workerLate
                    ? 'Давно не было успешной обработки'
                    : 'Недавно обработал очередь'
                  : 'Нет успешных запусков'}
              </Status>
              {data.worker && (
                <small>
                  Последняя успешная обработка{' '}
                  <time dateTime={data.worker.lastSuccessAt.toISOString()}>
                    {when.format(data.worker.lastSuccessAt)}
                  </time>{' '}
                  МСК
                </small>
              )}
            </dd>
          </div>
          <div>
            <dt>Очередь</dt>
            <dd>
              {data.pending ? (
                <Link
                  href={filterLink(
                    { delivery: 'overdue', deliveryPage: undefined },
                    'notification-deliveries'
                  )}
                >
                  <Status tone="attention">
                    Просрочено: {data.pending.toLocaleString('ru-RU')}
                  </Status>
                </Link>
              ) : (
                <Status tone="neutral">Нет просроченных отправок</Status>
              )}
            </dd>
          </div>
        </dl>
        {(workerLate || data.pending > 0) && (
          <p className="office-muted">
            Сообщите администратору, если очередь не обрабатывается. По срочным
            событиям свяжитесь с клиентом из карточки заявки или установки.
          </p>
        )}
        <nav className="office-tabs" aria-label="Фильтр истории отправок">
          <Link
            href={filterLink(
              { delivery: 'all', deliveryPage: undefined },
              'notification-deliveries'
            )}
            aria-current={
              delivery === 'all' || delivery === '' ? 'page' : undefined
            }
          >
            Все отправки
          </Link>
          <Link
            href={filterLink(
              { delivery: 'failed', deliveryPage: undefined },
              'notification-deliveries'
            )}
            aria-current={delivery === 'failed' ? 'page' : undefined}
          >
            Ошибки отправки
          </Link>
          <Link
            href={filterLink(
              { delivery: 'overdue', deliveryPage: undefined },
              'notification-deliveries'
            )}
            aria-current={delivery === 'overdue' ? 'page' : undefined}
          >
            Просрочены
          </Link>
        </nav>
        {data.queue.rows.length ? (
          <DataTable
            numericColumns={[5]}
            columns={[
              'Объект',
              'Событие',
              'Канал',
              'Состояние',
              'Обновление, МСК',
              'Попытки',
            ]}
            rows={data.queue.rows.map((item) => ({
              key: item.id,
              cells: [
                item.equipmentId ? (
                  <Link
                    id={'delivery-' + item.id}
                    href={officeHref('/admin/equipment/' + item.equipmentId, {
                      back: back + '#delivery-' + item.id,
                    })}
                  >
                    Установка №{item.equipmentId}
                  </Link>
                ) : item.requestId ? (
                  <Link
                    id={'delivery-' + item.id}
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
                    <small>{item.failureReason || item.cancelReason}</small>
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
          path={path}
          search={state}
          pagination={data.queue}
          pageParam="deliveryPage"
          label="Страницы истории отправок"
          anchor="notification-deliveries"
        />
      </Panel>
    </>
  );
}
