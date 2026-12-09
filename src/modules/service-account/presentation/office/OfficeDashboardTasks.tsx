import Link from 'next/link';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { HiddenFields } from '@/shared/presentation/components/forms/ActionForm';
import { notificationContacts } from '../../infra/office/notifications.queries';
import { requestList } from '../../infra/office/requests.queries';
import { OfficeForm } from './OfficeForm';
import { officeHref, when } from './office-ui';
import { assignRequest } from './requests/request-actions';

const previewSize = 2;

export function OfficeDashboardTasks({
  actorId,
  back,
}: {
  actorId: number;
  back: string;
}) {
  const requestQueues = [
    { view: 'overdue', title: 'Перезвонить' },
    { view: 'unassigned', title: 'Распределить заявки' },
  ];

  return (
    <>
      {requestQueues.map(({ view, title }) => (
        <AsyncRegion
          key={view}
          value={requestList({ view }, actorId)}
          fallback={null}
          label={null}
        >
          {({ rows }) =>
            rows.length > 0 && (
              <section className="office-task-preview">
                <h3>{title}</h3>
                <ul className="office-detail-list">
                  {rows
                    .slice(0, previewSize)
                    .map(({ request, topic, assignee, assigneeEmail }) => (
                      <li
                        key={request.id}
                        id={`today-task-request-${request.id}`}
                      >
                        <div>
                          <strong>{request.name}</strong>
                          <small>
                            {topic} №{request.id}
                          </small>
                          {view === 'overdue' && request.nextContactAt && (
                            <small>
                              Срок {when.format(request.nextContactAt)}
                            </small>
                          )}
                          {view === 'overdue' && (
                            <small>
                              Ответственный —{' '}
                              {assignee || assigneeEmail || 'не назначен'}
                            </small>
                          )}
                        </div>
                        {view === 'unassigned' && request.status === 'new' ? (
                          <OfficeForm
                            action={assignRequest}
                            submit="Взять себе"
                            inline
                            secondary
                          >
                            <HiddenFields
                              fields={{
                                requestId: request.id,
                                revision: request.revision,
                                operation: 'assign',
                                assigneeId: actorId,
                                takeNew: 'true',
                              }}
                            />
                          </OfficeForm>
                        ) : (
                          <Link
                            className="office-text-link"
                            href={
                              officeHref('/admin/requests/' + request.id, {
                                back:
                                  back + '#today-task-request-' + request.id,
                                focus:
                                  view === 'overdue' ? 'contact' : undefined,
                              }) +
                              (view === 'overdue'
                                ? '#request-contact'
                                : '#request-assignment')
                            }
                          >
                            {view === 'overdue'
                              ? 'Записать контакт'
                              : 'Назначить'}
                          </Link>
                        )}
                      </li>
                    ))}
                </ul>
              </section>
            )
          }
        </AsyncRegion>
      ))}
      <AsyncRegion
        value={notificationContacts({})}
        fallback={null}
        label={null}
      >
        {({ rows }) =>
          rows.length > 0 && (
            <section className="office-task-preview">
              <h3>Сообщить о выезде или обслуживании</h3>
              <ul className="office-detail-list">
                {rows.slice(0, previewSize).map((item) => (
                  <li key={item.id} id={`today-task-contact-${item.id}`}>
                    <div>
                      <strong>{item.customer ?? 'Клиент'}</strong>
                      <small>{item.reason}</small>
                      {item.dueAt && (
                        <small>
                          {item.retryAt ? 'Повторить ' : 'Событие '}
                          {when.format(item.dueAt)}
                        </small>
                      )}
                      {item.retryAt && (
                        <small>
                          Ответственный — {item.retryAssignee || 'не назначен'}
                        </small>
                      )}
                    </div>
                    <Link
                      className="office-text-link"
                      href={
                        officeHref(
                          item.equipmentId
                            ? '/admin/equipment/' + item.equipmentId
                            : '/admin/requests/' + item.requestId,
                          {
                            back: back + '#today-task-contact-' + item.id,
                            task: String(item.id),
                          }
                        ) +
                        '#manual-contact-' +
                        item.id
                      }
                    >
                      Записать контакт
                    </Link>
                  </li>
                ))}
              </ul>
              <Link className="office-text-link" href="/admin/notifications">
                Все задачи связи
              </Link>
            </section>
          )
        }
      </AsyncRegion>
    </>
  );
}
