import {
  OfficeResults,
  officeResultsId,
  officeResultsKey,
} from '../OfficeResults';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import styles from './audit.module.css';
import {
  OfficeFilterBar,
  OfficeFilterGroup,
  officeFilterPeriod,
  recentFirstSort,
} from '../OfficeFilterBar';
import { OfficeSearchField } from '../OfficeSearchField';
import Link from 'next/link';
import { auditRows } from '../../../infra/office/audit.queries';
import {
  integer,
  officeReturnHref,
  type Search,
} from '@/shared/domain/office-search';
import { officeClientPath } from '../../../domain/office-request';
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
import { Empty, Heading, officeHref, Panel, when } from '../office-ui';

const path = '/admin/audit';
type AuditList = Awaited<ReturnType<typeof auditRows>>;

export function OfficeAudit({ search: params }: { search: Search }) {
  const eventId = integer(params.eventId);
  const listBack = officeReturnHref(params.back, [path]);
  const search: Search = eventId ? { eventId: String(eventId) } : params;

  const dateError = officeDateRangeError(
    search.from,
    search.to,
    parseOfficeDate(search.from),
    parseOfficeDate(search.to)
  );
  const listPromise = dateError ? Promise.resolve(null) : auditRows(search);
  const back = officeReturnHref(search.back, [
    officeClientPath,
    /^\/admin\/(?:requests|catalog)\/[1-9]\d*$/u,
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
        back={
          eventId
            ? { href: listBack ?? path, label: 'К журналу' }
            : back
              ? { href: back, label: 'К карточке' }
              : undefined
        }
      />
      {!eventId && (
        <>
          <OfficeFilterBar
            action={path}
            label="Поиск и фильтры журнала"
            search={search}
            searchField={
              <OfficeSearchField
                name="q"
                label="Автор или № объекта"
                placeholder="Имя, почта автора или № объекта"
                initial={search.q}
              />
            }
            sort={recentFirstSort}
            reset={{ back }}
            context={{ back }}
            filters={[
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
                  auditEntities[
                    search.auditEntity as keyof typeof auditEntities
                  ],
              },
              {
                name: 'operation',
                label: 'Действие',
                value:
                  auditOperations[
                    search.operation as keyof typeof auditOperations
                  ]?.label,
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
                      dateError?.field === 'from'
                        ? dateError.message
                        : undefined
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
                      ...Object.entries(auditEntities).map(
                        ([value, label]) => ({
                          value,
                          label,
                        })
                      ),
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
          <form className={styles.lookup} action={path} method="get">
            <label>
              Точный № события
              <input
                name="eventId"
                type="number"
                inputMode="numeric"
                min="1"
                max="2147483647"
                required
              />
            </label>
            <input
              type="hidden"
              name="back"
              value={officeHref(path, { ...search, back })}
            />
            <button type="submit">Открыть событие</button>
          </form>
        </>
      )}
      {!dateError && (
        <Panel
          title={eventId ? `Событие №${eventId}` : 'Изменения'}
          id={officeResultsId}
          className="office-wide-list"
        >
          <AsyncRegion
            value={listPromise}
            resetKey={officeResultsKey(search)}
            fallback={<p>Загружаем изменения…</p>}
          >
            {(list) => {
              if (!list) return null;
              if (eventId)
                return list.rows.length ? (
                  <AuditEntries
                    key={eventId}
                    list={list}
                    listHref={listBack ?? officeHref(path, search)}
                    direct
                  />
                ) : (
                  <Empty>Событие №{eventId} не найдено. Проверьте номер.</Empty>
                );
              const listHref = officeHref('/admin/audit', {
                ...search,
                back,
                page: list.page > 1 ? String(list.page) : undefined,
              });
              return (
                <OfficeResults
                  path="/admin/audit"
                  search={search}
                  pagination={list}
                >
                  {list.rows.length ? (
                    <AuditEntries list={list} listHref={listHref} />
                  ) : (
                    <Empty>
                      {filtered
                        ? 'Изменений с такими условиями нет. Измените фильтры или сбросьте их.'
                        : 'В журнале ещё нет изменений.'}
                    </Empty>
                  )}
                </OfficeResults>
              );
            }}
          </AsyncRegion>
        </Panel>
      )}
    </>
  );
}

function AuditEntries({
  list,
  listHref,
  direct = false,
}: {
  list: AuditList;
  listHref: string;
  direct?: boolean;
}) {
  return (
    <div className={styles.entries}>
      {list.rows.map(({ entry, actor }) => {
        const { id, operation, createdAt, change } = entry;
        const back = direct ? listHref : `${listHref}#audit-${id}`;
        const title =
          operation === 'assign' &&
          (change.to === null ||
            (typeof change.to === 'object' &&
              change.to &&
              'assigneeId' in change.to &&
              change.to.assigneeId === null))
            ? 'Снят ответственный'
            : (auditOperations[operation]?.label ?? 'Другое изменение');
        return (
          <details
            key={id}
            id={`audit-${id}`}
            className={styles.entry}
            open={direct}
          >
            <summary>
              <span>
                <strong>{title}</strong>
                <span className={styles.meta}>
                  {!direct && (
                    <Link
                      className="office-text-link"
                      href={officeHref(path, { eventId: String(id), back })}
                    >
                      Событие №{id}
                    </Link>
                  )}
                  <time dateTime={createdAt.toISOString()}>
                    {when.format(createdAt)} МСК
                  </time>
                </span>
              </span>
              <span>
                <small className={styles.label}>Объект</small>
                {auditTarget(
                  entry,
                  back,
                  list.available.has(id),
                  list.reviewRequestIds.get(entry.targetId.toLowerCase())
                )}
              </span>
              <span>
                <small className={styles.label}>Автор</small>
                {actor ? (
                  <>
                    {actor.name ?? actor.email} (№{actor.id})
                    {actor.name && <small>{actor.email}</small>}
                  </>
                ) : operation === 'grantReviewConsent' ||
                  operation === 'revokeReviewConsent' ? (
                  'Автор отзыва'
                ) : (
                  'Не указан'
                )}
              </span>
              <span className={styles.toggle}>
                <span>Подробности</span>
                <span>Свернуть</span>
                <span className="sr-only"> события №{id}</span>
              </span>
            </summary>
            <OfficeAuditDetails
              change={change}
              operation={operation}
              names={list.names}
            />
            {list.comparable.has(id) && (
              <Link
                className="office-text-link"
                href={officeHref(`/admin/documents/${change.kind}`, {
                  from: String(change.from),
                  to: String(change.to),
                  back,
                })}
              >
                Сравнить редакции №{String(change.from)} и №{String(change.to)}
              </Link>
            )}
          </details>
        );
      })}
    </div>
  );
}

function auditTarget(
  entry: AuditList['rows'][number]['entry'],
  back: string,
  available: boolean,
  reviewRequestId: number | undefined
) {
  const { operation, targetId, change } = entry;
  const entity = auditOperations[operation]?.entity;
  let label = (entity ? auditEntities[entity] : 'Объект') + ' №' + targetId;
  let revision: string | undefined;
  const numericId = integer(targetId);
  let href: string | undefined;
  if (entity === 'product' && numericId && change.removedProduct !== true) {
    href = officeHref('/admin/catalog/' + numericId, { back });
  } else if (
    entity === 'document' &&
    numericId &&
    isLegalDocumentKind(change.kind)
  ) {
    label = legalDocuments[change.kind].title;
    revision = `Редакция №${targetId}`;
    if (operation !== 'deleteDocumentDraft')
      href = officeHref('/admin/documents/' + change.kind + '/' + numericId, {
        back,
      });
  } else if (entity === 'account' && numericId) {
    href = officeHref('/admin/access/' + numericId, { back }) + '#access-role';
  } else if (entity === 'review') {
    if (reviewRequestId === undefined) return 'Отзыв недоступен';
    label = `Отзыв по заявке №${reviewRequestId}`;
    const reviewId = encodeURIComponent(targetId.toLowerCase());
    href =
      officeHref('/admin/reviews/' + reviewId, { back }) +
      '#review-' +
      reviewId;
  } else if (entity === 'request' && numericId) {
    href = officeHref('/admin/requests/' + numericId, { back });
    if (operation === 'issueReviewInvite') href += '#review-invitation';
  }
  const target = revision ? (
    <span className="inline-meta">
      <span>{label}</span>
      <span>{revision}</span>
    </span>
  ) : (
    label
  );
  if (!href) return target;
  if (!available)
    return (
      <>
        {target}
        <small>Объект недоступен</small>
      </>
    );
  return (
    <Link
      className="office-text-link"
      href={href}
      title={
        operation === 'documentDraft' ? 'Открыть текущее состояние' : undefined
      }
    >
      {target}
    </Link>
  );
}
