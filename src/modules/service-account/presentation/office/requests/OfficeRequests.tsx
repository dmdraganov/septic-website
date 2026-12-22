import { isClosedRequest } from '@/modules/requests/domain/request-status';
import { OfficeRecordCard } from '../components/OfficeRecordCard';
import styles from './queue.module.css';
import {
  OfficeResults,
  officeResultsId,
  officeResultsKey,
} from '../OfficeResults';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { FieldSkeleton } from '@/shared/presentation/components/DataSkeleton';
import { TableSkeleton } from '../office-ui';
import {
  OfficeFilterBar,
  OfficeFilterGroup,
  OfficeFilterOption,
  officeFilterPeriod,
} from '../OfficeFilterBar';
import { OfficeSearchField } from '../OfficeSearchField';
import {
  officeDateRangeError,
  parseOfficeDate,
} from '../../../domain/office-date';
import { getCurrentConsentDocument } from '@/modules/legal-documents/application/read-legal-documents';
import { OfficeDateField } from '../OfficeDateField';
import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import { ClipboardPlus } from 'lucide-react';
import {
  closeReasons,
  isOpenRequestQueue,
  normalizeRequestQueueFilters,
  showsRequestClosure,
  switchRequestQueue,
} from '../../../domain/office-request';
import { requestLabels, requestQueueLabels, sources } from '../labels';
import {
  manualRequestClient,
  requestList,
} from '../../../infra/office/requests.queries';
import {
  requestTopics,
  staffDirectory,
} from '../../../infra/office/lookups.queries';
import { officeReturnHref, type Search } from '@/shared/domain/office-search';
import { officeClientPath } from '../../../domain/office-request';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import { OfficeForm } from '../OfficeForm';
import { createManualRequest } from './request-actions';
import { ManualRequestFields } from './ManualRequestFields';
import { RequestStatusFilters } from './RequestStatusFilters';
import manualStyles from './manual-request.module.css';
import {
  DataTable,
  Empty,
  Heading,
  officeHref,
  officeTableSort,
  Panel,
  when,
  OfficeViewNav,
} from '../office-ui';
import {
  blank,
  sourceLabel,
  ContactDeadline,
  RequestBadge,
} from './office-request-ui';

const allSources = Object.entries(sources).map(([value, label]) => ({
  value,
  label,
}));
const statusLabels = {
  open: 'Открытые',
  closed: 'Закрытые',
  ...requestLabels,
};
const reviewPresenceOptions = [
  { value: '', label: 'Все заявки' },
  { value: 'yes', label: 'Есть отзыв' },
  { value: 'no', label: 'Нет отзыва' },
];
const contactToday = 'Контакт сегодня';
const upcomingToday = 'Предстоящие сегодня';

