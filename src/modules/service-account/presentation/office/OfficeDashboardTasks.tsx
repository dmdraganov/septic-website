import Link from 'next/link';
import { HiddenFields } from '@/shared/presentation/components/forms/ActionForm';
import { ReloadDataNotice } from '@/shared/presentation/components/ReloadDataNotice';
import type { officeDashboard } from '../../infra/office/dashboard.queries';
import { OfficeForm } from './OfficeForm';
import { officeHref, when } from './office-ui';
import { assignRequest } from './requests/request-actions';
import styles from './OfficeDashboard.module.css';

type Tasks = Awaited<ReturnType<typeof officeDashboard>>['counts'];

function lateness(now: Date, due: Date) {
  const minutes = Math.floor((now.getTime() - due.getTime()) / 60000);
  if (!minutes) return 'меньше минуты';
  const hours = Math.floor(minutes / 60);
  return [hours && `${hours} ч`, minutes % 60 && `${minutes % 60} мин`]
    .filter(Boolean)
    .join(' ');
}

export function OfficeDashboardTasks({
  tasks,
  view,
  back,
}: {
  tasks: Tasks;
  view: keyof Tasks['previews'];
  back: string;
}) {
  const { actorId, now, previews } = tasks;
  if (!previews[view])
    return <ReloadDataNotice message="Не удалось загрузить очередь." />;
  if (!tasks[view]) return null;
  if (view === 'reviews') {
    return (
      <ul className={styles.rows}>
        {previews.reviews?.map((review) => (
          <li key={review.id}>
            <div>
              <strong>{review.name}</strong>
              <small>
                <span className="inline-meta">
                  <span>Заявка №{review.requestId}</span>
                  <time dateTime={review.createdAt.toISOString()}>
                    {when.format(review.createdAt)} МСК
                  </time>
                </span>
              </small>
            </div>
            <Link
              href={`/admin/reviews?moderation=new&sort=oldest#review-${review.id}`}
            >
              Проверить
            </Link>
          </li>
        ))}
      </ul>
    );
  }
  const call = view !== 'unassigned';
  const focus = call ? 'contact' : 'assignment';
  return (
    <ul className={styles.rows}>
      {previews[view]?.map((row) => {
        const anchor = `today-task-${view}-${row.id}`;
        const path = `/admin/requests/${row.id}`;
        const returnTo = `${back}#${anchor}`;
        return (
          <li key={row.id} id={anchor}>
            <div>
              {call && row.nextContactAt && (
                <small className={view === 'overdue' ? styles.late : undefined}>
                  <span className="inline-meta">
                    <span>Срок {when.format(row.nextContactAt)} МСК</span>
                    {view === 'overdue' && (
                      <span>Просрочка: {lateness(now, row.nextContactAt)}</span>
                    )}
                  </span>
                </small>
              )}
              <Link
                href={officeHref(path, { back: returnTo })}
                aria-label={`${row.name}, заявка №${row.id}`}
              >
                {row.name}
              </Link>
              <small>
                {row.topic} №{row.id}
              </small>
              {(row.locality || row.address) && (
                <small>
                  {[row.locality, row.address].filter(Boolean).join(', ')}
                </small>
              )}
              {call && (
                <small>
                  Ответственный —{' '}
                  {row.assignee || row.assigneeEmail || 'не назначен'}
                </small>
              )}
            </div>
            {!call && row.status === 'new' ? (
              <OfficeForm
                action={assignRequest}
                submit="Взять себе"
                inline
                secondary
              >
                <HiddenFields
                  fields={{
                    requestId: row.id,
                    revision: row.revision,
                    operation: 'assign',
                    assigneeId: actorId,
                    takeNew: 'true',
                  }}
                />
              </OfficeForm>
            ) : (
              <div className={styles.actions}>
                {call && <a href={'tel:' + row.phone}>Позвонить</a>}
                <Link
                  href={
                    officeHref(path, { back: returnTo, focus }) +
                    `#request-${focus}`
                  }
                >
                  {call ? 'Записать контакт' : 'Назначить'}
                </Link>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
