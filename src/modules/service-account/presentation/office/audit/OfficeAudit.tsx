import { OfficeListCount } from '../OfficeListCount';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { TableSkeleton } from '../office-ui';
import {
  OfficeFilterBar,
  OfficeFilterGroup,
  officeFilterPeriod,
} from '../OfficeFilterBar';
import { OfficeSearchField } from '../OfficeSearchField';
import Link from 'next/link';
import { auditRows } from '../../../infra/office/audit.queries';
import {
  integer,
  officeClientPath,
  officeReturnHref,
  type Search,
} from '@/modules/service-account/domain/office-search';
import { auditEntities, auditOperations } from '../../../domain/office-audit';
import {
  isLegalDocumentKind,
  legalDocuments,
} from '@/modules/legal-documents/domain/legal-document-kind';
import { ActionField as Field } from '@/shared/presentation/components/forms/ActionForm';
import {
  officeDateRangeError,
  parseOfficeDate,
} from '../../../domain/office-date';
import { OfficeDateField } from '../OfficeDateField';
import { OfficeAuditDetails } from './OfficeAuditDetails';
import {
  DataTable,
  Empty,
  Heading,
  OfficePagination,
  officeHref,
  officeTableSort,
  Panel,
  when,
} from '../office-ui';

export function OfficeAudit({ search }: { search: Search }) {
  const auditColumns = ['Действие', 'Автор', 'Время', 'Объект', 'Подробности'];

  const path = '/admin/audit';
  const sorting = officeTableSort(path, search, [
    {
      column: 'Время',
      value: '',
      label: 'Сначала новые',
      direction: 'descending',
    },
    {
      column: 'Время',
      value: 'oldest',
      label: 'Сначала старые',
      direction: 'ascending',
    },
  ]);
  const table = {
    columns: auditColumns,
    columnWidths: [20, 20, 16, 19, 25],
    sortColumns: sorting.columns,
  };

  const dateError = officeDateRangeError(
    search.from,
    search.to,
    parseOfficeDate(search.from),
    parseOfficeDate(search.to)
  );
  const listPromise = dateError ? Promise.resolve(null) : auditRows(search);
  const back = officeReturnHref(search.back, [
    officeClientPath,
    /^\/admin\/(?:requests|catalog|equipment)\/[1-9]\d*$/u,
  ]);

  const filtered =
    search.q ||
    search.operation ||
    search.auditEntity ||
    search.objectId ||
    search.eventId ||
    search.from ||
    search.to;

  return (
    <>
      <Heading
        title="Журнал"
        description="Служебные изменения и их авторы."
        back={back ? { href: back, label: 'К карточке' } : undefined}
      />
      <OfficeFilterBar
        action={path}
        label="Поиск и фильтры журнала"
        search={search}
        searchField={
          <OfficeSearchField
            name="q"
            label="Автор или номер объекта"
            placeholder="Имя, почта или номер"
            initial={search.q}
          />
        }
        sort={sorting.options}
        sortInTable
        reset={{ back }}
        context={{ back, eventId: search.eventId }}
        filters={[
          { name: 'q', label: 'Поиск' },
          { name: 'eventId', label: 'Событие' },
          { name: 'objectId', label: 'Номер объекта' },
          {
            name: 'from',
            related: ['to'],
            label: 'Период',
            value: officeFilterPeriod(search.from, search.to),
          },
          {
            name: 'auditEntity',
            label: 'Тип объекта',
            value:
              auditEntities[search.auditEntity as keyof typeof auditEntities],
          },
          {
            name: 'operation',
            label: 'Действие',
            value:
              auditOperations[search.operation as keyof typeof auditOperations]
                ?.label,
          },
        ]}
        openAdvanced={Boolean(dateError)}
        advanced={
          <>
            <OfficeFilterGroup title="Период">
              <OfficeDateField
                name="from"
                label="Начало периода"
                initial={search.from ?? ''}
                error={
                  dateError?.field === 'from' ? dateError.message : undefined
                }
              />
              <OfficeDateField
                name="to"
                label="Конец периода"
                initial={search.to ?? ''}
                error={
                  dateError?.field === 'to' ? dateError.message : undefined
                }
              />
            </OfficeFilterGroup>
            <OfficeFilterGroup title="Событие">
              <Field
                name="auditEntity"
                label="Тип объекта"
                initial={search.auditEntity}
                options={[
                  { value: '', label: 'Все объекты' },
                  ...Object.entries(auditEntities).map(([value, label]) => ({
                    value,
                    label,
                  })),
                ]}
              />
              <Field
                name="operation"
                label="Действие"
                initial={search.operation}
                options={[
                  { value: '', label: 'Все действия' },
                  ...Object.entries(auditOperations).map(
                    ([value, { label }]) => ({
                      value,
                      label,
                    })
                  ),
                ]}
              />
              <OfficeSearchField
                name="objectId"
                label="Номер объекта"
                placeholder="Точный номер или идентификатор"
                initial={search.objectId}
              />
            </OfficeFilterGroup>
          </>
        }
      />
      {!dateError && (
        <Panel
          title="Изменения"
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
            fallback={<TableSkeleton {...table} />}
          >
            {(list) => {
              const rows = list?.rows ?? [];
              const listHref = officeHref('/admin/audit', {
                ...search,
                page: list && list.page > 1 ? String(list.page) : undefined,
              });
              return list ? (
                <>
                  {rows.length ? (
                    <DataTable
                      {...table}
                      rows={rows.map(({ entry, actor }) => ({
                        key: entry.id,
                        id: 'audit-' + entry.id,
                        cells: [
                          auditOperations[entry.operation]?.label ??
                            'Другое изменение',
                          actor ? (
                            <div key="actor">
                              {actor.name ?? actor.email}
                              <small>
                                {actor.name && actor.email
                                  ? actor.email + ' · '
                                  : ''}
                                №{actor.id}
                              </small>
                            </div>
                          ) : entry.operation === 'grantReviewConsent' ||
                            entry.operation === 'revokeReviewConsent' ? (
                            'Автор отзыва'
                          ) : (
                            'Автор не указан'
                          ),
                          <time
                            key="time"
                            dateTime={entry.createdAt.toISOString()}
                          >
                            {when.format(entry.createdAt)}
                          </time>,
                          auditTarget(entry, listHref + '#audit-' + entry.id),
                          <div key="details">
                            <OfficeAuditDetails
                              change={entry.change}
                              operation={entry.operation}
                            />
                            {!search.eventId && (
                              <Link
                                className="office-text-link"
                                href={officeHref('/admin/audit', {
                                  eventId: String(entry.id),
                                })}
                              >
                                Событие №{entry.id}
                              </Link>
                            )}
                          </div>,
                        ],
                      }))}
                    />
                  ) : (
                    <Empty>
                      {filtered
                        ? 'Изменений с такими условиями нет. Измените фильтры или сбросьте их.'
                        : 'В журнале ещё нет изменений.'}
                    </Empty>
                  )}
                  <OfficePagination
                    path="/admin/audit"
                    search={search}
                    pagination={list}
                  />
                </>
              ) : null;
            }}
          </AsyncRegion>
        </Panel>
      )}
    </>
  );
}