export function OfficeRequestList({
  search: input,
  actorId,
}: {
  search: Search;
  actorId: number;
}) {
  const clientBack = officeReturnHref(input.back, [
    '/admin/clients',
    officeClientPath,
  ]);
  const search = normalizeRequestQueueFilters({ ...input, back: clientBack });
  const listPromise = requestList(search, actorId);
  const resetKey = officeResultsKey(search);
  const staffPromise = staffDirectory();
  const topicsPromise = requestTopics();
  const view = search.view ?? '';
  const openQueue = isOpenRequestQueue(view);
  const showClosure = showsRequestClosure(search);
  const tabs = [
    ['', 'Все'],
    ['mine', 'Мои'],
    ['unassigned', requestQueueLabels.unassigned],
    ['overdue', 'Просрочены'],
    ['uncontacted', 'Без попытки контакта'],
    ['contacted', 'С попыткой контакта'],
    ['confirmed-purchase', 'Подтверждённые покупки'],
  ].filter(
    ([key]) =>
      !['uncontacted', 'contacted', 'confirmed-purchase'].includes(key) ||
      view === key
  );
  const path = '/admin/requests';
  const href = officeHref(path, search);
  const overdueQueue = view === 'overdue';
  const arrivalSorting = [
    {
      column: 'Заявка',
      criterion: 'По дате поступления',
      value: overdueQueue ? 'newest' : '',
      label: 'Сначала новые',
      direction: 'descending',
    },
    {
      column: 'Заявка',
      criterion: 'По дате поступления',
      value: 'oldest',
      label: 'Сначала старые',
      direction: 'ascending',
    },
  ] as const;
  const deadlineSorting = showClosure
    ? ([
        {
          column: 'Закрыта',
          value: 'closed-desc',
          label: 'Сначала недавно закрытые',
          direction: 'descending',
        },
        {
          column: 'Закрыта',
          value: 'closed-asc',
          label: 'Сначала давно закрытые',
          direction: 'ascending',
        },
      ] as const)
    : ([
        {
          column: 'Следующий контакт',
          value: overdueQueue ? '' : 'contact-asc',
          label: 'По ближайшему сроку',
          direction: 'ascending',
        },
        {
          column: 'Следующий контакт',
          value: 'contact-desc',
          label: 'По самому позднему сроку',
          direction: 'descending',
        },
      ] as const);
  const sorting = officeTableSort(path, search, [
    ...(overdueQueue ? deadlineSorting : arrivalSorting),
    ...(overdueQueue ? arrivalSorting : deadlineSorting),
  ]);
  const table = {
    cardLayout: 'requests' as const,
    columns: [
      'Заявка',
      'Клиент и объект',
      showClosure ? 'Закрыта' : 'Следующий контакт',
      'Ответственный',
      'Статус',
    ],
    columnWidths: [20, 26, 21, 18, 15],
    sortColumns: sorting.columns,
  };
  const hasFilters = Boolean(
    search.q ||
    search.exactPhone ||
    search.status ||
    search.assignee ||
    search.topic ||
    search.source ||
    search.contactPeriod ||
    search.from ||
    search.to ||
    search.closedFrom ||
    search.closedTo ||
    search.reason ||
    search.reviewPresence
  );
  const dateError = officeDateRangeError(
    search.from,
    search.to,
    parseOfficeDate(search.from),
    parseOfficeDate(search.to)
  );
  const closedDateError = officeDateRangeError(
    search.closedFrom,
    search.closedTo,
    parseOfficeDate(search.closedFrom),
    parseOfficeDate(search.closedTo)
  );
  return (
    <>
      <Heading
        title="Заявки"
        back={
          clientBack
            ? {
                href: clientBack,
                label: clientBack.startsWith('/admin/access/')
                  ? 'К роли сотрудника'
                  : 'К клиентам',
              }
            : undefined
        }
        action={
          <Link
            className="action-button"
            href={officeHref('/admin/requests/new', { back: href })}
          >
            <ClipboardPlus size={19} aria-hidden />
            <span className={styles.fullLabel}>Новая заявка</span>
            <span className={styles.shortLabel}>Заявка</span>
          </Link>
        }
      />
      <OfficeViewNav
        label="Очереди заявок"
        items={tabs.map(([key, label]) => ({
          href: officeHref(path, switchRequestQueue(search, key)),
          label,
          current: view === key,
        }))}
      />
      <OfficeFilterBar
        action={path}
        label="Поиск и фильтры заявок"
        search={search}
        searchField={
          <OfficeSearchField
            name="q"
            label="Поиск заявки"
            placeholder="Номер, имя, телефон или адрес"
            initial={search.q}
          />
        }
        sort={sorting.options}
        sortInTable="requests"
        reset={{ view, back: clientBack }}
        context={{ view, back: clientBack }}
        filters={[
          { name: 'q', label: 'Поиск' },
          {
            name: 'status',
            related: ['reason'],
            label: 'Статус',
            value: statusLabels[search.status as keyof typeof statusLabels],
          },
          {
            name: 'reviewPresence',
            label: 'Наличие отзыва',
            value: reviewPresenceOptions.find(
              ({ value }) => value === search.reviewPresence
            )?.label,
          },
          {
            name: 'assignee',
            label: 'Ответственный',
            value: search.assignee && (
              <OfficeFilterOption id={search.assignee} options={staffPromise} />
            ),
          },
          {
            name: 'topic',
            label: 'Тема',
            value: search.topic && (
              <OfficeFilterOption id={search.topic} options={topicsPromise} />
            ),
          },
          {
            name: 'source',
            label: 'Источник',
            value: allSources.find(({ value }) => value === search.source)
              ?.label,
          },
          {
            name: 'contactPeriod',
            label: 'Следующий контакт',
            value:
              search.contactPeriod === 'upcoming-today'
                ? upcomingToday
                : contactToday,
          },
          {
            name: 'from',
            related: ['to'],
            label: 'Период поступления',
            value: officeFilterPeriod(search.from, search.to),
          },
          {
            name: 'closedFrom',
            related: ['closedTo'],
            label: 'Период закрытия',
            value: officeFilterPeriod(search.closedFrom, search.closedTo),
          },
          {
            name: 'reason',
            label: 'Причина закрытия',
            value: closeReasons[search.reason as keyof typeof closeReasons],
          },
        ]}
        openAdvanced={Boolean(dateError || closedDateError)}
        advanced={
          <>
            <OfficeFilterGroup title="Заявка">
              <RequestStatusFilters
                initialStatus={search.status}
                initialReason={search.reason}
                statusOptions={[
                  {
                    value: '',
                    label: openQueue ? 'Все открытые статусы' : 'Все статусы',
                  },
                  ...(openQueue
                    ? []
                    : [
                        { value: 'open', label: statusLabels.open },
                        { value: 'closed', label: statusLabels.closed },
                      ]),
                  ...Object.entries(requestLabels)
                    .filter(([key]) => !openQueue || !isClosedRequest(key))
                    .map(([value, label]) => ({ value, label })),
                ]}
              />
              <Field
                name="reviewPresence"
                label="Наличие отзыва"
                initial={search.reviewPresence}
                options={reviewPresenceOptions}
              />
              {view !== 'mine' && view !== 'unassigned' && (
                <AsyncRegion
                  value={staffPromise}
                  resetKey={resetKey}
                  fallback={
                    <FieldSkeleton
                      label="Ответственный"
                      name="assignee"
                      value={search.assignee}
                    />
                  }
                >
                  {(staff) => (
                    <>
                      <Field
                        name="assignee"
                        label="Ответственный"
                        initial={search.assignee}
                        options={[
                          { value: '', label: 'Все сотрудники' },
                          ...staff.map((item) => ({
                            value: item.id,
                            label: item.name ?? item.email,
                          })),
                        ]}
                      />
                    </>
                  )}
                </AsyncRegion>
              )}
              <AsyncRegion
                value={topicsPromise}
                resetKey={resetKey}
                fallback={
                  <FieldSkeleton
                    label="Тема"
                    name="topic"
                    value={search.topic}
                  />
                }
              >
                {(topics) => (
                  <>
                    <Field
                      name="topic"
                      label="Тема"
                      initial={search.topic}
                      options={[
                        { value: '', label: 'Все темы' },
                        ...topics.map((item) => ({
                          value: item.id,
                          label: item.name,
                        })),
                      ]}
                    />
                  </>
                )}
              </AsyncRegion>
              <Field
                name="source"
                label="Источник"
                initial={search.source}
                options={[{ value: '', label: 'Все источники' }, ...allSources]}
              />
              {!showClosure && (
                <Field
                  name="contactPeriod"
                  label="Следующий контакт"
                  initial={search.contactPeriod}
                  options={[
                    { value: '', label: 'Любой срок' },
                    { value: 'today', label: contactToday },
                    ...(overdueQueue
                      ? []
                      : [{ value: 'upcoming-today', label: upcomingToday }]),
                  ]}
                />
              )}
            </OfficeFilterGroup>
            <OfficeFilterGroup title="Поступление">
              <OfficeDateField
                name="from"
                label="Поступила с"
                initial={search.from}
                error={
                  dateError?.field === 'from' ? dateError.message : undefined
                }
              />
              <OfficeDateField
                name="to"
                label="Поступила по"
                initial={search.to}
                error={
                  dateError?.field === 'to' ? dateError.message : undefined
                }
              />
            </OfficeFilterGroup>
            {!openQueue && (
              <OfficeFilterGroup title="Закрытие">
                <OfficeDateField
                  name="closedFrom"
                  label="Закрыта с"
                  initial={search.closedFrom}
                  error={
                    closedDateError?.field === 'from'
                      ? closedDateError.message
                      : undefined
                  }
                />
                <OfficeDateField
                  name="closedTo"
                  label="Закрыта по"
                  initial={search.closedTo}
                  error={
                    closedDateError?.field === 'to'
                      ? closedDateError.message
                      : undefined
                  }
                />
              </OfficeFilterGroup>
            )}
          </>
        }
      />
      <section
        aria-label="Список заявок"
        id={officeResultsId}
        className={`office-panel office-wide-list ${styles.queue}`}
      >
        <AsyncRegion
          value={listPromise}
          resetKey={resetKey}
          fallback={<TableSkeleton {...table} leadingDetails={1} />}
        >
          {(list) => (
            <OfficeResults
              path="/admin/requests"
              search={search}
              pagination={list}
            >
              {list.rows.length ? (
                <DataTable
                  {...table}
                  rows={list.rows.map(
                    ({ request, topic, assignee, assigneeEmail }) => {
                      const title = (
                        <Link
                          className="office-record-link"
                          href={officeHref('/admin/requests/' + request.id, {
                            back: `${href}#request-${request.id}`,
                          })}
                        >
                          {topic} №{request.id}
                        </Link>
                      );
                      const source = (
                        <small className={styles.source}>
                          <span className="inline-meta">
                            <span>{sourceLabel(request.source)}</span>
                            <time dateTime={request.createdAt.toISOString()}>
                              {when.format(request.createdAt)}
                            </time>
                          </span>
                        </small>
                      );
                      const client = (
                        <div className={styles.client}>
                          <strong className={styles.name}>
                            {request.name.trim() || 'Имя не указано'}
                          </strong>
                          {(request.locality || request.address) && (
                            <span className={styles.address}>
                              {[
                                request.locality?.trim(),
                                request.address?.trim(),
                              ]
                                .filter(Boolean)
                                .join(', ')}
                            </span>
                          )}
                          {request.phone ? (
                            <a key="phone" href={'tel:' + request.phone}>
                              {request.phone}
                            </a>
                          ) : (
                            <span>Телефон не указан</span>
                          )}
                        </div>
                      );
                      const closed = isClosedRequest(request.status);
                      const closingReason =
                        closed && request.closeReason
                          ? closeReasons[
                              request.closeReason as keyof typeof closeReasons
                            ]
                          : undefined;
                      const deadline = closed ? (
                        request.closedAt ? (
                          <time
                            key="closed"
                            dateTime={request.closedAt.toISOString()}
                          >
                            {when.format(request.closedAt)}
                          </time>
                        ) : (
                          'Дата не указана'
                        )
                      ) : (
                        <ContactDeadline
                          date={request.nextContactAt}
                          now={list.now}
                          active
                        />
                      );
                      const responsible =
                        assignee ?? assigneeEmail ?? 'Не назначен';
                      const status = <RequestBadge status={request.status} />;
                      return {
                        key: request.id,
                        id: `request-${request.id}`,
                        cells: [
                          <div key="record">
                            {title}
                            {source}
                          </div>,
                          client,
                          closed ? (
                            <div key="closure">
                              {!showClosure && <small>Закрыта</small>}
                              {deadline}
                              {showClosure && closingReason && (
                                <small>{closingReason}</small>
                              )}
                            </div>
                          ) : (
                            deadline
                          ),
                          responsible,
                          status,
                        ],
                        card: (
                          <OfficeRecordCard
                            title={title}
                            status={status}
                            facts={[
                              {
                                label: closed
                                  ? 'Дата закрытия'
                                  : 'Следующий контакт',
                                value: deadline,
                              },
                              ...(closingReason
                                ? [
                                    {
                                      label: 'Причина закрытия',
                                      value: closingReason,
                                    },
                                  ]
                                : []),
                              { label: 'Ответственный', value: responsible },
                            ]}
                            meta={source}
                          >
                            {client}
                          </OfficeRecordCard>
                        ),
                      };
                    }
                  )}
                />
              ) : (
                <Empty>
                  {hasFilters ? (
                    <>
                      По этим условиям ничего не найдено.{' '}
                      <Link
                        className="office-text-link"
                        href={officeHref(path, { view, back: clientBack })}
                      >
                        Сбросить поиск и фильтры
                      </Link>
                    </>
                  ) : view ? (
                    'В этой очереди пока нет заявок.'
                  ) : (
                    'Заявок пока нет. Добавьте обращение, полученное по телефону или в мессенджере.'
                  )}
                </Empty>
              )}
            </OfficeResults>
          )}
        </AsyncRegion>
      </section>
    </>
  );
}

