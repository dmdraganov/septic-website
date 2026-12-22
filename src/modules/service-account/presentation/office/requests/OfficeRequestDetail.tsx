import { isClosedRequest } from '@/modules/requests/domain/request-status';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { OfficeListSkeleton, OfficeRegionLoading } from '../OfficeSkeletons';
import { Skeleton } from '@/shared/presentation/components/Skeleton';
import { randomUUID } from 'node:crypto';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { CalendarClock, Phone, PhoneCall, UserRound } from 'lucide-react';
import { HistoryFeed } from './HistoryFeed';
import { REQUEST_TOPICS } from '@/modules/requests/domain/request-topic';
import { moscowDate } from '../../../domain/service-account';
import { clientAccountsByPhone } from '../../../infra/office/clients.queries';
import {
  productOptions,
  staffDirectory,
} from '../../../infra/office/lookups.queries';
import {
  requestEvents,
  requestOverview,
  requestReviewInvitation,
  requestStatusHistory,
} from '../../../infra/office/requests.queries';
import { startResource } from '@/shared/infra/start-resource';
import { officeReturnHref, type Search } from '@/shared/domain/office-search';
import { officeClientPath } from '../../../domain/office-request';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import { OfficeForm } from '../OfficeForm';
import { addRequestNote, assignRequest } from './request-actions';
import {
  Disclosure,
  Heading,
  OfficeDate,
  officeHref,
  Panel,
  when,
} from '../office-ui';
import {
  sourceLabel,
  ContactDeadline,
  RequestBadge,
} from './office-request-ui';
import {
  RequestContactPanelBody,
  RequestContactPanelFrame,
  RequestAssignment,
  RequestContactAction,
} from './OfficeRequestContact';
import {
  RequestOutcomePanelBody,
  RequestOutcomePanelFrame,
  ReopenRequestPanel,
  RecordedOutcome,
} from './OfficeRequestOutcome';
import { RequestEstimatePanel } from './RequestEstimate';
import styles from './request-detail.module.css';
import {
  RequestAccountPanel,
  ReviewInvitationPanel,
} from './OfficeRequestRelations';

const eventNames: Record<string, string> = {
  contact: 'Результат попытки связи',
  note: 'Внутренняя заметка',
  finished: 'Итог для клиента',
  closed: 'Внутренний итог',
  correction: 'Причина исправления',
  consent: 'Согласие при ручном приёме',
  assign: 'Ответственный',
};

const staffOnlyEventKinds = new Set([
  'contact',
  'note',
  'closed',
  'correction',
]);

function eventTime(value: unknown) {
  if (typeof value !== 'string') return null;
  const time = new Date(value);
  return Number.isFinite(time.getTime()) ? time : null;
}

function formatRequestEvent(
  text: string,
  details?: Record<string, unknown> | null
) {
  const reason = typeof details?.reason === 'string' ? details.reason : '';
  return [
    text,
    reason &&
      (details?.previousOutcome !== undefined
        ? 'Причина исправления (только для сотрудников): '
        : 'Причина: ') + reason,
  ].filter(Boolean);
}

