import type { ReactNode } from 'react';
import type {
  RequestDetailData,
  Staff,
  Crews,
  Products,
} from './office-request-detail-types';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { LinesSkeleton } from '@/shared/presentation/components/DataSkeleton';
import { Skeleton } from '@/shared/presentation/components/Skeleton';
import { randomUUID } from 'node:crypto';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Phone } from 'lucide-react';
import { REQUEST_TOPICS } from '@/modules/requests/domain/request-topic';
import { moscowDate } from '../../../domain/service-account';
import { crewRows } from '../../../infra/office/visits.queries';
import {
  productOptions,
  staffDirectory,
} from '../../../infra/office/lookups.queries';
import { requestDetailResources } from '../../../infra/office/requests.queries';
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
import { officeAction } from '../office-actions';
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

export async function OfficeRequestDetail({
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
  const r = await requestDetailResources(id);
  if (!r) notFound();
  const { request, topic, topicCode } = r;
  const data: RequestDetailData = {
    request,
    topic,
    topicCode,
    account: r.account,
    visits: [],
    events: [],
    history: [],
    links: [],
    candidates: [],
    equipment: [],
    notices: [],
    manual: [],
    invites: [],
    review: undefined,
  };

  const resources = {
    visits: r.visits,
    events: r.events,
    history: r.history,
    links: r.links,
    duplicates: r.candidates,
    equipment: r.equipment,
    notices: r.notices,
    manual: r.manual,
    invites: r.invites,
    review: r.review,
    staff: staffDirectory(),
    crews: crewRows(),
    products: productOptions(),
  };
  const dependencies = {
    contact: ['events'],
    notifications: ['notices', 'manual'],
    relations: ['links', 'duplicates'],
    outcome: ['visits', 'equipment', 'products'],
    visits: ['visits', 'crews'],
    history: ['history', 'events'],
    assignee: ['staff'],
    visitLink: ['visits'],
    workflow: ['crews', 'visits'],
    invitation: ['invites', 'review'],
  } as const;
  type Loaded = {
    [K in keyof typeof resources]?: Awaited<(typeof resources)[K]>;
  };
  function slot(
    name: keyof ReturnType<typeof requestSlots>,
    fallback: ReactNode
  ) {
    const promise = Promise.all(
      dependencies[name].map(
        async (key) => [key, await resources[key]] as const
      )
    ).then((entries) => Object.fromEntries(entries) as Loaded);
    return (
      <AsyncRegion
        value={promise}
        resetKey={JSON.stringify([id, search])}
        fallback={fallback}
        errorFallback={
          name === 'assignee' ? <span>Недоступно</span> : undefined
        }
      >
        {(value) =>
          requestSlots({
            id,
            search,
            admin,
            actorId,
            data: { ...data, ...value, candidates: value.duplicates ?? [] },
            staff: value.staff ?? [],
            crews: value.crews ?? [],
            products: value.products ?? [],
          })[name]
        }
      </AsyncRegion>
    );
  }

  const backValue = officeReturnHref(search.back, [
    '/admin',
    '/admin/requests',
    '/admin/visits',
    '/admin/notifications',
    '/admin/reviews',
    '/admin/audit',
    officeClientPath,
    /^\/admin\/equipment\/[1-9]\d*$/u,
  ]);
  const back = backValue ?? '/admin/requests';
  const backSection = back.split(/[?#]/u, 1)[0].split('/')[2];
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
  const active =
    request.status !== 'completed' && request.status !== 'cancelled';
  const now = new Date();

  const requestId = request.id;
  const snapshot = { requestId, revision: request.revision };

  return (
    <>
      <Heading
        title={topic + ' №' + requestId}
        description={
          <span className="office-meta">
            <span>{sourceLabel(request.source)}</span>
            <time dateTime={request.createdAt.toISOString()}>
              {when.format(request.createdAt)}
            </time>
          </span>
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
        </div>
        <div className="office-request-overview-item">
          <small>Ответственный</small>
          <strong>{slot('assignee', <Skeleton className="h-4 w-28" />)}</strong>
        </div>
        <div className="office-request-overview-item">
          <small>Следующий контакт, МСК</small>
          <ContactDeadline
            date={request.nextContactAt}
            now={now}
            active={active}
          />
          {slot('visitLink', null)}
        </div>
        {slot('workflow', <Skeleton className="h-12 w-40" />)}
      </section>
      <div className="office-grid office-detail-grid">
        <div className="office-stack">
          <RequestContactPanelFrame>
            <RequestContactPanelBody
              request={request}
              requestId={requestId}
              snapshot={snapshot}
              active={active}
              actorId={actorId}
              staff={resources.staff}
              overdue={
                active &&
                request.nextContactAt !== null &&
                request.nextContactAt < now
              }
              back={back}
              lastContact={undefined}
              contactDetails={slot(
                'contact',
                <div>
                  <dt>Последний контакт</dt>
                  <dd>
                    <Skeleton className="h-4 w-40" />
                  </dd>
                </div>
              )}
            />
          </RequestContactPanelFrame>
          <RequestVisitsPanelFrame>
            {slot('visits', <LinesSkeleton lines={4} />)}
          </RequestVisitsPanelFrame>
          <RequestOutcomePanelFrame>
            {slot('outcome', <LinesSkeleton lines={4} />)}
          </RequestOutcomePanelFrame>
          <ReopenRequestPanel
            admin={admin}
            request={request}
            snapshot={snapshot}
          />
        </div>
        <div className="office-stack">
          <RequestAccountPanel
            key={request.id}
            request={request}
            account={data.account}
            admin={admin}
            snapshot={snapshot}
            accountQuery={(search.account ?? request.phone).trim()}
          />
          <RelatedRequestsPanelFrame>
            {slot('relations', <LinesSkeleton lines={4} />)}
          </RelatedRequestsPanelFrame>
          <RequestEstimatePanel request={request} snapshot={snapshot} />
          <RequestNotificationsPanelFrame>
            {slot('notifications', <LinesSkeleton lines={4} />)}
          </RequestNotificationsPanelFrame>
          {request.status === 'completed' &&
            slot(
              'invitation',
              <Panel title="Приглашение оставить отзыв">
                <LinesSkeleton />
              </Panel>
            )}
        </div>
      </div>
      <Panel title="История">
        <Disclosure title="Добавить внутреннюю заметку">
          <OfficeForm
            action={officeAction}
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
        </Disclosure>
        {slot('history', <LinesSkeleton lines={5} />)}
      </Panel>
    </>
  );
}
function requestSlots({
  search,
  admin,
  data,
  staff,
  crews,
  products,
}: {
  id: number;
  search: Search;
  actorId: number;
  admin: boolean;
  data: RequestDetailData;
  staff: Staff;
  crews: Crews;
  products: Products;
}) {
  const { request, topicCode } = data;
  const backValue = officeReturnHref(search.back, [
    '/admin',
    '/admin/requests',
    '/admin/visits',
    '/admin/notifications',
    '/admin/reviews',
    '/admin/audit',
    officeClientPath,
    /^\/admin\/equipment\/[1-9]\d*$/u,
  ]);
  const back = backValue ?? '/admin/requests';
  const backSection = back.split(/[?#]/u, 1)[0].split('/')[2];

  const active =
    request.status !== 'completed' && request.status !== 'cancelled';
  const now = new Date();
  const overdue =
    active && request.nextContactAt !== null && request.nextContactAt < now;
  const assignee = staff.find(({ id }) => id === request.assigneeId);
  const assigneeLabel = assignee?.name ?? assignee?.email ?? 'Не назначен';
  const activeVisit = data.visits.find(
    ({ visit }) => visit.status === 'scheduled' || visit.status === 'confirmed'
  );
  const visit = activeVisit?.visit;
  const sourceContact = data.events.find(
    ({ entry }) =>
      entry.kind === 'consent' &&
      entry.details?.channel === 'messenger' &&
      typeof entry.details?.sourceContact === 'string'
  )?.entry.details?.sourceContact;
  const purchase = topicCode === REQUEST_TOPICS.purchase;
  const works =
    topicCode === REQUEST_TOPICS.installation ||
    topicCode === REQUEST_TOPICS.maintenance;
  const activeCrews = crews.filter(({ active }) => active);
  const requestId = request.id;
  const snapshot = { requestId, revision: request.revision };
  const today = moscowDate(now);
  const lastContact = data.events
    .filter(({ entry }) => entry.kind === 'contact')
    .map(({ entry }) => ({
      entry,
      at: eventTime(entry.details?.contactAt) ?? entry.createdAt,
    }))
    .sort((a, b) => b.at.getTime() - a.at.getTime())[0];
  const linkedIds = data.links.map((link) =>
    link.requestId === requestId ? link.relatedId : link.requestId
  );
  const duplicates = data.candidates.filter(
    ({ id }) => !linkedIds.includes(id)
  );
  const history = [
    ...data.history.map(({ entry, actor }) => ({
      id: 'status-' + entry.id,
      at: entry.changedAt,
      actor,
      title: 'Статус заявки',
      text: [requestLabels[entry.status]],
    })),
    ...data.events.map(({ entry, actor }) => ({
      id: 'event-' + entry.id,
      at: entry.createdAt,
      actor,
      title: eventNames[entry.kind] ?? 'Действие',
      text: formatRequestEvent(entry.text, entry.details),
    })),
  ].sort((left, right) => right.at.getTime() - left.at.getTime());
  return {
    contact: (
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
    ),
    notifications: (
      <RequestNotificationsPanelBody
        task={search.task}
        data={data}
        snapshot={snapshot}
        active={active}
        overdue={overdue}
        request={request}
      />
    ),
    relations: (
      <RelatedRequestsPanelBody
        linkedIds={linkedIds}
        admin={admin}
        snapshot={snapshot}
        duplicates={duplicates}
      />
    ),
    outcome: (
      <RequestOutcomePanelBody
        request={request}
        active={active}
        works={works}
        data={data}
        snapshot={snapshot}
        purchase={purchase}
        visit={visit}
        visitCrew={activeVisit?.crew}
        now={now}
        today={today}
        products={products}
        admin={admin}
        returnHref={officeHref('/admin/requests/' + requestId, {
          back: backValue,
        })}
      />
    ),
    visits: (
      <RequestVisitsPanelBody
        data={data}
        active={active}
        activeCrews={activeCrews}
        visit={visit}
        snapshot={snapshot}
        request={request}
        admin={admin}
        now={now}
      />
    ),
    invitation: (
      <ReviewInvitationPanel
        request={request}
        data={data}
        back={
          officeHref('/admin/requests/' + requestId, {
            back: backSection === 'reviews' ? undefined : backValue,
          }) + '#review-invitation'
        }
      />
    ),
    history: (
      <ol className="office-history">
        {history.map(({ id, at, actor, title, text }) => (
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
    ),
    assignee: assigneeLabel,
    visitLink: (
      <>
        {visit && (
          <Link className="office-text-link" href={'#visit-' + visit.id}>
            Выезд: {when.format(visit.startsAt)}
          </Link>
        )}
      </>
    ),
    workflow: (
      <>
        {active && (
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
            ) : works && !visit && activeCrews.length ? (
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
        )}
      </>
    ),
  };
}