export function OfficeNewRequest({
  back,
  clientId,
  admin,
}: {
  back: string;
  clientId?: number;
  admin: boolean;
}) {
  const context = Promise.all([
    getCurrentConsentDocument(),
    requestTopics(),
    clientId ? manualRequestClient(clientId) : null,
  ]);
  const origin = back.split(/[?#]/u, 1)[0];
  return (
    <>
      <Heading
        title="Новая заявка"
        back={{
          href: back,
          label:
            origin === '/admin'
              ? 'К сводке за сегодня'
              : origin === '/admin/requests'
                ? 'К заявкам'
                : 'К клиенту',
        }}
        description="Зарегистрируйте обращение, которое получили по телефону или в мессенджере."
      />
      <Panel title="Клиент" className="office-form-panel">
        <AsyncRegion
          value={context}
          fallback={
            <div className="office-request-form-placeholder" aria-hidden="true">
              <div className="office-grid office-grid-two">
                {[
                  'Имя клиента',
                  'Телефон',
                  'Источник обращения',
                  'Тема',
                  'Населённый пункт',
                  'Адрес объекта',
                ].map((label) => (
                  <FieldSkeleton key={label} label={label} />
                ))}
              </div>
              <p className="office-muted">Проверка открытых заявок</p>
              <FieldSkeleton label="Комментарий клиента" multiline />
              <FieldSkeleton label="Когда клиент подтвердил согласие, МСК" />
              <FieldSkeleton label="Как клиент подтвердил согласие" multiline />
            </div>
          }
        >
          {([consent, topics, client]) => (
            <>
              {clientId && !client && (
                <p role="alert" className="action-alert">
                  Клиент не найден. Проверьте профиль или введите данные
                  вручную.
                </p>
              )}
              <OfficeForm
                key={clientId}
                action={createManualRequest}
                submit="Создать заявку"
                pendingLabel="Создаём заявку…"
                protectChanges
                submitDisabled={!consent}
              >
                <Hidden
                  fields={{
                    operation: 'manualRequest',
                    key: randomUUID(),
                    back,
                    consentVersionId: consent?.id,
                  }}
                />
                <ManualRequestFields
                  client={client}
                  topicOptions={[
                    blank,
                    ...topics.map(({ id, name }) => ({
                      value: id,
                      label: name,
                    })),
                  ]}
                />
                <Field
                  name="text"
                  label="Комментарий клиента"
                  type="textarea"
                  maxLength={255}
                  hint="До 255 символов."
                />
                <h2 className={manualStyles.section}>Подтверждение клиента</h2>
                {consent && (
                  <Link
                    href="/consent"
                    target="_blank"
                    rel="noreferrer"
                    className="office-text-link"
                  >
                    Действующее согласие №{consent.id} (новая вкладка)
                  </Link>
                )}
                <OfficeDateField
                  name="consentAt"
                  label="Когда клиент подтвердил согласие, МСК"
                  withTime
                  required
                />
                <Field
                  name="evidence"
                  label="Как клиент подтвердил согласие"
                  type="textarea"
                  required
                  maxLength={500}
                  hint="Зафиксируйте ответ клиента в исходном канале. До 500 символов."
                />
                <Link href={back} className="office-text-link">
                  Отменить
                </Link>
                {!consent && (
                  <p role="alert" className="action-alert">
                    Создать заявку нельзя: нет опубликованного согласия.{' '}
                    {admin ? (
                      <Link
                        href="/admin/documents/consent"
                        target="_blank"
                        rel="noreferrer"
                      >
                        Опубликуйте редакцию в документах (новая вкладка).
                      </Link>
                    ) : (
                      'Попросите администратора опубликовать редакцию.'
                    )}
                  </p>
                )}
              </OfficeForm>
            </>
          )}
        </AsyncRegion>
      </Panel>
    </>
  );
}