function auditTarget(
  entry: Awaited<ReturnType<typeof auditRows>>['rows'][number]['entry'],
  back: string
) {
  const { operation, targetId, change } = entry;
  const entity = auditOperations[operation]?.entity;
  let label = (entity ? auditEntities[entity] : 'Объект') + ' №' + targetId;
  const numericId = integer(targetId);
  let href: string | undefined;
  if (entity === 'product' && numericId && change.removedProduct !== true) {
    href = officeHref('/admin/catalog/' + numericId, { back });
  } else if (entity === 'equipment' && numericId) {
    href = officeHref('/admin/equipment/' + numericId, { back });
  } else if (
    entity === 'document' &&
    numericId &&
    isLegalDocumentKind(change.kind)
  ) {
    label = `${legalDocuments[change.kind].title} · редакция №${targetId}`;
    href = officeHref('/admin/documents/' + change.kind + '/' + numericId, {
      back,
    });
  } else if (entity === 'account' && numericId) {
    href = officeHref('/admin/access/' + numericId, { back }) + '#access-role';
  } else if (entity === 'review') {
    href =
      officeHref('/admin/reviews/' + encodeURIComponent(targetId), { back }) +
      '#review-' +
      encodeURIComponent(targetId);
  } else if (entity === 'visit' && numericId) {
    const value = change.to;
    const requestId =
      value && typeof value === 'object' && 'requestId' in value
        ? integer(String(value.requestId))
        : undefined;
    if (requestId)
      href =
        officeHref('/admin/requests/' + requestId, { back }) +
        '#visit-' +
        numericId;
  } else if (entity === 'request' && numericId) {
    href = officeHref('/admin/requests/' + numericId, { back });
    if (operation === 'issueReviewInvite') href += '#review-invitation';
  }
  return href ? <Link href={href}>{label}</Link> : label;
}