const backLabels: Record<string, string> = {
  reviews: 'К отзывам',
  audit: 'К журналу',
  clients: 'К клиенту',
  access: 'К аккаунту',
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
    '/admin/reviews',
    /^\/admin\/reviews\/[0-9a-f-]{36}$/iu,
    '/admin/audit',
    officeClientPath,
  ]);
  const back = backValue ?? '/admin/requests';
  const backPath = back.split(/[?#]/u, 1)[0];
  const backSection = backPath.split('/')[2];
  const returnHref = officeHref('/admin/requests/' + id, { back: backValue });
  const clientHref = (accountId: number) =>
    officeHref('/admin/clients/' + accountId, {
      back: officeClientPath.test(backPath)
        ? '/admin/requests/' + id
        : returnHref,
    });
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
        unassigned: request.status === 'new' && request.assigneeId === null,
        overdue:
          active &&
          request.nextContactAt !== null &&
          request.nextContactAt < now,
        purchase: topicCode === REQUEST_TOPICS.purchase,
      };
    })
  );
  const accountMatches = startResource(
    view.then(({ request }) =>
      request.userId === null ? clientAccountsByPhone(request.phone) : []
    )
  );
  const events = startResource(view.then(() => requestEvents(id)));
  const review = startResource(
    view.then(({ request }) =>
      request.status === 'completed' ? requestReviewInvitation(id) : null
    )
  );
  const staff = startResource(
    view.then(({ active, request }) =>
      active || request.assigneeId !== null ? staffDirectory() : []
    )
  );

  const heading = (
    <Heading
      title={
        <AsyncRegion
          value={view}
          fallback={'Заявка №' + id}
          label={null}
          errorFallback={'Заявка №' + id}
        >
          {({ topic, request }) => (
            <span className={`office-record-title ${styles.title}`}>
              <span>
                {topic} <span className="office-muted">№{id}</span>
              </span>
              <RequestBadge status={request.status} />
            </span>
          )}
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
      action={
        <AsyncRegion value={view} fallback={null} label={null}>
          {({ request, active, snapshot, overdue, unassigned }) =>
            active ? (
              <div className={styles.actions}>
                <a
                  className={`action-button ${overdue && !unassigned ? '' : 'action-secondary'}`}
                  href={'tel:' + request.phone}
                  aria-label={`Позвонить: ${request.phone}`}
                >
                  <Phone size={18} aria-hidden />
                  <span>Позвонить</span>
                </a>
                {unassigned ? (
                  <OfficeForm action={assignRequest} submit="Взять себе" inline>
                    <Hidden
                      fields={{
                        ...snapshot,
                        operation: 'assign',
                        assigneeId: actorId,
                        takeNew: 'true',
                      }}
                    />
                  </OfficeForm>
                ) : (
                  <RequestContactAction
                    request={request}
                    snapshot={snapshot}
                    active
                    overdue={overdue}
                    initiallyOpen={search.focus === 'contact'}
                    primary={request.assigneeId !== null && !overdue}
                    back={back}
                  />
                )}
              </div>
            ) : request.status === 'completed' ? (
              <AsyncRegion value={review} fallback={null} label={null}>
                {(data) =>
                  data && (
                    <a className="action-button" href="#review-invitation">
                      {data.review
                        ? 'Отзыв клиента'
                        : 'Приглашение оставить отзыв'}
                    </a>
                  )
                }
              </AsyncRegion>
            ) : admin ? (
              <a
                className="action-button action-secondary"
                href="#request-outcome"
              >
                Исправить записанный итог
              </a>
            ) : null
          }
        </AsyncRegion>
      }
      back={{
        href: back,
        label:
          backPath === '/admin/requests/new'
            ? 'К новой заявке'
            : backSection
              ? backLabels[backSection]
              : 'К сводке за сегодня',
      }}
    />
  );
  const work = (
    <Panel title="Работа с заявкой" className={styles.work}>
      <div className={styles.item}>
        <UserRound size={20} aria-hidden />
        <small>Ответственный</small>
        <AsyncRegion
          value={Promise.all([view, staff])}
          fallback={<Skeleton className="h-4 w-28" />}
          label={null}
          errorFallback="Недоступно"
        >
          {([{ request, snapshot, active }, staff]) => {
            const assignee = staff.find(({ id }) => id === request.assigneeId);
            return (
              <>
                <strong>
                  {assignee?.name ?? assignee?.email ?? 'Не назначен'}
                </strong>
                {active && (
                  <RequestAssignment
                    request={request}
                    snapshot={snapshot}
                    staff={staff}
                    actorId={actorId}
                    initiallyOpen={search.focus === 'assignment'}
                  />
                )}
              </>
            );
          }}
        </AsyncRegion>
      </div>
      <div className={styles.item}>
        <CalendarClock size={20} aria-hidden />
        <AsyncRegion
          value={view}
          fallback={
            <>
              <small>Следующий контакт, МСК</small>
              <Skeleton className="h-4 w-28" />
            </>
          }
        >
          {({ request, active }) =>
            active ? (
              <>
                <small>Следующий контакт, МСК</small>
                <ContactDeadline
                  date={request.nextContactAt}
                  now={now}
                  active={active}
                />
              </>
            ) : request.status === 'completed' && request.performedOn ? (
              <>
                <small>Выполнено</small>
                <OfficeDate day={request.performedOn} />
              </>
            ) : (
              <>
                <small>Закрыто, МСК</small>
                {request.closedAt
                  ? when.format(request.closedAt)
                  : 'Дата не указана'}
              </>
            )
          }
        </AsyncRegion>
      </div>
      <div className={styles.item}>
        <PhoneCall size={20} aria-hidden />
        <AsyncRegion value={events} fallback={<OfficeRegionLoading />}>
          {(events) => <LastContact events={events} />}
        </AsyncRegion>
      </div>
      <AsyncRegion value={view} fallback={null} label={null}>
        {({ request, snapshot, active, overdue, unassigned }) =>
          unassigned && (
            <RequestContactAction
              request={request}
              snapshot={snapshot}
              active={active}
              overdue={overdue}
              initiallyOpen={search.focus === 'contact'}
              primary={false}
              back={back}
            />
          )
        }
      </AsyncRegion>
    </Panel>
  );
  const message = (
    <RequestContactPanelFrame>
      <AsyncRegion value={view} fallback={<OfficeRegionLoading />}>
        {({ request, snapshot }) => (
          <RequestContactPanelBody
            request={request}
            clientHref={request.userId ? clientHref(request.userId) : undefined}
            requestId={id}
            snapshot={snapshot}
            back={back}
            contactDetails={
              <AsyncRegion value={events} fallback={null} label={null}>
                {(events) => <MessengerContact events={events} />}
              </AsyncRegion>
            }
          />
        )}
      </AsyncRegion>
    </RequestContactPanelFrame>
  );
  const outcome = (
    <div className={`office-stack ${styles.outcome}`}>
      <RequestOutcomePanelFrame>
        <AsyncRegion value={view} fallback={<OfficeRegionLoading />}>
          {({ request, snapshot, active, purchase, productName }) => (
            <>
              {!active && (
                <div className={styles.recorded}>
                  <RecordedOutcome
                    request={request}
                    productName={productName}
                  />
                </div>
              )}
              <AsyncRegion
                value={Promise.resolve(
                  (active && purchase) ||
                    (admin && request.status === 'completed')
                    ? productOptions()
                    : []
                )}
                fallback={<OfficeRegionLoading />}
              >
                {(products) => (
                  <RequestOutcomePanelBody
                    request={request}
                    snapshot={snapshot}
                    active={active}
                    purchase={purchase}
                    productName={productName}
                    today={moscowDate(now)}
                    products={products}
                    admin={admin}
                    finishOpen={search.focus === 'outcome' || undefined}
                  />
                )}
              </AsyncRegion>
            </>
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
  );
  return (
    <>
      {heading}
      <div
        className={`office-grid office-detail-grid office-request-detail ${styles.detail}`}
      >
        <nav className={styles.sections} aria-label="Разделы заявки">
          <a href="#request-message">Обзор</a>
          <a href="#request-history">История</a>
          <a href="#request-estimate">Смета</a>
          <a href="#request-more">Ещё</a>
        </nav>
        <div className={`office-stack ${styles.main}`}>
          {message}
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
                  Журнал изменений
                </Link>
              )
            }
          >
            <AsyncRegion value={view} fallback={null} label={null}>
              {({ request, snapshot, active }) =>
                !active && (
                  <RequestContactAction
                    request={request}
                    snapshot={snapshot}
                    active={false}
                    overdue={false}
                    primary={false}
                    initiallyOpen={search.focus === 'contact'}
                    back={back}
                  />
                )
              }
            </AsyncRegion>
            <Disclosure title="Добавить внутреннюю заметку">
              <div className="office-note">
                <AsyncRegion value={view} fallback={null} label={null}>
                  {({ snapshot }) => (
                    <OfficeForm
                      action={addRequestNote}
                      submit="Добавить заметку"
                      pendingLabel="Добавляем заметку…"
                      successLabel="Заметка добавлена."
                      secondary
                      resetOnSuccess
                    >
                      <Hidden
                        fields={{
                          ...snapshot,
                          operation: 'note',
                          key: randomUUID(),
                        }}
                      />
                      <Field
                        name="summary"
                        label="Внутренняя заметка"
                        hint="Только для сотрудников"
                        type="textarea"
                        required
                        maxLength={2000}
                      />
                    </OfficeForm>
                  )}
                </AsyncRegion>
              </div>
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
        </div>
        <div className={`office-stack ${styles.side}`}>
          {work}
          <div id="request-estimate">
            <AsyncRegion value={view} fallback={<OfficeRegionLoading />}>
              {({ request, snapshot }) => (
                <RequestEstimatePanel
                  values={{
                    equipment: request.estimateEquipment,
                    installation: request.estimateInstallation,
                    extras: request.estimateExtras,
                  }}
                  snapshot={snapshot}
                />
              )}
            </AsyncRegion>
          </div>
          <div id="request-more" className={`office-stack ${styles.more}`}>
            {outcome}
            <div id="request-account">
              <AsyncRegion
                value={Promise.all([view, accountMatches])}
                fallback={
                  <Panel title="Доступ клиента к заявке">
                    <OfficeRegionLoading />
                  </Panel>
                }
              >
                {([{ request, account, snapshot }, matches]) => (
                  <RequestAccountPanel
                    key={request.id}
                    request={request}
                    account={account}
                    clientHref={clientHref}
                    admin={admin}
                    snapshot={snapshot}
                    accountQuery={(search.account ?? request.phone).trim()}
                    matches={matches}
                  />
                )}
              </AsyncRegion>
            </div>
            <AsyncRegion
              value={Promise.all([view, review])}
              fallback={null}
              label={null}
            >
              {([{ request }, data]) =>
                data && (
                  <ReviewInvitationPanel
                    request={request}
                    data={data}
                    back={
                      (backSection === 'reviews'
                        ? '/admin/requests/' + id
                        : returnHref) + '#review-invitation'
                    }
                  />
                )
              }
            </AsyncRegion>
          </div>
        </div>
      </div>
    </>
  );
}

