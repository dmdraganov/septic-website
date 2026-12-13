import { isClosedRequest } from '@/modules/requests/domain/request-status';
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
} from '../../../domain/office-request';
import { requestLabels, requestQueueLabels, sources } from '../labels';
import { requestList } from '../../../infra/office/requests.queries';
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
import {
  DataTable,
  Empty,
  Heading,
  officeHref,
  officeTableSort,
  Panel,
  Status,
  when,
  OfficeViewNav,
} from '../office-ui';
import { blank, sourceLabel, ContactDeadline } from './office-request-ui';

const allSources = Object.entries(sources).map(([value, label]) => ({
  value,
  label,
}));
const statusLabels = {
  open: 'Открытые',
  closed: 'Закрытые',
  ...requestLabels,
};
const contactToday = 'Контакт сегодня';

export function OfficeRequestList({
  search: input,
  actorId,
}: {
  search: Search;
  actorId: number;
}) {
  const search = normalizeRequestQueueFilters(input);
  const listPromise = requestList(search, actorId);
  const resetKey = officeResultsKey(search);
  const staffPromise = staffDirectory();
  const topicsPromise = requestTopics();
  const view = search.view ?? '';
  const openQueue = isOpenRequestQueue(view);
  const showClosure = showsRequestClosure(search);
  const tabs = [
    ['', 'Все заявки'],
    ['mine', 'Мои открытые'],
    ['unassigned', requestQueueLabels.unassigned],
    ['overdue', requestQueueLabels.overdue],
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
      column: 'Поступила',
      value: overdueQueue ? 'newest' : '',
      label: 'Сначала новые заявки',
      direction: 'descending',
    },
    {
      column: 'Поступила',
      value: 'oldest',
      label: 'Сначала старые заявки',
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
    columns: [
      'Заявка',
      'Клиент',
      'Телефон',
      'Адрес объекта',
      'Статус',
      showClosure ? 'Закрыта' : 'Следующий контакт',
      'Ответственный',
      'Источник',
      'Поступила',
      ...(showClosure ? ['Причина закрытия'] : []),
    ],
    secondaryColumns: [
      'Ответственный',
      'Источник',
      'Поступила',
      'Причина закрытия',
    ],
    sortColumns: sorting.columns,
  };
  const clientBack = officeReturnHref(search.back, [
    '/admin/clients',
    officeClientPath,
  ]);
  const hasFilters = Boolean(
    search.q ||
    search.status ||
    search.assignee ||
    search.topic ||
    search.source ||
    search.contactPeriod ||
    search.from ||
    search.to ||
    search.closedFrom ||
    search.closedTo ||
    search.reason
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
          <Link className="action-button" href="/admin/requests/new">
            <ClipboardPlus size={19} aria-hidden />
            Новая заявка
          </Link>
        }
      />
      <OfficeViewNav
        label="Очереди заявок"
        items={tabs.map(([key, label]) => ({
          href: officeHref(
            path,
            normalizeRequestQueueFilters({
              ...search,
              view: key,
              page: undefined,
            })
          ),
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
        sortInTable="wide"
        reset={{ view, back: clientBack }}
        context={{ view, back: clientBack }}
        filters={[
          { name: 'q', label: 'Поиск' },
          {
            name: 'status',
            label: 'Статус',
            value: statusLabels[search.status as keyof typeof statusLabels],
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
            value: contactToday,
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
              <Field
                name="status"
                label="Статус"
                initial={search.status}
                options={[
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
                <Field
                  name="reason"
                  label="Причина закрытия"
                  initial={search.reason}
                  options={[
                    { value: '', label: 'Любая причина' },
                    ...Object.entries(closeReasons).map(([value, label]) => ({
                      value,
                      label,
                    })),
                  ]}
                />
              </OfficeFilterGroup>
            )}
          </>
        }
      />
      <Panel title="Заявки" id={officeResultsId} className="office-wide-list">
        <AsyncRegion
          value={listPromise}
          resetKey={resetKey}
          fallback={<TableSkeleton {...table} />}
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
                    ({ request, topic, assignee, assigneeEmail }) => ({
                      key: request.id,
                      cells: [
                        <Link
                          key="request"
                          className="office-record-link"
                          href={officeHref('/admin/requests/' + request.id, {
                            back: href,
                          })}
                        >
                          {topic} №{request.id}
                        </Link>,
                        request.name.trim() || 'Не указан',
                        request.phone ? (
                          <a key="phone" href={'tel:' + request.phone}>
                            {request.phone}
                          </a>
                        ) : (
                          'Не указан'
                        ),
                        [request.locality?.trim(), request.address?.trim()]
                          .filter(Boolean)
                          .join(', ') || 'Не указан',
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
                        showClosure ? (
                          request.closedAt ? (
                            <time
                              key="closed"
                              dateTime={request.closedAt.toISOString()}
                            >
                              {when.format(request.closedAt)}
                            </time>
                          ) : (
                            '—'
                          )
                        ) : isClosedRequest(request.status) ? (
                          '—'
                        ) : (
                          <ContactDeadline
                            key="contact"
                            date={request.nextContactAt}
                            now={list.now}
                            active
                          />
                        ),
                        assignee ?? assigneeEmail ?? 'Не назначен',
                        sourceLabel(request.source),
                        <time
                          key="created"
                          dateTime={request.createdAt.toISOString()}
                        >
                          {when.format(request.createdAt)}
                        </time>,
                        ...(showClosure
                          ? [
                              closeReasons[
                                request.closeReason as keyof typeof closeReasons
                              ] ?? '—',
                            ]
                          : []),
                      ],
                    })
                  )}
                />
              ) : (
                <Empty>
                  {hasFilters
                    ? 'По этим фильтрам ничего не найдено. Измените условия поиска.'
                    : view
                      ? 'В этой очереди пока нет заявок.'
                      : 'Заявок пока нет. Добавьте обращение, полученное по телефону или в мессенджере.'}
                </Empty>
              )}
            </OfficeResults>
          )}
        </AsyncRegion>
      </Panel>
    </>
  );
}

export function OfficeNewRequest() {
  const context = Promise.all([getCurrentConsentDocument(), requestTopics()]);
  return (
    <>
      <Heading
        title="Новая заявка"
        back={{ href: '/admin/requests', label: 'К заявкам' }}
        description="Зарегистрируйте обращение, которое получили по телефону или в мессенджере."
      />
      <Panel title="Обращение клиента" className="office-form-panel">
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
          {([consent, topics]) => (
            <>
              {!consent && (
                <p role="alert" className="action-alert">
                  Создание заявки станет доступно после публикации согласия.
                </p>
              )}
              <OfficeForm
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
                    consentVersionId: consent?.id,
                  }}
                />
                <ManualRequestFields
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
                <Link
                  href="/consent"
                  target="_blank"
                  rel="noreferrer"
                  className="office-text-link"
                >
                  Действующее согласие{' '}
                  {consent ? `№${consent.id}` : 'недоступно'} (новая вкладка)
                </Link>
              </OfficeForm>
            </>
          )}
        </AsyncRegion>
      </Panel>
    </>
  );
}
