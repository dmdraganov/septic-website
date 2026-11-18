import { OfficeFilterForm, OfficeFilterSubmit } from '../OfficeFilterForm';
import Link from 'next/link';
import { auditRows } from '../../../infra/office/audit.queries';
import {
  integer,
  type Search,
} from '@/modules/service-account/domain/office-search';
import { auditEntities, auditOperations } from '../../../domain/office-audit';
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
  Panel,
  when,
} from '../office-ui';

export async function OfficeAudit({ search }: { search: Search }) {
  const dateError = officeDateRangeError(
    search.from,
    search.to,
    parseOfficeDate(search.from),
    parseOfficeDate(search.to)
  );
  const list = dateError ? null : await auditRows(search);
  const rows = list?.rows ?? [];
  const filtered =
    search.q ||
    search.operation ||
    search.auditEntity ||
    search.from ||
    search.to;
  const listHref = officeHref('/admin/audit', {
    ...search,
    page: list && list.page > 1 ? String(list.page) : undefined,
  });
  return (
    <>
      <Heading title="Журнал" description="Служебные изменения и их авторы." />
      <OfficeFilterForm
        key={JSON.stringify(search)}
        className="office-filters"
        action="/admin/audit"
      >
        <Field
          name="q"
          type="search"
          label="Автор или номер объекта"
          placeholder="Имя, почта или номер…"
          initial={search.q}
          maxLength={100}
        />
        <OfficeDateField
          name="from"
          label="Начало периода"
          initial={search.from ?? ''}
          error={dateError?.field === 'from' ? dateError.message : undefined}
        />
        <OfficeDateField
          name="to"
          label="Конец периода"
          initial={search.to ?? ''}
          error={dateError?.field === 'to' ? dateError.message : undefined}
        />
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
            ...Object.entries(auditOperations).map(([value, { label }]) => ({
              value,
              label,
            })),
          ]}
        />
        <OfficeFilterSubmit pendingLabel="Ищем…">Найти</OfficeFilterSubmit>
        {filtered && (
          <Link className="office-text-link" href="/admin/audit">
            Сбросить
          </Link>
        )}
      </OfficeFilterForm>
      {list && (
        <Panel title="Изменения" count={list.total}>
          {rows.length ? (
            <DataTable
              columns={['Действие', 'Автор', 'Время', 'Объект', 'Подробности']}
              rows={rows.map(({ entry, actor }) => ({
                key: entry.id,
                id: 'audit-' + entry.id,
                cells: [
                  auditOperations[entry.operation]?.label ?? 'Другое изменение',
                  actor ? (
                    <div key="actor">
                      {actor.name ?? actor.email}
                      <small>
                        {actor.name && actor.email ? actor.email + ' · ' : ''}№
                        {actor.id}
                      </small>
                    </div>
                  ) : entry.operation === 'grantReviewConsent' ||
                    entry.operation === 'revokeReviewConsent' ? (
                    'Автор отзыва'
                  ) : (
                    'Автор не указан'
                  ),
                  <time key="time" dateTime={entry.createdAt.toISOString()}>
                    {when.format(entry.createdAt)}
                  </time>,
                  auditTarget(entry, listHref + '#audit-' + entry.id),
                  <OfficeAuditDetails
                    key="details"
                    change={entry.change}
                    operation={entry.operation}
                  />,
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
  const label = (entity ? auditEntities[entity] : 'Объект') + ' №' + targetId;
  const numericId = integer(targetId);
  let href: string | undefined;
  if (entity === 'product' && numericId && change.removedProduct !== true) {
    href = officeHref('/admin/catalog/' + numericId, { back });
  } else if (entity === 'equipment' && numericId) {
    href = officeHref('/admin/equipment/' + numericId, { back });
  } else if (
    entity === 'document' &&
    numericId &&
    (change.kind === 'consent' || change.kind === 'privacy')
  ) {
    href = officeHref('/admin/documents/' + change.kind + '/' + numericId, {
      back,
    });
  } else if (entity === 'account' && numericId) {
    href = officeHref('/admin/access/' + numericId, { back }) + '#access-role';
  } else if (entity === 'review') {
    href =
      officeHref('/admin/reviews', { review: targetId, back }) +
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
  } else if (entity === 'crew' && numericId) {
    href = '/admin/visits#crew-' + numericId;
  }
  return href ? <Link href={href}>{label}</Link> : label;
}
