import { isClosedRequest } from '@/modules/requests/domain/request-status';
import { OfficeListCount } from '../OfficeListCount';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { FieldSkeleton } from '@/shared/presentation/components/DataSkeleton';
import { TableSkeleton } from '../office-ui';
import {
  OfficeFilterBar,
  OfficeFilterOption,
  officeFilterPeriod,
  recentFirstSort,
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
} from '../../../domain/office-request';
import { requestLabels, sources } from '../labels';
import { requestList } from '../../../infra/office/requests.queries';
import {
  requestTopics,
  staffDirectory,
} from '../../../infra/office/lookups.queries';
import { type Search } from '@/modules/service-account/domain/office-search';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import { OfficeForm } from '../OfficeForm';
import { createManualRequest } from './request-actions';
import { OfficeRequestSource } from './OfficeRequestSource';
import {
  DataTable,
  Empty,
  Heading,
  officeHref,
  Panel,
  Status,
  when,
  OfficePagination,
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

  const search = normalizeRequestQueueFilters(input);
  const listPromise = requestList(search, actorId);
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
  return (
    <>
      <Heading
        title="Заявки"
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
        compact
        sort={
          view === 'overdue'
            ? [
                { value: '', label: 'По сроку контакта' },
                { value: 'newest', label: 'Сначала новые' },
                ...recentFirstSort.slice(1),
              ]
            : recentFirstSort
        }
        reset={{ view }}
        hidden={
          <Hidden
            fields={{
              view,
            }}
          />
        }
        filters={[
          { name: 'q', label: 'Поиск' },
          {
            name: 'status',
            label: 'Статус',
            advanced: true,
            value:
              search.status === 'open'
                ? 'Открытые'
                : requestLabels[search.status as keyof typeof requestLabels],
          },
          {
            name: 'assignee',
            label: 'Ответственный',
            advanced: true,
            value: search.assignee && (
              <OfficeFilterOption id={search.assignee} options={staffPromise} />
            ),
          },
          {
            name: 'topic',
            label: 'Тема',
            advanced: true,
            value: search.topic && (
              <OfficeFilterOption id={search.topic} options={topicsPromise} />
            ),
          },
          {
            name: 'source',
            label: 'Источник',
            advanced: true,
            value: allSources.find(({ value }) => value === search.source)
              ?.label,
          },
          {
            name: 'from',
            related: ['to'],
            label: 'Период поступления',
            advanced: true,
            value: officeFilterPeriod(search.from, search.to),
          },
          {
            name: 'closedFrom',
            related: ['closedTo'],
            label: 'Период закрытия',
            advanced: true,
            value: officeFilterPeriod(search.closedFrom, search.closedTo),
          },
          {
            name: 'reason',
            label: 'Причина закрытия',
            advanced: true,
            value: closeReasons[search.reason as keyof typeof closeReasons],
          },
        ]}
        openAdvanced={Boolean(dateError)}
        advanced={
          <>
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
                resetKey={JSON.stringify(search)}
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
              resetKey={JSON.stringify(search)}
              fallback={
                <FieldSkeleton label="Тема" name="topic" value={search.topic} />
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
              error={dateError?.field === 'to' ? dateError.message : undefined}
            />
            {!openQueue && (
              <>
                <OfficeDateField
                  name="closedFrom"
                  label="Закрыта с"
                  initial={search.closedFrom}
                />
                <OfficeDateField
                  name="closedTo"
                  label="Закрыта по"
                  initial={search.closedTo}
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
              </>
            )}
          </>
        }
      >
        <OfficeSearchField
          name="q"
          label="Поиск заявки"
          placeholder="Номер, телефон или адрес"
          initial={search.q}
        />
      </OfficeFilterBar>
      <Panel
        title="Заявки"
        count={
          <OfficeListCount
            value={listPromise}
            resetKey={JSON.stringify(search)}
          />
        }
      >
        <AsyncRegion
          value={listPromise}
          resetKey={JSON.stringify(search)}
          fallback={<TableSkeleton columns={requestColumns} />}
        >
          {(list) => (
            <>
              {list.rows.length ? (
                <DataTable
                  columns={requestColumns}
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
              <OfficePagination
                path="/admin/requests"
                search={search}
                pagination={list}
              />
            </>
          )}
        </AsyncRegion>
      </Panel>
    </>
  );
}

export function OfficeNewRequest() {
  const topicsPromise = requestTopics();
  const consentPromise = getCurrentConsentDocument();
  return (
    <>
      <Heading
        title="Новая заявка"
        back={{ href: '/admin/requests', label: 'К заявкам' }}
        description="Зарегистрируйте обращение, которое получили по телефону или в мессенджере."
      />
      <Panel title="Обращение клиента" className="office-form-panel">
        <AsyncRegion
          value={consentPromise}
          fallback={
            <div className="office-grid office-grid-two">
              {[
                'Имя клиента',
                'Телефон',
                'Источник обращения',
                'Тема',
                'Населённый пункт',
                'Адрес объекта',
                'Комментарий клиента',
                'Когда клиент подтвердил согласие, МСК',
                'Как клиент подтвердил согласие',
              ].map((label) => (
                <FieldSkeleton key={label} label={label} />
              ))}
            </div>
          }
        >
          {(consent) => (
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
                <div className="office-grid office-grid-two">
                  <Field
                    name="name"
                    label="Имя клиента"
                    required
                    maxLength={100}
                  />
                  <Field
                    name="phone"
                    label="Телефон"
                    type="tel"
                    required
                    maxLength={30}
                  />
                  <OfficeRequestSource />
                  <AsyncRegion
                    value={topicsPromise}
                    fallback={<FieldSkeleton label="Тема" name="topicId" />}
                  >
                    {(topics) => (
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
                    )}
                  </AsyncRegion>
                  <Field
                    name="locality"
                    label="Населённый пункт"
                    required
                    maxLength={50}
                  />
                  <Field name="address" label="Адрес объекта" maxLength={255} />
                </div>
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
