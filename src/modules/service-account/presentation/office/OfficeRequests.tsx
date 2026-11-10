import { getCurrentConsentDocument } from '@/modules/legal-documents/application/consent/get-current';
import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ClipboardPlus, Phone } from 'lucide-react';
import { REQUEST_TOPICS } from '@/modules/requests/domain/request-topic';
import { moscowDate } from '../../domain/service-account';
import { closeReasons } from '../../application/office-commands';
import {
  clientList,
  crewRows,
  productOptions,
  requestDetail,
  requestLabels,
  requestList,
  requestTopics,
  sources,
  staffDirectory,
  value,
  visitLabels,
  type Search,
} from '../../infra/office-queries';
import { Field, Hidden, OfficeForm, OfficeFormGroup } from './OfficeForm';
import { OfficeActionTrigger } from './OfficeActionTrigger';
import { OfficeVisitTiming } from './OfficeVisitTiming';
import { officeAction } from './office-actions';
import {
  DataTable,
  datetimeField,
  Disclosure,
  Empty,
  Heading,
  money,
  notificationState,
  notificationTime,
  notificationKind,
  officeHref,
  Panel,
  Status,
  when,
} from './office-ui';

const allSources = Object.entries(sources).map(([value, label]) => ({
  value,
  label,
}));
const reasonOptions = Object.entries(closeReasons).map(([value, label]) => ({
  value,
  label,
}));
const blank = { value: '', label: 'Выберите' };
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
const sourceLabel = (source: string) =>
  Object.hasOwn(sources, source)
    ? sources[source as keyof typeof sources]
    : source;

const overdueUnits = [
  {
    minutes: 1440,
    format: new Intl.NumberFormat('ru-RU', {
      style: 'unit',
      unit: 'day',
      unitDisplay: 'long',
    }),
  },
  {
    minutes: 60,
    format: new Intl.NumberFormat('ru-RU', {
      style: 'unit',
      unit: 'hour',
      unitDisplay: 'long',
    }),
  },
  {
    minutes: 1,
    format: new Intl.NumberFormat('ru-RU', {
      style: 'unit',
      unit: 'minute',
      unitDisplay: 'long',
    }),
  },
];

function ContactDeadline({
  date,
  now,
  active,
}: {
  date: Date | null;
  now: Date;
  active: boolean;
}) {
  if (!date) return 'Не запланирован';
  const minutes = (now.getTime() - date.getTime()) / 60_000;
  const unit = overdueUnits.find((unit) => minutes >= unit.minutes);
  return (
    <div className="office-deadline">
      {active && minutes > 0 && (
        <Status tone="attention">
          {unit
            ? 'Просрочено на ' +
              unit.format.format(Math.floor(minutes / unit.minutes))
            : 'Просрочено менее минуты назад'}
        </Status>
      )}
      <time dateTime={date.toISOString()}>{when.format(date)}</time>
    </div>
  );
}

