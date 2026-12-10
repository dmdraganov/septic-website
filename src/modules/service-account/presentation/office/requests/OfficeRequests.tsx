import { isClosedRequest } from '@/modules/requests/domain/request-status';
import { REQUEST_TOPICS } from '@/modules/requests/domain/request-topic';
import { notFound } from 'next/navigation';
import {
  OfficeResults,
  officeResultsId,
  officeResultsKey,
} from '../OfficeResults';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { FieldSkeleton } from '@/shared/presentation/components/DataSkeleton';
import { formatPhoneInput } from '@/shared/presentation/lib/phone-input';
import { TableSkeleton } from '../office-ui';
import {
  OfficeFilterBar,
  OfficeFilterGroup,
  OfficeFilterOption,
  officeFilterPeriod,
} from '../OfficeFilterBar';
import { OfficeSearchField } from '../OfficeSearchField';
import {
  dayStart,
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
} from '../../../domain/office-request';
import { requestLabels, sources } from '../labels';
import { requestList } from '../../../infra/office/requests.queries';
import { equipmentOverview } from '../../../infra/office/equipment.queries';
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
import {
  createManualRequest,
  findManualRequestMatches,
} from './request-actions';
import { ManualRequestFields } from './ManualRequestFields';
import {
  calendarDate,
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

export function OfficeRequestList({
  search: input,
  actorId,
}: {
  search: Search;
  actorId: number;
}) {
  const requestColumns = [
    'Заявка',
    'Поступила',
    'Статус',
    'Ответственный',
    'Следующий контакт',
  ];

  const search = normalizeRequestQueueFilters(
    input.visitDay ? { ...input, status: 'open' } : input
  );
  const listPromise = requestList(search, actorId);
  const resetKey = officeResultsKey(search);
  const staffPromise = staffDirectory();
  const topicsPromise = requestTopics();
  const view = search.view ?? '';
  const openQueue = isOpenRequestQueue(view);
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
  const path = '/admin/requests';
  const href = officeHref(path, search);
  const overdueQueue = view === 'overdue';
  const sorting = officeTableSort(
    path,
    search,
    overdueQueue
      ? [
          {
            column: 'Следующий контакт',
            value: '',
            label: 'По ближайшему сроку',
            direction: 'ascending',
          },
          {
            column: 'Следующий контакт',
            value: 'contact-desc',
            label: 'По самому позднему сроку',
            direction: 'descending',
          },
          {
            column: 'Поступила',
            value: 'newest',
            label: 'Сначала новые',
            direction: 'descending',
          },
          {
            column: 'Поступила',
            value: 'oldest',
            label: 'Сначала старые',
            direction: 'ascending',
          },
        ]
      : [
          {
            column: 'Поступила',
            value: '',
            label: 'Сначала новые',
            direction: 'descending',
          },
          {
            column: 'Поступила',
            value: 'oldest',
            label: 'Сначала старые',
            direction: 'ascending',
          },
        ]
  );
  const table = {
    columns: requestColumns,
    columnWidths: [28, 16, 16, 18, 22],
    sortColumns: sorting.columns,
  };
  const visitDay = parseOfficeDate(search.visitDay);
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
        description={
          visitDay
            ? 'Выберите заявку для выезда ' +
              calendarDate.format(dayStart(visitDay))
            : clientBack && search.assignee
              ? 'Открытые заявки сотрудника'
              : undefined
        }
        back={
          visitDay
            ? {
                href: officeHref('/admin/visits', {
                  from: visitDay,
                  to: visitDay,
                }),
                label: 'К календарю',
              }
            : clientBack
              ? {
                  href: clientBack,
                  label: clientBack.startsWith('/admin/access/')
                    ? 'К роли сотрудника'
                    : 'К клиентам',
                }
              : undefined
        }
        action={
          !visitDay && (
            <Link className="action-button" href="/admin/requests/new">
              <ClipboardPlus size={19} aria-hidden />
              Новая заявка
            </Link>
          )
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
            placeholder="Номер, телефон или адрес"
            initial={search.q}
          />
        }
        sort={sorting.options}
        sortInTable
        reset={{ view, visitDay, back: clientBack }}
        context={{ view, visitDay, back: clientBack }}
        filters={[
          { name: 'q', label: 'Поиск' },
          {
            name: 'status',
            label: 'Статус',
            value:
              search.status === 'open'
                ? 'Открытые'
                : requestLabels[search.status as keyof typeof requestLabels],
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
                  ...(openQueue ? [] : [{ value: 'open', label: 'Открытые' }]),
                  ...Object.entries(requestLabels)
                    .filter(
                      ([key]) =>
                        key !== 'scheduled' &&
                        (!openQueue || !isClosedRequest(key))
                    )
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
      <Panel title="Заявки" id={officeResultsId}>
        <AsyncRegion
          value={listPromise}
          resetKey={resetKey}
          fallback={<TableSkeleton {...table} leadingDetails={2} />}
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
                        <>
                          <Link
                            className="office-record-link"
                            href={
                              officeHref('/admin/requests/' + request.id, {
                                back: visitDay
                                  ? officeHref('/admin/visits', {
                                      from: visitDay,
                                      to: visitDay,
                                    })
                                  : href,
                                visitDay,
                                focus: visitDay ? 'schedule' : undefined,
                              }) + (visitDay ? '#request-schedule' : '')
                            }
                          >
                            {topic} №{request.id}
                          </Link>
                          <small>{request.name}</small>
                          {request.locality && (
                            <small>{request.locality}</small>
                          )}
                        </>,
                        <>
                          <time dateTime={request.createdAt.toISOString()}>
                            {when.format(request.createdAt)}
                          </time>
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

export function OfficeNewRequest({
  installationId,
}: {
  installationId?: number;
}) {
  const context = Promise.all([
    getCurrentConsentDocument(),
    requestTopics(),
    installationId
      ? equipmentOverview(installationId).then((row) => {
          if (!row) notFound();
          return row;
        })
      : null,
  ]).then(async ([consent, topics, installation]) => {
    const initial = {
      name: installation?.customer ?? '',
      phone: formatPhoneInput(installation?.phone ?? null),
      topicId: installation
        ? String(
            topics.find(({ code }) => code === REQUEST_TOPICS.maintenance)
              ?.id ?? ''
          )
        : '',
      locality: installation?.equipment.locality ?? '',
      address: installation?.equipment.address ?? '',
    };
    const initialResult =
      installation && initial.phone && initial.topicId
        ? await findManualRequestMatches({
            ...initial,
            equipmentId: installation.equipment.id,
          })
        : { matches: [] };
    return { consent, topics, installation, initial, initialResult };
  });
  return (
    <>
      <Heading
        title={installationId ? 'Заявка на обслуживание' : 'Новая заявка'}
        back={
          installationId
            ? {
                href: '/admin/equipment/' + installationId,
                label: 'К установке',
              }
            : { href: '/admin/requests', label: 'К заявкам' }
        }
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
          {({ consent, topics, installation, initial, initialResult }) => (
            <>
              {installation && !formatPhoneInput(installation.phone) && (
                <p className="office-muted">
                  Чтобы создать заявку на обслуживание, сначала сохраните
                  телефон в карточке установки.
                </p>
              )}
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
                submitDisabled={
                  !consent ||
                  Boolean(installation && !formatPhoneInput(installation.phone))
                }
              >
                <Hidden
                  fields={{
                    operation: 'manualRequest',
                    key: randomUUID(),
                    consentVersionId: consent?.id,
                    equipmentId: installation?.equipment.id,
                  }}
                />
                <ManualRequestFields
                  initial={initial}
                  initialResult={initialResult}
                  equipmentId={installation?.equipment.id}
                  topicOptions={[
                    blank,
                    ...topics
                      .filter(
                        ({ code }) =>
                          !installation || code === REQUEST_TOPICS.maintenance
                      )
                      .map(({ id, name }) => ({ value: id, label: name })),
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