type Events = Awaited<ReturnType<typeof requestEvents>>;

function MessengerContact({ events }: { events: Events }) {
  const sourceContact = events.find(
    ({ entry }) =>
      entry.kind === 'consent' &&
      entry.details?.channel === 'messenger' &&
      typeof entry.details?.sourceContact === 'string'
  )?.entry.details?.sourceContact;
  return typeof sourceContact === 'string' ? (
    <div>
      <dt>Контакт в мессенджере</dt>
      <dd>{sourceContact}</dd>
    </div>
  ) : null;
}

function LastContact({ events }: { events: Events }) {
  const lastContact = events
    .filter(({ entry }) => entry.kind === 'contact')
    .map(({ entry }) => ({
      entry,
      at: eventTime(entry.details?.contactAt) ?? entry.createdAt,
    }))
    .sort((a, b) => b.at.getTime() - a.at.getTime())[0];
  return (
    <>
      <small>Последний контакт</small>
      {lastContact ? (
        <>
          <small>
            <span className="inline-meta">
              <time dateTime={lastContact.at.toISOString()}>
                {when.format(lastContact.at)} МСК
              </time>
              <span>Только для сотрудников</span>
            </span>
          </small>
          <p className="office-pre-wrap">{lastContact.entry.text}</p>
        </>
      ) : (
        <p>Попыток контакта пока нет.</p>
      )}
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
  function eventTitle(entry: Events[number]['entry']) {
    if (
      entry.kind !== 'correction' ||
      entry.details?.previousOutcome === undefined
    )
      return eventNames[entry.kind] ?? 'Действие';
    const status = history.find(
      ({ entry: change }) => change.changedAt <= entry.createdAt
    )?.entry.status;
    if (status === 'completed') return 'Исправление итога для клиента';
    if (status === 'cancelled') return 'Исправление внутреннего итога';
    return 'Исправление результата';
  }
  const entries = [
    ...history.map(({ entry, actor }) => ({
      id: 'status-' + entry.id,
      kind: 'status',
      at: entry.changedAt,
      actor,
      title: 'Статус заявки',
      staffOnly: false,
      text: [<RequestBadge key={entry.id} status={entry.status} />],
    })),
    ...events.map(({ entry, actor }) => ({
      id: 'event-' + entry.id,
      kind: entry.kind,
      at: entry.createdAt,
      actor,
      title: eventTitle(entry),
      staffOnly:
        staffOnlyEventKinds.has(entry.kind) &&
        (entry.kind !== 'correction' ||
          entry.details?.previousOutcome === undefined),
      text: formatRequestEvent(entry.text, entry.details),
    })),
  ].sort((left, right) => right.at.getTime() - left.at.getTime());
  return (
    <HistoryFeed
      entries={entries.map(
        ({ id, kind, at, actor, title, staffOnly, text }) => ({
          id,
          kind,
          content: (
            <>
              <span className="inline-meta">
                <strong>{title}</strong>
                {staffOnly && <small>Только для сотрудников</small>}
              </span>
              <small className="office-meta">
                <time dateTime={at.toISOString()}>{when.format(at)}</time>
                {actor && <span>{actor}</span>}
              </small>
              {text.map((line, index) => (
                <p key={index}>{line}</p>
              ))}
            </>
          ),
        })
      )}
    />
  );
}
