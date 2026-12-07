import { isClosedRequest } from '@/modules/requests/domain/request-status';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { LinesSkeleton } from '@/shared/presentation/components/DataSkeleton';
import { Skeleton } from '@/shared/presentation/components/Skeleton';
import { randomUUID } from 'node:crypto';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Phone } from 'lucide-react';
import { REQUEST_TOPICS } from '@/modules/requests/domain/request-topic';
import { moscowDate } from '../../../domain/service-account';
import {
  productOptions,
  staffDirectory,
} from '../../../infra/office/lookups.queries';
import {
  requestEquipment,
  requestEvents,
  requestNotifications,
  requestOverview,
  requestRelations,
  requestReviewInvitation,
  requestStatusHistory,
  requestVisits,
} from '../../../infra/office/requests.queries';
import { startResource } from '@/shared/infra/start-resource';
import { requestLabels } from '../labels';
import {
  officeClientPath,
  officeReturnHref,
  type Search,
} from '@/modules/service-account/domain/office-search';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import { OfficeForm } from '../OfficeForm';
import { OfficeActionTrigger } from '../OfficeActionTrigger';
import { addRequestNote } from './request-actions';
import {
  Disclosure,
  Heading,
  officeHref,
  Panel,
  Status,
  when,
} from '../office-ui';
import { sourceLabel, ContactDeadline } from './office-request-ui';
import {
  RequestContactPanelBody,
  RequestContactPanelFrame,
  RequestNotificationsPanelBody,
  RequestNotificationsPanelFrame,
} from './OfficeRequestContact';
import {
  RequestVisitsPanelBody,
  RequestVisitsPanelFrame,
} from './OfficeRequestVisits';
import {
  RequestOutcomePanelBody,
  RequestOutcomePanelFrame,
  ReopenRequestPanel,
  RequestEstimatePanel,
} from './OfficeRequestOutcome';
import {
  RequestAccountPanel,
  RelatedRequestsPanelBody,
  RelatedRequestsPanelFrame,
  ReviewInvitationPanel,
} from './OfficeRequestRelations';

const eventNames: Record<string, string> = {
  contact: 'Попытка контакта',
  equipment: 'Связанная установка',
  note: 'Внутренняя заметка',
  duplicate: 'Связанная заявка',
  visit: 'Выезд',
  finished: 'Результат',
  closed: 'Закрытие',
  correction: 'Исправление',
  consent: 'Согласие при ручном приёме',
  assign: 'Ответственный',
};

function eventTime(value: unknown) {
  if (typeof value !== 'string') return null;
  const time = new Date(value);
  return Number.isFinite(time.getTime()) ? time : null;
}

function formatRequestEvent(
  text: string,
  details?: Record<string, unknown> | null
) {
  function interval(value: unknown) {
    if (!value || typeof value !== 'object' || !('startsAt' in value))
      return null;
    const start = eventTime(value.startsAt);
    const end = 'endsAt' in value ? eventTime(value.endsAt) : null;
    return start && (end ? when.formatRange(start, end) : when.format(start));
  }
  const from = interval(details?.from);
  const to = interval(details?.to);
  const reason = typeof details?.reason === 'string' ? details.reason : '';
  return [
    text,
    from && 'Было: ' + from,
    to && 'Стало: ' + to,
    reason && 'Причина: ' + reason,
  ].filter(Boolean);
}

const backLabels: Record<string, string> = {
  visits: 'К календарю',
  notifications: 'К уведомлениям',
  reviews: 'К отзывам',
  audit: 'К журналу',
  clients: 'К клиенту',
  access: 'К аккаунту',
  equipment: 'К установке',
  requests: 'К заявкам',
};

