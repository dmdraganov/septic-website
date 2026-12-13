import Link from 'next/link';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { HiddenFields } from '@/shared/presentation/components/forms/ActionForm';
import { requestList } from '../../infra/office/requests.queries';
import { OfficeForm } from './OfficeForm';
import { requestQueueLabels } from './labels';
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
  return (
    <div className="office-task-previews">
      {(['overdue', 'unassigned'] as const).map((view) => (
        <AsyncRegion
          key={view}
          value={requestList({ view }, actorId)}
          fallback={null}
          label={null}
        >
          {({ rows }) =>
            rows.length > 0 && (
              <section className="office-task-preview">
                <h3>{requestQueueLabels[view]}</h3>
                <ul className="office-detail-list">
                  {rows.slice(0, previewSize).map((row) => {
                    const { request, topic, assignee, assigneeEmail } = row;
                    const overdue = view === 'overdue';
                    const canTake = !overdue && request.status === 'new';
                    const anchor = `today-task-${view}-${request.id}`;
                    const path = `/admin/requests/${request.id}`;
                    const returnTo = `${back}#${anchor}`;

                    return (
                      <li key={request.id} id={anchor}>
                        <div className="office-task-details">
                          <Link
                            href={officeHref(path, { back: returnTo })}
                            aria-label={`${request.name}, заявка №${request.id}`}
                          >
                            {request.name}
                          </Link>
                          <small>
                            {topic} №{request.id}
                          </small>
                          {overdue && request.nextContactAt && (
                            <small>
                              Срок {when.format(request.nextContactAt)}
                            </small>
                          )}
                          {overdue && (
                            <small>
                              Ответственный —{' '}
                              {assignee || assigneeEmail || 'не назначен'}
                            </small>
                          )}
                        </div>
                        {canTake ? (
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
                              officeHref(path, {
                                back: returnTo,
                                focus: overdue ? 'contact' : 'assignment',
                              }) +
                              (overdue
                                ? '#request-contact'
                                : '#request-assignment')
                            }
                          >
                            {overdue ? 'Записать контакт' : 'Назначить'}
                          </Link>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            )
          }
        </AsyncRegion>
      ))}
    </div>
  );
}
