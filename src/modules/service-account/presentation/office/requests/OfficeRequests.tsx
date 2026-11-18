import { OfficeFilterForm, OfficeFilterSubmit } from '../OfficeFilterForm';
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
import { officeAction } from '../office-actions';
import { OfficeRequestSource } from './OfficeRequestSource';
import {
  DataTable,
  Disclosure,
  Empty,
  Heading,
  officeHref,
  Panel,
  Status,
  when,
  OfficePagination,
} from '../office-ui';
import { blank, sourceLabel, ContactDeadline } from './office-request-ui';

const allSources = Object.entries(sources).map(([value, label]) => ({
  value,
  label,
}));

export async function OfficeRequestList({
  search: input,
  actorId,
}: {
  search: Search;
  actorId: number;
}) {
  const search = normalizeRequestQueueFilters(input);
  const [list, staff, topics] = await Promise.all([
    requestList(search, actorId),
    staffDirectory(),
    requestTopics(),
  ]);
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
  const advancedCount = [
    search.topic,
    search.source,
    search.from,
    search.to,
  ].filter(Boolean).length;
  const hasClosedFilters = Boolean(
    search.closedFrom || search.closedTo || search.reason
  );
  const hasFilters =
    advancedCount > 0 ||
    hasClosedFilters ||
    Boolean(search.q || search.status || search.assignee);
  const href = officeHref('/admin/requests', search);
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
      <nav
        className="office-tabs office-request-tabs"
        aria-label="Очереди заявок"
      >
        {tabs.map(([key, label]) => (
          <Link
            key={key}
            aria-current={view === key ? 'page' : undefined}
            href={officeHref(
              '/admin/requests',
              normalizeRequestQueueFilters({
                ...search,
                view: key,
                page: undefined,
              })
            )}
          >
            {label}
          </Link>
        ))}
      </nav>
      <OfficeFilterForm
        className="office-panel office-request-filters"
        action="/admin/requests"
        key={href}
        aria-label="Фильтры заявок"
      >
        <Hidden
          fields={{
            view,
            reason: search.reason,
            closedFrom: search.closedFrom,
            closedTo: search.closedTo,
          }}
        />
        <div className="office-filters">
          <Field
            name="q"
            label="Поиск"
            type="search"
            placeholder="Номер, телефон или адрес…"
            initial={search.q}
            maxLength={100}
          />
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
                    (!openQueue || (key !== 'completed' && key !== 'cancelled'))
                )
                .map(([value, label]) => ({ value, label })),
            ]}
          />
          {view !== 'mine' && view !== 'unassigned' && (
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
          )}
        </div>
        <Disclosure
          title={
            advancedCount
              ? `Дополнительные фильтры (${advancedCount})`
              : 'Дополнительные фильтры'
          }
          open={advancedCount > 0}
        >
          <div className="office-filters">
            <Field
              name="topic"
              label="Тема"
              initial={search.topic}
              options={[
                { value: '', label: 'Все темы' },
                ...topics.map((item) => ({ value: item.id, label: item.name })),
              ]}
            />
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
            />
            <OfficeDateField name="to" label="По" initial={search.to} />
          </div>
        </Disclosure>
        <div className="action-row">
          <OfficeFilterSubmit pendingLabel="Ищем…">
            Найти заявки
          </OfficeFilterSubmit>
          {hasFilters && (
            <Link
              className="office-text-link"
              href={officeHref('/admin/requests', { view })}
            >
              Сбросить фильтры
            </Link>
          )}
        </div>
      </OfficeFilterForm>
      {(search.closedFrom || search.closedTo || search.reason) && (
        <div className="office-meta office-muted">
          {(search.closedFrom || search.closedTo) && (
            <span>
              Период закрытия: {search.closedFrom || 'с начала'} —{' '}
              {search.closedTo || 'по сегодня'}
            </span>
          )}
          {search.reason && (
            <span>
              Причина закрытия:{' '}
              {closeReasons[search.reason as keyof typeof closeReasons] ??
                search.reason}
            </span>
          )}
        </div>
      )}
      <Panel title="Заявки" count={list.total}>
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
                      {topic} №{request.id}
                    </Link>
                    <small>{request.name}</small>
                    {request.locality && <small>{request.locality}</small>}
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
          <p role="alert" className="action-alert">
            Создание заявки станет доступно после публикации согласия.
          </p>
        )}
        <OfficeForm
          action={officeAction}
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
            <Field name="name" label="Имя клиента" required maxLength={100} />
            <Field
              name="phone"
              label="Телефон"
              type="tel"
              required
              maxLength={30}
            />
            <OfficeRequestSource />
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
            Действующее согласие {consent ? `№${consent.id}` : 'недоступно'}{' '}
            (новая вкладка)
          </Link>
        </OfficeForm>
      </Panel>
    </>
  );
}
