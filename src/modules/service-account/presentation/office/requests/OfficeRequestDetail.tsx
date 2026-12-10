import { isClosedRequest } from '@/modules/requests/domain/request-status';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { OfficeListSkeleton, OfficeRegionLoading } from '../OfficeSkeletons';
import { Skeleton } from '@/shared/presentation/components/Skeleton';
import { randomUUID } from 'node:crypto';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Phone } from 'lucide-react';
import { REQUEST_TOPICS } from '@/modules/requests/domain/request-topic';
import { moscowDate } from '../../../domain/service-account';
import { isActiveVisit } from '../../../domain/visit';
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
import { officeReturnHref, type Search } from '@/shared/domain/office-search';
import { officeClientPath } from '../../../domain/office-request';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import { OfficeForm } from '../OfficeForm';
import { OfficeActionTrigger } from '../OfficeActionTrigger';
import { addRequestNote, assignRequest } from './request-actions';
import {
  Disclosure,
  Heading,
  officeHref,
  officeVisitStatus,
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
  notifications: 'К задачам связи',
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
    '/admin/requests/new',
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
  const backPath = back.split(/[?#]/u, 1)[0];
  const backSection = backPath.split('/')[2];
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
    visits.then((visits) => visits.find((visit) => isActiveVisit(visit.status)))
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
            fallback={'Заявка №' + id}
            label={null}
            errorFallback={'Заявка №' + id}
          >
            {({ topic }) => topic + ' №' + id}
          </AsyncRegion>
        }
        description={
          <AsyncRegion
            value={view}
            fallback={null}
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
          label:
            backPath === '/admin/requests/new'
              ? 'К новой заявке'
              : backPath === '/admin/notifications/deliveries'
                ? 'К истории отправок'
                : backSection
                  ? backLabels[backSection]
                  : 'К сводке за сегодня',
        }}
      />
      <section
        className="office-request-overview"
        aria-label="Состояние заявки"
      >
        <div className="office-request-overview-item">
          <small>Клиент</small>
          <AsyncRegion
            value={view}
            fallback={
              <>
                <Skeleton className="h-6 w-28" />
                <span className="flex min-h-11 items-center" aria-hidden="true">
                  <Skeleton className="h-4 w-28" />
                </span>
              </>
            }
          >
            {({ request }) => (
              <>
                <strong>{request.name}</strong>
                <a className="office-text-link" href={'tel:' + request.phone}>
                  {request.phone}
                </a>
              </>
            )}
          </AsyncRegion>
        </div>
        <div className="office-request-overview-item">
          <small>Статус</small>
          <AsyncRegion
            value={view}
            fallback={<Skeleton className="h-6 w-24" />}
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
        </div>
        <div className="office-request-overview-item">
          <small>Ближайший выезд, МСК</small>
          <AsyncRegion value={activeVisit} fallback={null} label={null}>
            {(activeVisit) =>
              activeVisit ? (
                <>
                  <Link
                    className="office-text-link"
                    href={'#visit-' + activeVisit.id}
                  >
                    {when.format(activeVisit.startsAt)}
                  </Link>
                  <small>{officeVisitStatus(activeVisit).label}</small>
                </>
              ) : (
                'Не назначен'
              )
            }
          </AsyncRegion>
        </div>
        <AsyncRegion
          value={Promise.all([view, activeVisit])}
          fallback={null}
          label={null}
        >
          {([{ request, snapshot, active, overdue, works }, visit]) =>
            active && (
              <div className="action-row">
                {request.status === 'new' && request.assigneeId === null ? (
                  <>
                    <OfficeForm
                      action={assignRequest}
                      submit="Взять себе"
                      inline
                    >
                      <Hidden
                        fields={{
                          ...snapshot,
                          operation: 'assign',
                          assigneeId: actorId,
                          takeNew: 'true',
                        }}
                      />
                    </OfficeForm>
                    <OfficeActionTrigger
                      id="request-assignment"
                      label="Назначить другого"
                      secondary
                    />
                  </>
                ) : overdue ? (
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
                ) : visit && visit.startsAt <= now ? (
                  <Link
                    className="action-button"
                    href={
                      officeHref('/admin/requests/' + id, {
                        back: backValue,
                        focus: 'outcome',
                      }) + '#request-outcome'
                    }
                  >
                    Записать итог выезда
                  </Link>
                ) : visit?.status === 'scheduled' ? (
                  <a className="action-button" href="#visit-actions">
                    {visit.endsAt && visit.address && visit.contact
                      ? 'Подтвердить выезд'
                      : 'Уточнить выезд'}
                  </a>
                ) : works && !visit ? (
                  <OfficeActionTrigger
                    id="request-schedule"
                    label="Назначить выезд"
                  />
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
      <nav
        className="action-row office-request-sections"
        aria-label="Разделы заявки"
      >
        <a className="office-text-link" href="#request-contact">
          Связь с клиентом
        </a>
        <a className="office-text-link" href="#request-visits">
          Выезды
        </a>
        <a className="office-text-link" href="#request-outcome">
          Результат
        </a>
        <a className="office-text-link" href="#request-history">
          История
        </a>
      </nav>
      <div className="office-grid office-detail-grid">
        <div className="office-stack">
          <RequestContactPanelFrame>
            <AsyncRegion value={view} fallback={<OfficeRegionLoading />}>
              {({ request, snapshot, active }) => (
                <RequestContactPanelBody
                  request={request}
                  requestId={id}
                  snapshot={snapshot}
                  active={active}
                  actorId={actorId}
                  staff={staff}
                  recordOpen={search.focus === 'contact' || undefined}
                  back={back}
                  contactDetails={
                    <AsyncRegion value={events} fallback={null} label={null}>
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
              fallback={<OfficeListSkeleton />}
            >
              {([{ request, snapshot, active }, visits, activeVisit]) => (
                <RequestVisitsPanelBody
                  request={request}
                  snapshot={snapshot}
                  active={active}
                  data={{ visits }}
                  visit={activeVisit}
                  now={now}
                  scheduleOpen={search.focus === 'schedule' || undefined}
                  visitDay={search.visitDay}
                />
              )}
            </AsyncRegion>
          </RequestVisitsPanelFrame>
          <RequestOutcomePanelFrame>
            <AsyncRegion value={view} fallback={<OfficeRegionLoading />}>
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
                  fallback={<OfficeRegionLoading />}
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
                      finishOpen={search.focus === 'outcome' || undefined}
                      installation={search.installation}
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
          <AsyncRegion value={view} fallback={null} label={null}>
            {({ request, snapshot }) => (
              <RequestEstimatePanel request={request} snapshot={snapshot} />
            )}
          </AsyncRegion>
          <RequestNotificationsPanelFrame>
            <AsyncRegion
              value={view.then(async ({ snapshot, active, request }) => {
                const data = await requestNotifications(id);
                const hasPending = data.manual.some(
                  (task) => task.visitId !== null && !task.resolvedAt
                );
                return {
                  snapshot,
                  active,
                  nextContactAt: request.nextContactAt,
                  staff: hasPending
                    ? await (active || request.assigneeId !== null
                        ? staff
                        : staffDirectory())
                    : [],
                  data,
                };
              })}
              resetKey={resetKey}
              fallback={<OfficeRegionLoading />}
            >
              {(data) => (
                <RequestNotificationsPanelBody
                  task={search.task}
                  back={back}
                  {...data}
                />
              )}
            </AsyncRegion>
          </RequestNotificationsPanelFrame>
          <AsyncRegion value={view} fallback={null} label={null}>
            {({ request }) =>
              request.status === 'completed' && (
                <AsyncRegion
                  value={requestReviewInvitation(id)}
                  fallback={null}
                  label={null}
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
          <AsyncRegion
            value={view}
            fallback={
              <Panel title="Доступ клиента к заявке">
                <OfficeRegionLoading />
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
              value={view.then(async ({ request, snapshot, topic }) => ({
                request,
                topic,
                snapshot,
                ...(await requestRelations(request)),
              }))}
              fallback={<OfficeListSkeleton />}
            >
              {({ request, topic, snapshot, links, candidates }) => {
                const linkedIds = links.map((link) =>
                  link.requestId === id ? link.relatedId : link.requestId
                );
                return (
                  <RelatedRequestsPanelBody
                    linkedIds={linkedIds}
                    admin={admin}
                    snapshot={snapshot}
                    request={request}
                    topic={topic}
                    duplicates={candidates.filter(
                      ({ id }) => !linkedIds.includes(id)
                    )}
                  />
                );
              }}
            </AsyncRegion>
          </RelatedRequestsPanelFrame>
        </div>
      </div>
      <Panel
        id="request-history"
        title="История"
        action={
          admin && (
            <Link
              className="office-text-link"
              href={officeHref('/admin/audit', {
                auditEntity: 'request',
                objectId: String(id),
                back:
                  officeHref('/admin/requests/' + id, {
                    back: backSection === 'audit' ? undefined : backValue,
                  }) + '#request-history',
              })}
            >
              Изменения заявки в журнале
            </Link>
          )
        }
      >
        <Disclosure title="Добавить внутреннюю заметку">
          <AsyncRegion value={view} fallback={null} label={null}>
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
          fallback={<OfficeListSkeleton rows={3} />}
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
