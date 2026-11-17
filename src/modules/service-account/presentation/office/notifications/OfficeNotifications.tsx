import Link from 'next/link';
import { notificationRows } from '../../../infra/office/notifications.queries';
import { type Search } from '@/modules/service-account/domain/office-search';
import {
  DataTable,
  Empty,
  Heading,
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
  const failed = search.view === 'failed';
  const path = '/admin/notifications';
  const delivery = search.delivery ?? (failed ? 'failed' : 'all');
  const state = {
    ...search,
    delivery,
    deliveryPage: search.deliveryPage ?? search.page,
    page: undefined,
  };
  const data = await notificationRows(state);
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
                <li key={item.id}>
                  <div>
                    <strong>{item.reason}</strong>
                    <small className="office-meta">
                      <span>
                        {label} №{id}
                      </span>
                      <time dateTime={item.createdAt.toISOString()}>
                        {when.format(item.createdAt)}
                      </time>
                    </small>
                  </div>
                  <Link
                    href={
                      officeHref('/admin/' + object + '/' + id, {
                        back: back + '#manual-contacts',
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
          <Empty>Сейчас нет задач ручного контакта в этом списке.</Empty>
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
      <Panel
        id="notification-deliveries"
        title="История отправок"
        action={
          <Status tone={workerLate ? 'attention' : 'good'}>
            {workerLate
              ? 'Автоотправка требует проверки'
              : 'Автоотправка работает'}
          </Status>
        }
      >
        <p className="office-muted">
          {data.worker
            ? 'Последняя успешная обработка: ' +
              when.format(data.worker.lastSuccessAt) +
              '. '
            : 'Автоотправка ещё не запускалась. '}
          {data.pending ? 'Просрочено в очереди: ' + data.pending + '. ' : ''}
          {workerLate &&
            'Свяжитесь с клиентами из списка вручную и сообщите администратору о сбое.'}
        </p>
        <nav className="office-tabs" aria-label="Фильтр истории отправок">
          <Link
            href={filterLink(
              { delivery: 'all', deliveryPage: undefined },
              'notification-deliveries'
            )}
            aria-current={delivery !== 'failed' ? 'page' : undefined}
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
        </nav>
        {data.queue.rows.length ? (
          <DataTable
            numericColumns={[5]}
            columns={[
              'Объект',
              'Событие',
              'Канал',
              'Состояние',
              'Время',
              'Попытки',
            ]}
            rows={data.queue.rows.map((item) => ({
              key: item.id,
              cells: [
                item.requestId ? (
                  <Link href={'/admin/requests/' + item.requestId}>
                    Заявка №{item.requestId}
                  </Link>
                ) : (
                  <Link href={'/admin/equipment/' + item.equipmentId}>
                    Установка №{item.equipmentId}
                  </Link>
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
                  {notificationState(item)}
                  {(item.failureReason || item.cancelReason) && (
                    <small>{item.failureReason || item.cancelReason}</small>
                  )}
                </>,
                when.format(notificationTime(item)),
                item.attempts,
              ],
            }))}
          />
        ) : (
          <Empty>Отправок пока нет.</Empty>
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