export function OfficeRequestDetail({
  id,
  search,
  actorId,
  admin,
}: {
  id: number;
  search: Search;
  actorId: number;
  admin: boolean;
}) {
  const backValue = officeReturnHref(search.back, [
    '/admin',
    '/admin/requests',
    '/admin/visits',
    '/admin/notifications',
    '/admin/notifications/deliveries',
    '/admin/reviews',
    /^\/admin\/reviews\/[0-9a-f-]{36}$/iu,
    '/admin/audit',
    officeClientPath,
    /^\/admin\/equipment\/[1-9]\d*$/u,
  ]);
  const back = backValue ?? '/admin/requests';
  const backSection = back.split(/[?#]/u, 1)[0].split('/')[2];
  const returnHref = officeHref('/admin/requests/' + id, { back: backValue });
  const resetKey = JSON.stringify([id, search]);
  const now = new Date();
  const view = startResource(
    requestOverview(id).then((row) => {
      if (!row) notFound();
      const { request, topicCode } = row;
      const active = !isClosedRequest(request.status);
      return {
        ...row,
        snapshot: { requestId: request.id, revision: request.revision },
        active,
        overdue:
          active &&
          request.nextContactAt !== null &&
          request.nextContactAt < now,
        works:
          topicCode === REQUEST_TOPICS.installation ||
          topicCode === REQUEST_TOPICS.maintenance,
        purchase: topicCode === REQUEST_TOPICS.purchase,
      };
    })
  );
  const visits = startResource(view.then(() => requestVisits(id)));
  const activeVisit = startResource(
    visits.then((visits) =>
      visits.find(
        (visit) => visit.status === 'scheduled' || visit.status === 'confirmed'
      )
    )
  );
  const events = startResource(view.then(() => requestEvents(id)));
  const staff = startResource(
    view.then(({ active, request }) =>
      active || request.assigneeId !== null ? staffDirectory() : []
    )
  );

  return (
    <>
      <Heading
        title={
          <AsyncRegion
            value={view}
            fallback={<Skeleton className="h-8 w-56" />}
            label={null}
            errorFallback={'Заявка №' + id}
          >
            {({ topic }) => topic + ' №' + id}
          </AsyncRegion>
        }
        description={
          <AsyncRegion
            value={view}
            fallback={<Skeleton className="h-4 w-40" />}
            label={null}
            errorFallback={null}
          >
            {({ request }) => (
              <span className="office-meta">
                <span>{sourceLabel(request.source)}</span>
                <time dateTime={request.createdAt.toISOString()}>
                  {when.format(request.createdAt)}
                </time>
              </span>
            )}
          </AsyncRegion>
        }
        back={{
          href: back,
          label: backSection ? backLabels[backSection] : 'К сводке за сегодня',
        }}
      />
      <section
        className="office-request-overview"
        aria-label="Состояние заявки"
      >
        <div className="office-request-overview-item">
          <small>Статус</small>
          <AsyncRegion
            value={view}
            fallback={<Skeleton className="h-4 w-24" />}
          >
            {({ request }) => (
              <Status
                tone={
                  request.status === 'new'
                    ? 'attention'
                    : request.status === 'completed'
                      ? 'good'
                      : 'neutral'
                }
              >
                {requestLabels[request.status]}
              </Status>
            )}
          </AsyncRegion>
        </div>
        <div className="office-request-overview-item">
          <small>Ответственный</small>
          <strong>
            <AsyncRegion
              value={Promise.all([view, staff])}
              fallback={<Skeleton className="h-4 w-28" />}
              label={null}
              errorFallback="Недоступно"
            >
              {([{ request }, staff]) => {
                const assignee = staff.find(
                  ({ id }) => id === request.assigneeId
                );
                return assignee?.name ?? assignee?.email ?? 'Не назначен';
              }}
            </AsyncRegion>
          </strong>
        </div>
        <div className="office-request-overview-item">
          <small>Следующий контакт, МСК</small>
          <AsyncRegion
            value={view}
            fallback={<Skeleton className="h-4 w-28" />}
          >
            {({ request, active }) => (
              <ContactDeadline
                date={request.nextContactAt}
                now={now}
                active={active}
              />
            )}
          </AsyncRegion>
          <AsyncRegion value={activeVisit} fallback={null} label={null}>
            {(activeVisit) =>
              activeVisit && (
                <Link
                  className="office-text-link"
                  href={'#visit-' + activeVisit.id}
                >
                  Выезд: {when.format(activeVisit.startsAt)}
                </Link>
              )
            }
          </AsyncRegion>
        </div>
        <AsyncRegion value={view} fallback={<Skeleton className="h-12 w-40" />}>
          {({ request, active, overdue, works }) =>
            active && (
              <div className="action-row">
                {overdue ? (
                  <>
                    <a className="action-button" href={'tel:' + request.phone}>
                      <Phone size={16} aria-hidden /> Позвонить
                    </a>
                    <OfficeActionTrigger
                      id="request-contact"
                      label="Записать контакт"
                      secondary
                    />
                  </>
                ) : request.status === 'new' ? (
                  <OfficeActionTrigger
                    id="request-assignment"
                    label="Взять в работу"
                  />
                ) : works ? (
                  <AsyncRegion
                    value={activeVisit}
                    fallback={<Skeleton className="h-12 w-40" />}
                  >
                    {(visit) =>
                      !visit ? (
                        <OfficeActionTrigger
                          id="request-schedule"
                          label="Назначить выезд"
                        />
                      ) : (
                        <OfficeActionTrigger
                          id="request-contact"
                          label="Записать контакт"
                        />
                      )
                    }
                  </AsyncRegion>
                ) : (
                  <OfficeActionTrigger
                    id="request-contact"
                    label="Записать контакт"
                  />
                )}
              </div>
            )
          }
        </AsyncRegion>
      </section>
      <div className="office-grid office-detail-grid">
        <div className="office-stack">
          <RequestContactPanelFrame>
            <AsyncRegion value={view} fallback={<LinesSkeleton lines={4} />}>
              {({ request, snapshot, active, overdue }) => (
                <RequestContactPanelBody
                  request={request}
                  requestId={id}
                  snapshot={snapshot}
                  active={active}
                  actorId={actorId}
                  staff={staff}
                  overdue={overdue}
                  back={back}
                  contactDetails={
                    <AsyncRegion
                      value={events}
                      fallback={
                        <div>
                          <dt>Последний контакт</dt>
                          <dd>
                            <Skeleton className="h-4 w-40" />
                          </dd>
                        </div>
                      }
                    >
                      {(events) => <ContactDetails events={events} />}
                    </AsyncRegion>
                  }
                />
              )}
            </AsyncRegion>
          </RequestContactPanelFrame>
          <RequestVisitsPanelFrame>
            <AsyncRegion
              value={Promise.all([view, visits, activeVisit])}
              fallback={<LinesSkeleton lines={4} />}
            >
              {([{ request, snapshot, active }, visits, activeVisit]) => (
                <RequestVisitsPanelBody
                  request={request}
                  snapshot={snapshot}
                  active={active}
                  data={{ visits }}
                  visit={activeVisit}
                  now={now}
                />
              )}
            </AsyncRegion>
          </RequestVisitsPanelFrame>
          <RequestOutcomePanelFrame>
            <AsyncRegion value={view} fallback={<LinesSkeleton lines={4} />}>
              {({ request, snapshot, active, works, purchase }) => (
                <AsyncRegion
                  value={Promise.all([
                    active ? activeVisit : undefined,
                    works &&
                    (active ||
                      (admin &&
                        request.status === 'completed' &&
                        request.equipmentId))
                      ? requestEquipment(request)
                      : [],
                    active && purchase ? productOptions() : [],
                  ])}
                  fallback={<LinesSkeleton lines={4} />}
                >
                  {([activeVisit, equipment, products]) => (
                    <RequestOutcomePanelBody
                      request={request}
                      snapshot={snapshot}
                      active={active}
                      works={works}
                      purchase={purchase}
                      visit={activeVisit}
                      now={now}
                      today={moscowDate(now)}
                      data={{ equipment }}
                      products={products}
                      admin={admin}
                      returnHref={returnHref}
                    />
                  )}
                </AsyncRegion>
              )}
            </AsyncRegion>
          </RequestOutcomePanelFrame>
          <AsyncRegion value={view} fallback={null} label={null}>
            {({ request, snapshot }) => (
              <ReopenRequestPanel
                admin={admin}
                request={request}
                snapshot={snapshot}
              />
            )}
          </AsyncRegion>
        </div>
        <div className="office-stack">
          <AsyncRegion
            value={view}
            fallback={
              <Panel title="Связь с кабинетом">
                <LinesSkeleton />
              </Panel>
            }
          >
            {({ request, account, snapshot }) => (
              <RequestAccountPanel
                key={request.id}
                request={request}
                account={account}
                admin={admin}
                snapshot={snapshot}
                accountQuery={(search.account ?? request.phone).trim()}
              />
            )}
          </AsyncRegion>
          <RelatedRequestsPanelFrame>
            <AsyncRegion
              value={view.then(async ({ request, snapshot }) => ({
                snapshot,
                ...(await requestRelations(request)),
              }))}
              fallback={<LinesSkeleton lines={4} />}
            >
              {({ snapshot, links, candidates }) => {
                const linkedIds = links.map((link) =>
                  link.requestId === id ? link.relatedId : link.requestId
                );
                return (
                  <RelatedRequestsPanelBody
                    linkedIds={linkedIds}
                    admin={admin}
                    snapshot={snapshot}
                    duplicates={candidates.filter(
                      ({ id }) => !linkedIds.includes(id)
                    )}
                  />
                );
              }}
            </AsyncRegion>
          </RelatedRequestsPanelFrame>
          <AsyncRegion
            value={view}
            fallback={
              <Panel title="Смета">
                <LinesSkeleton />
              </Panel>
            }
          >
            {({ request, snapshot }) => (
              <RequestEstimatePanel request={request} snapshot={snapshot} />
            )}
          </AsyncRegion>
          <RequestNotificationsPanelFrame>
            <AsyncRegion
              value={view.then(
                async ({ request, snapshot, active, overdue }) => ({
                  request,
                  snapshot,
                  active,
                  overdue,
                  data: await requestNotifications(id),
                })
              )}
              resetKey={resetKey}
              fallback={<LinesSkeleton lines={4} />}
            >
              {(data) => (
                <RequestNotificationsPanelBody task={search.task} {...data} />
              )}
            </AsyncRegion>
          </RequestNotificationsPanelFrame>
          <AsyncRegion value={view} fallback={null} label={null}>
            {({ request }) =>
              request.status === 'completed' && (
                <AsyncRegion
                  value={requestReviewInvitation(id)}
                  fallback={
                    <Panel title="Приглашение оставить отзыв">
                      <LinesSkeleton />
                    </Panel>
                  }
                >
                  {(data) => (
                    <ReviewInvitationPanel
                      request={request}
                      data={data}
                      back={
                        (backSection === 'reviews'
                          ? '/admin/requests/' + id
                          : returnHref) + '#review-invitation'
                      }
                    />
                  )}
                </AsyncRegion>
              )
            }
          </AsyncRegion>
        </div>
      </div>
      <Panel title="История">
        <Disclosure title="Добавить внутреннюю заметку">
          <AsyncRegion value={view} fallback={<LinesSkeleton />}>
            {({ snapshot }) => (
              <OfficeForm
                action={addRequestNote}
                submit="Добавить заметку"
                pendingLabel="Добавляем заметку…"
                successLabel="Заметка добавлена."
                resetOnSuccess
              >
                <Hidden
                  fields={{ ...snapshot, operation: 'note', key: randomUUID() }}
                />
                <Field
                  name="summary"
                  label="Заметка для сотрудников"
                  type="textarea"
                  required
                  maxLength={2000}
                />
              </OfficeForm>
            )}
          </AsyncRegion>
        </Disclosure>
        <AsyncRegion
          value={Promise.all([
            events,
            view.then(() => requestStatusHistory(id)),
          ])}
          fallback={<LinesSkeleton lines={5} />}
        >
          {([events, history]) => (
            <RequestHistory events={events} history={history} />
          )}
        </AsyncRegion>
      </Panel>
    </>
  );
}

type Events = Awaited<ReturnType<typeof requestEvents>>;

function ContactDetails({ events }: { events: Events }) {
  const sourceContact = events.find(
    ({ entry }) =>
      entry.kind === 'consent' &&
      entry.details?.channel === 'messenger' &&
      typeof entry.details?.sourceContact === 'string'
  )?.entry.details?.sourceContact;
  const lastContact = events
    .filter(({ entry }) => entry.kind === 'contact')
    .map(({ entry }) => ({
      entry,
      at: eventTime(entry.details?.contactAt) ?? entry.createdAt,
    }))
    .sort((a, b) => b.at.getTime() - a.at.getTime())[0];
  return (
    <>
      {typeof sourceContact === 'string' && (
        <div>
          <dt>Контакт в мессенджере</dt>
          <dd>{sourceContact}</dd>
        </div>
      )}
      <div>
        <dt>Последний контакт</dt>
        <dd>
          {lastContact ? (
            <>
              {when.format(lastContact.at)}
              <br />
              {lastContact.entry.text}
            </>
          ) : (
            'Попыток контакта пока нет.'
          )}
        </dd>
      </div>
    </>
  );
}

function RequestHistory({
  events,
  history,
}: {
  events: Events;
  history: Awaited<ReturnType<typeof requestStatusHistory>>;
}) {
  const entries = [
    ...history.map(({ entry, actor }) => ({
      id: 'status-' + entry.id,
      at: entry.changedAt,
      actor,
      title: 'Статус заявки',
      text: [requestLabels[entry.status]],
    })),
    ...events.map(({ entry, actor }) => ({
      id: 'event-' + entry.id,
      at: entry.createdAt,
      actor,
      title: eventNames[entry.kind] ?? 'Действие',
      text: formatRequestEvent(entry.text, entry.details),
    })),
  ].sort((left, right) => right.at.getTime() - left.at.getTime());
  return (
    <ol className="office-history">
      {entries.map(({ id, at, actor, title, text }) => (
        <li key={id}>
          <strong>{title}</strong>
          {text.map((line, index) => (
            <p key={index}>{line}</p>
          ))}
          <small className="office-meta">
            <time dateTime={at.toISOString()}>{when.format(at)}</time>
            {actor && <span>{actor}</span>}
          </small>
        </li>
      ))}
    </ol>
  );
}