export async function OfficeRequestList({
  search,
  actorId,
}: {
  search: Search;
  actorId: number;
}) {
  const [list, staff, topics] = await Promise.all([
    requestList(search, actorId),
    staffDirectory(),
    requestTopics(),
  ]);
  const view = value(search, 'view') ?? '';
  const tabs = [
    ['', 'Все заявки'],
    ['mine', 'Мои открытые'],
    ['unassigned', 'Без ответственного'],
    ['overdue', 'Просрочен контакт'],
    ['uncontacted', 'Без попытки контакта'],
    ['contacted', 'С попыткой контакта'],
    ['confirmed-purchase', 'Подтверждённые покупки'],
  ].filter(
    ([key]) =>
      !['uncontacted', 'contacted', 'confirmed-purchase'].includes(key) ||
      view === key
  );
  const href = officeHref('/admin/requests', search);
  return (
    <>
      <Heading
        title="Заявки"
        description="Распределяйте обращения и следите за следующим контактом."
        action={
          <Link className="office-button" href="/admin/requests/new">
            <ClipboardPlus size={19} aria-hidden />
            Новая заявка
          </Link>
        }
      />
      <nav className="office-tabs" aria-label="Быстрые списки">
        {tabs.map(([key, label]) => (
          <Link
            key={key}
            aria-current={view === key ? 'page' : undefined}
            href={officeHref('/admin/requests', { view: key })}
          >
            {label}
          </Link>
        ))}
      </nav>
      <form className="office-filters" action="/admin/requests" method="get">
        <Hidden
          fields={{
            view,
            reason: value(search, 'reason'),
            closedFrom: value(search, 'closedFrom'),
            closedTo: value(search, 'closedTo'),
          }}
        />
        <Field
          name="q"
          label="Поиск"
          type="search"
          placeholder="Номер, телефон или адрес"
          initial={value(search, 'q')}
          maxLength={100}
        />
        <Field
          name="status"
          label="Статус"
          initial={value(search, 'status')}
          options={[
            { value: '', label: 'Все статусы' },
            { value: 'open', label: 'Открытые' },
            ...Object.entries(requestLabels)
              .filter(([key]) => key !== 'scheduled')
              .map(([value, label]) => ({ value, label })),
          ]}
        />
        <Field
          name="assignee"
          label="Ответственный"
          initial={value(search, 'assignee')}
          options={[
            { value: '', label: 'Все сотрудники' },
            ...staff.map((item) => ({
              value: item.id,
              label: item.name ?? item.email,
            })),
          ]}
        />
        <Field
          name="topic"
          label="Тема"
          initial={value(search, 'topic')}
          options={[
            { value: '', label: 'Все темы' },
            ...topics.map((item) => ({ value: item.id, label: item.name })),
          ]}
        />
        <Field
          name="source"
          label="Источник"
          initial={value(search, 'source')}
          options={[{ value: '', label: 'Все источники' }, ...allSources]}
        />
        <Field
          name="from"
          label="Поступила с"
          type="date"
          initial={value(search, 'from')}
        />
        <Field name="to" label="По" type="date" initial={value(search, 'to')} />
        <button className="office-button office-secondary">Найти</button>
        <Link className="office-text-link" href="/admin/requests">
          Сбросить
        </Link>
      </form>
      {(value(search, 'closedFrom') ||
        value(search, 'closedTo') ||
        value(search, 'reason')) && (
        <p className="office-muted">
          Закрыты {value(search, 'closedFrom') || 'с начала'} —{' '}
          {value(search, 'closedTo') || 'по сегодня'}
          {value(search, 'reason') &&
            ' · ' +
              (closeReasons[
                value(search, 'reason') as keyof typeof closeReasons
              ] ?? value(search, 'reason'))}
        </p>
      )}
      <Panel title={'Найдено: ' + list.total}>
        {list.rows.length ? (
          <DataTable
            columns={[
              'Заявка',
              'Поступила',
              'Статус',
              'Ответственный',
              'Следующий контакт',
            ]}
            rows={list.rows.map(
              ({ request, topic, assignee, assigneeEmail }) => ({
                key: request.id,
                cells: [
                  <>
                    <Link
                      className="office-record-link"
                      href={officeHref('/admin/requests/' + request.id, {
                        back: href,
                      })}
                    >
                      {topic} · №{request.id}
                    </Link>
                    <small>
                      {request.name} · {request.locality}
                    </small>
                  </>,
                  <>
                    {when.format(request.createdAt)}
                    <small>{sourceLabel(request.source)}</small>
                  </>,
                  <Status
                    key="status"
                    tone={
                      request.status === 'new'
                        ? 'attention'
                        : request.status === 'completed'
                          ? 'good'
                          : 'neutral'
                    }
                  >
                    {requestLabels[request.status]}
                  </Status>,
                  assignee ?? assigneeEmail ?? 'Не назначен',
                  <ContactDeadline
                    key="contact"
                    date={request.nextContactAt}
                    now={list.now}
                    active={
                      request.status !== 'completed' &&
                      request.status !== 'cancelled'
                    }
                  />,
                ],
              })
            )}
          />
        ) : (
          <Empty>
            Заявок с такими условиями нет. Измените фильтры или создайте заявку.
          </Empty>
        )}
        {list.total > list.pageSize && (
          <nav className="office-pagination" aria-label="Страницы заявок">
            {list.page > 1 && (
              <Link
                href={officeHref('/admin/requests', {
                  ...search,
                  page: String(list.page - 1),
                })}
              >
                Назад
              </Link>
            )}
            <span>
              Страница {list.page} из {Math.ceil(list.total / list.pageSize)}
            </span>
            {list.page * list.pageSize < list.total && (
              <Link
                href={officeHref('/admin/requests', {
                  ...search,
                  page: String(list.page + 1),
                })}
              >
                Далее
              </Link>
            )}
          </nav>
        )}
      </Panel>
    </>
  );
}

