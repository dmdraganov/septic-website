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
import { Disclosure, Heading, officeHref, Panel, when } from '../office-ui';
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
  RequestEstimatePanel,
} from './OfficeRequestOutcome';
import {
  RequestAccountPanel,
  ReviewInvitationPanel,
} from './OfficeRequestRelations';

const eventNames: Record<string, string> = {
  contact: 'Попытка контакта',
  note: 'Внутренняя заметка',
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
  const reason = typeof details?.reason === 'string' ? details.reason : '';
  return [text, reason && 'Причина: ' + reason].filter(Boolean);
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
            {({ topic, request }) => (
              <span className="office-record-title">
                {topic} №{id} <RequestBadge status={request.status} />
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
                <strong>
                  {request.userId ? (
                    <Link href={clientHref(request.userId)}>
                      {request.name}
                    </Link>
                  ) : (
                    request.name
                  )}
                </strong>
                <a className="office-text-link" href={'tel:' + request.phone}>
                  <Phone size={16} aria-hidden />
                  {request.phone}
                </a>
              </>
            )}
          </AsyncRegion>
        </div>
        <div className="office-request-overview-item">
          <small>Ответственный</small>
          <AsyncRegion
            value={Promise.all([view, staff])}
            fallback={<Skeleton className="h-4 w-28" />}
            label={null}
            errorFallback="Недоступно"
          >
            {([{ request, snapshot, active }, staff]) => {
              const assignee = staff.find(
                ({ id }) => id === request.assigneeId
              );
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
        <AsyncRegion value={view} fallback={null} label={null}>
          {({ request, snapshot, active, overdue, unassigned }) => (
            <div className="action-row">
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
              ) : overdue ? (
                <a className="action-button" href={'tel:' + request.phone}>
                  <Phone size={16} aria-hidden /> Позвонить
                </a>
              ) : null}
              <RequestContactAction
                request={request}
                snapshot={snapshot}
                active={active}
                overdue={overdue}
                initiallyOpen={search.focus === 'contact'}
                primary={active && !unassigned && !overdue}
                back={back}
              />
            </div>
          )}
        </AsyncRegion>
      </section>
      <nav className="office-request-sections" aria-label="Разделы заявки">
        <small>Перейти к разделу:</small>
        <a href="#request-message">Обращение</a>
        <a href="#request-outcome">Результат</a>
        <a href="#request-history">История</a>
      </nav>
      <div className="office-grid office-detail-grid">
        <div className="office-stack">
          <RequestContactPanelFrame>
            <AsyncRegion value={view} fallback={<OfficeRegionLoading />}>
              {({ request, snapshot }) => (
                <RequestContactPanelBody
                  request={request}
                  requestId={id}
                  snapshot={snapshot}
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
          <RequestOutcomePanelFrame>
            <AsyncRegion value={view} fallback={<OfficeRegionLoading />}>
              {({ request, snapshot, active, purchase, productName }) => (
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
        </div>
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

const historyPreviewSize = 5;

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
      text: [<RequestBadge key={entry.id} status={entry.status} />],
    })),
    ...events.map(({ entry, actor }) => ({
      id: 'event-' + entry.id,
      at: entry.createdAt,
      actor,
      title: eventNames[entry.kind] ?? 'Действие',
      text: formatRequestEvent(entry.text, entry.details),
    })),
  ].sort((left, right) => right.at.getTime() - left.at.getTime());
  const renderEntries = (items: typeof entries, start = 1) => (
    <ol className="office-history" start={start}>
      {items.map(({ id, at, actor, title, text }) => (
        <li key={id}>
          <strong>{title}</strong>
          <small className="office-meta">
            <time dateTime={at.toISOString()}>{when.format(at)}</time>
            {actor && <span>{actor}</span>}
          </small>
          {text.map((line, index) => (
            <p key={index}>{line}</p>
          ))}
        </li>
      ))}
    </ol>
  );
  const earlier = entries.slice(historyPreviewSize);
  return (
    <>
      {renderEntries(entries.slice(0, historyPreviewSize))}
      {earlier.length > 0 && (
        <Disclosure title={`Предыдущие события (${earlier.length})`}>
          {renderEntries(earlier, historyPreviewSize + 1)}
        </Disclosure>
      )}
    </>
  );
}