export async function OfficeNewRequest() {
  const [topics, consent] = await Promise.all([
    requestTopics(),
    getCurrentConsentDocument(),
  ]);
  return (
    <>
      <Heading
        title="Новая заявка"
        back={{ href: '/admin/requests', label: 'К заявкам' }}
        description="Зарегистрируйте обращение, которое получили по телефону или в мессенджере."
      />
      <Panel title="Обращение клиента" className="office-form-panel">
        {!consent && (
          <p role="alert" className="office-alert">
            Создание заявки станет доступно после публикации согласия.
          </p>
        )}
        <OfficeForm
          action={officeAction}
          submit="Создать заявку"
          protectChanges
          submitDisabled={!consent}
        >
          <Hidden
            fields={{
              operation: 'manualRequest',
              key: randomUUID(),
              consentVersionId: consent?.id,
            }}
          />
          <div className="office-grid office-grid-two">
            <Field name="name" label="Имя клиента" required maxLength={100} />
            <Field
              name="phone"
              label="Телефон"
              type="tel"
              placeholder="+7 900 000-00-00"
              required
              maxLength={30}
            />
            <Field
              name="source"
              label="Источник"
              options={allSources.filter(({ value }) => value !== 'site')}
              required
            />
            <Field
              name="topicId"
              label="Тема"
              options={[
                blank,
                ...topics.map((topic) => ({
                  value: topic.id,
                  label: topic.name,
                })),
              ]}
              required
            />
            <Field
              name="locality"
              label="Населённый пункт"
              required
              maxLength={50}
            />
            <Field name="address" label="Адрес объекта" maxLength={255} />
            <Field
              name="sourceContact"
              label="Исходный контакт в мессенджере"
              maxLength={150}
            />
          </div>
          <Field
            name="text"
            label="Комментарий клиента"
            type="textarea"
            maxLength={255}
          />
          <Field
            name="consentAt"
            label="Когда клиент подтвердил согласие, МСК"
            type="datetime-local"
            required
          />
          <Field
            name="evidence"
            label="Как клиент подтвердил согласие"
            type="textarea"
            required
            maxLength={500}
            hint="Зафиксируйте, как клиент подтвердил указанную редакцию по исходному каналу."
          />
          <Link
            href="/consent"
            target="_blank"
            rel="noreferrer"
            className="office-text-link"
          >
            Действующее согласие {consent ? `№${consent.id}` : 'недоступно'}
          </Link>
        </OfficeForm>
      </Panel>
    </>
  );
}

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
  ]
    .filter(Boolean)
    .join(' · ');
}

function inviteStatus(
  invite: {
    consumedAt: Date | null;
    revokedAt: Date | null;
    expiresAt: Date;
  },
  hasReview = false
) {
  if (invite.consumedAt) return 'Использовано';
  if (invite.revokedAt || hasReview) return 'Отозвано';
  return invite.expiresAt > new Date() ? 'Действует' : 'Просрочено';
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
  const data = await requestDetail(id);
  if (!data) notFound();
  const { request, topic, topicCode } = data;
  const [staff, crews, products, candidates] = await Promise.all([
    staffDirectory(),
    crewRows(),
    productOptions(),
    !request.userId
      ? clientList({ q: value(search, 'account') ?? request.phone })
      : [],
  ]);
  const backValue = value(search, 'back');
  const back =
    backValue && /^\/admin\/(requests|visits)(\?|$)/.test(backValue)
      ? backValue
      : '/admin/requests';
  const active =
    request.status !== 'completed' && request.status !== 'cancelled';
  const now = new Date();
  const overdue =
    active && request.nextContactAt !== null && request.nextContactAt < now;
  const assignee = staff.find(({ id }) => id === request.assigneeId);
  const assigneeLabel = assignee?.name ?? assignee?.email ?? 'Не назначен';
  const visit = data.visits.find(
    ({ visit }) => visit.status === 'scheduled' || visit.status === 'confirmed'
  )?.visit;
  const purchase = topicCode === REQUEST_TOPICS.purchase;
  const works =
    topicCode === REQUEST_TOPICS.installation ||
    topicCode === REQUEST_TOPICS.maintenance;
  const activeCrews = crews.filter(({ active }) => active);
  const requestId = request.id;
  const snapshot = { requestId, revision: request.revision };
  const today = moscowDate();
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
      text: requestLabels[entry.status],
    })),
    ...data.events.map(({ entry, actor }) => ({
      id: 'event-' + entry.id,
      at: entry.createdAt,
      actor,
      title: eventNames[entry.kind] ?? 'Действие',
      text: formatRequestEvent(entry.text, entry.details),
    })),
  ].sort((left, right) => right.at.getTime() - left.at.getTime());
  return (
    <OfficeFormGroup>
      <Heading
        title={topic + ' · №' + requestId}
        description={
          sourceLabel(request.source) + ' · ' + when.format(request.createdAt)
        }
        back={{
          href: back,
          label: back.startsWith('/admin/visits') ? 'К календарю' : 'К заявкам',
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
          <strong>{assigneeLabel}</strong>
        </div>
        <div className="office-request-overview-item">
          <small>Следующий контакт, МСК</small>
          <ContactDeadline
            date={request.nextContactAt}
            now={now}
            active={active}
          />
        </div>
        {active && (
          <div className="office-actions">
            {overdue ? (
              <>
                <a className="office-button" href={'tel:' + request.phone}>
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
      </section>
      <div className="office-grid office-detail-grid">
        <div className="office-stack">
          <Panel title="Клиент и связь">
            <dl className="office-definition">
              <div>
                <dt>Клиент</dt>
                <dd>
                  {request.userId ? (
                    <Link href={'/admin/clients/' + request.userId}>
                      {request.name}
                    </Link>
                  ) : (
                    request.name
                  )}
                </dd>
              </div>
              <div>
                <dt>Телефон</dt>
                <dd>
                  <a href={'tel:' + request.phone}>
                    <Phone size={16} aria-hidden />
                    {request.phone}
                  </a>
                </dd>
              </div>
              <div>
                <dt>Объект</dt>
                <dd>
                  {[request.locality, request.address]
                    .filter(Boolean)
                    .join(', ')}
                </dd>
              </div>
              <div>
                <dt>Согласие на обработку данных</dt>
                <dd>
                  <Link href={`/admin/requests/${requestId}/consent`}>
                    Редакция №{request.consentDocumentId}
                  </Link>
                </dd>
              </div>
              {request.text && (
                <div>
                  <dt>Комментарий клиента</dt>
                  <dd>{request.text}</dd>
                </div>
              )}
              {lastContact && (
                <div>
                  <dt>Последний контакт</dt>
                  <dd>
                    {when.format(lastContact.at)}
                    <br />
                    {lastContact.entry.text}
                  </dd>
                </div>
              )}
            </dl>
            <Disclosure title="Уточнить объект заявки">
              <OfficeForm
                action={officeAction}
                submit="Сохранить объект"
                protectChanges
              >
                <Hidden fields={{ ...snapshot, operation: 'changeObject' }} />
                <Field
                  name="locality"
                  label="Населённый пункт"
                  initial={request.locality}
                  required
                  maxLength={50}
                />
                <Field
                  name="address"
                  label="Адрес объекта"
                  initial={request.address}
                  maxLength={255}
                />
              </OfficeForm>
            </Disclosure>
            {active && (
              <Disclosure
                id="request-assignment"
                title={
                  request.status === 'new'
                    ? 'Взять в работу'
                    : 'Изменить ответственного или срок'
                }
              >
                <OfficeForm
                  action={officeAction}
                  protectChanges
                  submit={
                    request.status === 'new' ? 'Взять в работу' : 'Сохранить'
                  }
                >
                  <Hidden fields={{ ...snapshot, operation: 'assign' }} />
                  <div className="office-grid office-grid-two">
                    <Field
                      name="assigneeId"
                      label="Ответственный"
                      initial={request.assigneeId ?? actorId}
                      options={staff.map((item) => ({
                        value: item.id,
                        label: item.name ?? item.email,
                      }))}
                      required
                    />
                    <Field
                      name="nextContactAt"
                      label="Следующий контакт, МСК"
                      type="datetime-local"
                      initial={datetimeField(request.nextContactAt)}
                    />
                  </div>
                </OfficeForm>
              </Disclosure>
            )}
            <Disclosure id="request-contact" title="Записать попытку контакта">
              <OfficeForm
                action={officeAction}
                submit="Записать контакт"
                protectChanges
                resetOnSuccess
              >
                <Hidden
                  fields={{
                    ...snapshot,
                    operation: 'contact',
                    key: randomUUID(),
                  }}
                />
                <Field
                  name="summary"
                  label="Результат звонка или сообщения"
                  type="textarea"
                  required
                  maxLength={2000}
                />
                <Field
                  name="contactAt"
                  label="Когда связались, МСК"
                  type="datetime-local"
                  hint="Пустое поле означает текущее время."
                />
                {active && (
                  <Field
                    name="nextContactAt"
                    label="Следующий контакт, МСК"
                    type="datetime-local"
                    initial={
                      overdue ? '' : datetimeField(request.nextContactAt)
                    }
                    hint="Укажите новый срок, если потребуется связаться ещё раз."
                  />
                )}
              </OfficeForm>
            </Disclosure>
          </Panel>
          <div id="visits">
            <Panel title="Выезды">
              {data.visits.length ? (
                <ul className="office-detail-list">
                  {data.visits.map(({ visit, crew }) => (
                    <li key={visit.id}>
                      <div>
                        <strong>
                          {when.format(visit.startsAt)}
                          {visit.endsAt
                            ? ' — ' + when.format(visit.endsAt)
                            : ''}
                        </strong>
                        <small>
                          {crew ?? 'Уточнить бригаду'}
                          {visit.address ? ' · ' + visit.address : ''}
                        </small>
                        {visit.contact && (
                          <small>На объекте: {visit.contact}</small>
                        )}
                        {visit.reason && <small>{visit.reason}</small>}
                      </div>
                      <Status
                        tone={
                          visit.status === 'scheduled'
                            ? 'attention'
                            : visit.status === 'confirmed' ||
                                visit.status === 'completed'
                              ? 'good'
                              : 'neutral'
                        }
                      >
                        {visitLabels[visit.status]}
                      </Status>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty>Выезды по этой заявке ещё не назначены.</Empty>
              )}
              {active &&
                (activeCrews.length ? (
                  <Disclosure
                    id="request-schedule"
                    title={
                      visit ? 'Перенести или уточнить выезд' : 'Назначить выезд'
                    }
                  >
                    <OfficeForm
                      action={officeAction}
                      protectChanges
                      submit={
                        visit ? 'Сохранить новое время' : 'Назначить выезд'
                      }
                    >
                      <Hidden
                        fields={{
                          ...snapshot,
                          operation: 'scheduleVisit',
                          visitId: visit?.id,
                          version: visit?.version,
                          key: randomUUID(),
                        }}
                      />
                      <OfficeVisitTiming
                        startsAt={datetimeField(visit?.startsAt)}
                        endsAt={datetimeField(visit?.endsAt)}
                        crew={String(
                          activeCrews.find(({ id }) => id === visit?.crewId)
                            ?.id ?? ''
                        )}
                        crews={[
                          blank,
                          ...activeCrews.map(({ id, name }) => ({
                            value: id,
                            label: name,
                          })),
                        ]}
                        visitId={visit?.id}
                      />
                      <Field
                        name="contact"
                        label="Контакт на объекте"
                        initial={visit?.contact ?? request.phone}
                        required
                        maxLength={150}
                      />
                      <Field
                        name="address"
                        label="Адрес выезда"
                        initial={visit?.address ?? request.address}
                        required
                        maxLength={255}
                      />
                      {visit && (
                        <Field
                          name="reason"
                          label="Причина изменения"
                          required
                          maxLength={500}
                        />
                      )}
                    </OfficeForm>
                  </Disclosure>
                ) : (
                  <p className="office-muted">
                    Добавьте действующую бригаду в календаре, чтобы назначить
                    выезд.
                  </p>
                ))}
              {visit && active && (
                <div className="office-stack">
                  {visit.status === 'scheduled' &&
                    visit.crewId &&
                    visit.endsAt && (
                      <OfficeForm
                        action={officeAction}
                        submit="Подтвердить выезд"
                        secondary
                        inline
                      >
                        <Hidden
                          fields={{
                            operation: 'visitStatus',
                            requestId,
                            visitId: visit.id,
                            version: visit.version,
                            status: 'confirmed',
                          }}
                        />
                      </OfficeForm>
                    )}
                  <Disclosure title="Отменить или отметить несостоявшимся">
                    <OfficeForm
                      action={officeAction}
                      submit="Обновить статус выезда"
                      confirmation="Клиент получит уведомление или появится задача связаться с ним."
                    >
                      <Hidden
                        fields={{
                          operation: 'visitStatus',
                          requestId,
                          visitId: visit.id,
                          version: visit.version,
                        }}
                      />
                      <Field
                        name="status"
                        label="Статус"
                        options={[
                          { value: 'cancelled', label: 'Отменён' },
                          { value: 'missed', label: 'Не состоялся' },
                        ]}
                        required
                      />
                      <Field
                        name="reason"
                        label="Причина"
                        required
                        maxLength={500}
                      />
                    </OfficeForm>
                  </Disclosure>
                </div>
              )}
            </Panel>
          </div>
          <Panel title="Результат обращения">
            {request.outcome && <p>{request.outcome}</p>}
            {request.equipmentId && (
              <Link
                className="office-text-link"
                href={'/admin/equipment/' + request.equipmentId}
              >
                Карточка установки
              </Link>
            )}
            {active && works && data.equipment.length > 0 && (
              <Disclosure
                title={
                  request.equipmentId
                    ? 'Изменить установку'
                    : 'Привязать установку'
                }
              >
                <OfficeForm action={officeAction} submit="Привязать установку">
                  <Hidden
                    fields={{ ...snapshot, operation: 'linkEquipment' }}
                  />
                  <Field
                    name="equipmentId"
                    label="Установка клиента"
                    initial={request.equipmentId}
                    options={[
                      blank,
                      ...data.equipment.map((item) => ({
                        value: item.id,
                        label: item.name + ' · ' + item.address,
                      })),
                    ]}
                    required
                  />
                </OfficeForm>
              </Disclosure>
            )}
            {active && (
              <Disclosure
                title={purchase ? 'Подтвердить покупку' : 'Завершить заявку'}
              >
                <OfficeForm
                  action={officeAction}
                  protectChanges
                  submit={purchase ? 'Подтвердить покупку' : 'Завершить заявку'}
                >
                  <Hidden
                    fields={{
                      ...snapshot,
                      operation: 'finish',
                      visitId: visit?.id,
                      version: visit?.version,
                      key: randomUUID(),
                    }}
                  />
                  <Field
                    name="outcome"
                    label={
                      works ? 'Результат работ для клиента' : 'Итог обращения'
                    }
                    type="textarea"
                    maxLength={2000}
                    required
                  />
                  <Field
                    name="performedOn"
                    label="Фактическая дата"
                    type="date"
                    initial={today}
                    max={today}
                    required
                  />
                  {purchase && (
                    <>
                      <Field
                        name="productId"
                        label="Модель"
                        initial={request.productId}
                        options={[
                          blank,
                          ...products.map((product) => ({
                            value: product.id,
                            label: product.name,
                          })),
                        ]}
                        required
                      />
                      <Field
                        name="address"
                        label="Адрес установки"
                        initial={request.address}
                        maxLength={255}
                        required
                      />
                      <Field
                        name="serialNumber"
                        label="Серийный номер"
                        maxLength={100}
                      />
                    </>
                  )}
                  {works && (
                    <Field
                      name="equipmentId"
                      label="Установка"
                      initial={request.equipmentId}
                      options={[
                        blank,
                        ...data.equipment.map((item) => ({
                          value: item.id,
                          label: item.name + ' · ' + item.address,
                        })),
                      ]}
                      required
                    />
                  )}
                  {(purchase || works) && (
                    <Field
                      name="nextServiceOn"
                      label="Следующее обслуживание"
                      type="date"
                    />
                  )}
                  {visit && (
                    <label className="office-check">
                      <input name="completedVisit" type="checkbox" />
                      Работы выполнены в рамках этого выезда
                    </label>
                  )}
                </OfficeForm>
              </Disclosure>
            )}
            {active && (
              <Disclosure title="Закрыть без результата">
                <OfficeForm
                  action={officeAction}
                  submit="Закрыть заявку"
                  confirmation="Открытый выезд и его напоминания будут отменены."
                >
                  <Hidden
                    fields={{
                      ...snapshot,
                      operation: 'close',
                      visitId: visit?.id,
                      version: visit?.version,
                    }}
                  />
                  <Field
                    name="closeReason"
                    label="Причина закрытия"
                    options={[blank, ...reasonOptions]}
                    required
                  />
                  <Field
                    name="summary"
                    label="Что произошло"
                    type="textarea"
                    required
                    maxLength={2000}
                  />
                </OfficeForm>
              </Disclosure>
            )}
            {!active && admin && (
              <Disclosure title="Исправить записанный итог">
                <OfficeForm
                  action={officeAction}
                  submit="Сохранить исправление"
                  protectChanges
                >
                  <Hidden fields={{ ...snapshot, operation: 'correct' }} />
                  {request.status === 'cancelled' && (
                    <Field
                      name="closeReason"
                      label="Причина закрытия"
                      initial={request.closeReason}
                      options={[blank, ...reasonOptions]}
                    />
                  )}
                  {works &&
                    request.status === 'completed' &&
                    request.equipmentId && (
                      <Field
                        name="equipmentId"
                        label="Установка"
                        initial={request.equipmentId}
                        options={[
                          { value: '', label: 'Оставить текущую' },
                          ...data.equipment.map((item) => ({
                            value: item.id,
                            label: item.name + ' · ' + item.address,
                          })),
                        ]}
                      />
                    )}
                  {request.status === 'completed' && (
                    <Field
                      name="performedOn"
                      label="Фактическая дата"
                      initial={request.performedOn}
                      type="date"
                      max={today}
                    />
                  )}
                  <Field
                    name="summary"
                    label="Исправленный итог"
                    initial={request.outcome}
                    type="textarea"
                    required
                    maxLength={2000}
                  />
                  <Field
                    name="reason"
                    label="Причина исправления"
                    required
                    maxLength={500}
                  />
                </OfficeForm>
              </Disclosure>
            )}
          </Panel>
          {admin && request.status === 'cancelled' && (
            <Panel title="Вернуть заявку в работу">
              <OfficeForm
                action={officeAction}
                submit="Вернуть в работу"
                protectChanges
              >
                <Hidden fields={{ ...snapshot, operation: 'reopen' }} />
                <Field
                  name="reason"
                  label="Причина исправления"
                  required
                  maxLength={500}
                />
              </OfficeForm>
            </Panel>
          )}
          <Panel title="История">
            <Disclosure title="Добавить внутреннюю заметку">
              <OfficeForm action={officeAction} submit="Добавить заметку">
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
            <ol className="office-history">
              {history.map(({ id, at, actor, title, text }) => (
                <li key={id}>
                  <strong>{title}</strong>
                  <p>{text}</p>
                  <small>
                    {when.format(at)}
                    {actor ? ' · ' + actor : ''}
                  </small>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
        <div className="office-stack">
          <Panel title="Связь с кабинетом">
            {request.userId ? (
              <>
                <Link
                  className="office-text-link"
                  href={'/admin/clients/' + request.userId}
                >
                  Открыть аккаунт
                </Link>
                {admin && (
                  <Disclosure title="Исправить привязку">
                    <OfficeForm
                      action={officeAction}
                      submit="Отвязать аккаунт"
                      confirmation="Прежний аккаунт потеряет доступ к заявке. При отвязке покупки доступ также закроется к установке и связанным заявкам этого аккаунта."
                    >
                      <Hidden fields={{ ...snapshot, operation: 'unlink' }} />
                      <Field
                        name="reason"
                        label="Причина отвязки"
                        required
                        maxLength={500}
                      />
                    </OfficeForm>
                  </Disclosure>
                )}
              </>
            ) : (
              <Disclosure title="Подтвердить привязку">
                <p>
                  Найдите аккаунт клиента. Передайте выданный код по исходному
                  контакту и попросите ввести его в кабинете вместе с номером
                  заявки.
                </p>
                <form
                  className="office-filters"
                  action={'/admin/requests/' + requestId}
                  method="get"
                >
                  <Hidden fields={{ back: backValue }} />
                  <Field
                    name="account"
                    label="Поиск аккаунта"
                    type="search"
                    initial={value(search, 'account') ?? request.phone}
                    maxLength={100}
                  />
                  <button className="office-button office-secondary">
                    Найти
                  </button>
                </form>
                {candidates.length ? (
                  <OfficeForm action={officeAction} submit="Создать код">
                    <Hidden
                      fields={{
                        ...snapshot,
                        operation: 'issueClaim',
                        key: randomUUID(),
                      }}
                    />
                    <Field
                      name="userId"
                      label="Аккаунт клиента"
                      options={[
                        blank,
                        ...candidates.map((item) => ({
                          value: item.id,
                          label: item.name
                            ? item.name + ' · ' + item.email
                            : item.email,
                        })),
                      ]}
                      required
                    />
                  </OfficeForm>
                ) : (
                  <p className="office-muted">
                    Аккаунт не найден. Уточните телефон, имя или email.
                  </p>
                )}
              </Disclosure>
            )}
          </Panel>
          <Panel title="Связанные заявки">
            {linkedIds.length > 0 && (
              <ul className="office-link-list">
                {linkedIds.map((id) => (
                  <li key={id}>
                    <Link href={'/admin/requests/' + id}>Заявка №{id}</Link>
                    {admin && (
                      <Disclosure title="Снять связь">
                        <OfficeForm
                          action={officeAction}
                          submit="Снять связь"
                          protectChanges
                        >
                          <Hidden
                            fields={{
                              ...snapshot,
                              operation: 'unlinkDuplicate',
                              relatedId: id,
                            }}
                          />
                          <Field
                            name="reason"
                            label="Причина исправления"
                            required
                            maxLength={500}
                          />
                        </OfficeForm>
                      </Disclosure>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {duplicates.length > 0 && (
              <p className="office-muted">
                Совпадают телефон и адрес:{' '}
                {duplicates.map(({ id }) => (
                  <Link key={id} href={'/admin/requests/' + id}>
                    {' '}
                    №{id}{' '}
                  </Link>
                ))}
              </p>
            )}
            <Disclosure title="Связать возможный дубль">
              <OfficeForm action={officeAction} submit="Связать заявки">
                <Hidden fields={{ operation: 'duplicate', requestId }} />
                <Field
                  name="relatedId"
                  label="Номер другой заявки"
                  type="number"
                  min="1"
                  initial={duplicates[0]?.id}
                  required
                />
              </OfficeForm>
            </Disclosure>
          </Panel>
          <Panel title="Смета">
            <dl className="office-definition">
              {(
                [
                  ['Оборудование', request.estimateEquipment],
                  ['Монтаж', request.estimateInstallation],
                  ['Допработы', request.estimateExtras],
                ] as const
              ).map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>
                    {value == null
                      ? 'Не согласовано'
                      : money.format(Number(value))}
                  </dd>
                </div>
              ))}
            </dl>
            <Disclosure title="Сохранить согласованные суммы">
              <OfficeForm
                action={officeAction}
                submit="Сохранить смету"
                protectChanges
              >
                <Hidden fields={{ ...snapshot, operation: 'estimate' }} />
                <Field
                  name="equipment"
                  label="Оборудование, ₽"
                  initial={request.estimateEquipment}
                />
                <Field
                  name="installation"
                  label="Монтаж, ₽"
                  initial={request.estimateInstallation}
                />
                <Field
                  name="extras"
                  label="Допработы, ₽"
                  initial={request.estimateExtras}
                />
              </OfficeForm>
            </Disclosure>
          </Panel>
          <Panel title="Уведомления">
            {data.manual
              .filter(
                ({ resolvedAt, visitId }) => !resolvedAt && visitId !== null
              )
              .map((item) => (
                <Disclosure key={item.id} title="Связаться вручную">
                  <p>{item.reason}</p>
                  <OfficeForm
                    action={officeAction}
                    submit="Записать результат"
                    protectChanges
                  >
                    <Hidden
                      fields={{
                        ...snapshot,
                        operation: 'contact',
                        key: randomUUID(),
                        manualId: item.id,
                      }}
                    />
                    <Field
                      name="summary"
                      label="Результат звонка или сообщения"
                      type="textarea"
                      required
                      maxLength={2000}
                    />
                    <Field
                      name="contactAt"
                      label="Когда связались, МСК"
                      type="datetime-local"
                    />
                    {active && (
                      <Field
                        name="nextContactAt"
                        label="Следующий контакт, МСК"
                        type="datetime-local"
                        initial={
                          overdue ? '' : datetimeField(request.nextContactAt)
                        }
                      />
                    )}
                  </OfficeForm>
                </Disclosure>
              ))}
            {data.notices.length ? (
              <ul className="office-detail-list">
                {data.notices.map((item) => (
                  <li key={item.id}>
                    <div>
                      <strong>
                        {notificationKind[item.kind]} ·{' '}
                        {notificationState(item)}
                      </strong>
                      <small>
                        {when.format(item.eventAt)}
                        {item.visitId ? ' · выезд №' + item.visitId : ''}
                      </small>
                      <small>
                        {item.channel === 'email' ? 'Email' : 'Кабинет'} ·{' '}
                        {when.format(notificationTime(item))} · попыток{' '}
                        {item.attempts}
                      </small>
                      {(item.failureReason || item.cancelReason) && (
                        <small>{item.failureReason || item.cancelReason}</small>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>Автоматических уведомлений пока нет.</Empty>
            )}
          </Panel>
          {request.status === 'completed' && (
            <Panel title="Приглашение оставить отзыв">
              {data.review ? (
                <Link
                  className="office-text-link"
                  href={
                    officeHref('/admin/reviews', { review: data.review.id }) +
                    '#review-' +
                    data.review.id
                  }
                >
                  Перейти к отзыву
                </Link>
              ) : (
                <OfficeForm
                  action={officeAction}
                  submit={
                    data.invites.some(
                      (item) => inviteStatus(item) === 'Действует'
                    )
                      ? 'Перевыпустить ссылку'
                      : 'Создать ссылку'
                  }
                >
                  <Hidden
                    fields={{
                      operation: 'issueReviewInvite',
                      requestId,
                      key: randomUUID(),
                    }}
                  />
                </OfficeForm>
              )}
              <ul className="office-detail-list">
                {data.invites.map((invite) => (
                  <li key={invite.id}>
                    <div>
                      <strong>
                        {inviteStatus(invite, Boolean(data.review))}
                      </strong>
                      <small>До {when.format(invite.expiresAt)}</small>
                    </div>
                    {inviteStatus(invite, Boolean(data.review)) ===
                      'Действует' && (
                      <OfficeForm
                        action={officeAction}
                        submit="Отозвать"
                        secondary
                        inline
                        confirmation="По этой ссылке больше нельзя будет отправить отзыв."
                      >
                        <Hidden
                          fields={{
                            operation: 'revokeReviewInvite',
                            inviteId: invite.id,
                          }}
                        />
                      </OfficeForm>
                    )}
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      </div>
    </OfficeFormGroup>
  );
}
