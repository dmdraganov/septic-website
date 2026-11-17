import { OfficeFilterForm } from '../OfficeFilterForm';
import Link from 'next/link';
import { auditRows } from '../../../infra/office/audit.queries';
import { type Search } from '@/modules/service-account/domain/office-search';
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

const auditLabels: Record<string, string> = {
  manualRequest: 'Создана заявка',
  assign: 'Назначен ответственный',
  scheduleVisit: 'Назначен или перенесён выезд',
  visitStatus: 'Изменён статус выезда',
  finish: 'Завершена заявка',
  close: 'Заявка закрыта без результата',
  correct: 'Исправлен итог',
  setService: 'Изменена дата обслуживания',
  linkEquipment: 'Привязана установка',
  linkAccount: 'Заявка привязана к аккаунту',
  issueClaim: 'Выдан код привязки',
  confirmClaim: 'Аккаунт привязан',
  unlink: 'Аккаунт отвязан',
  role: 'Изменена роль',
  crew: 'Изменена бригада',
  publishProduct: 'Опубликована модель',
  archiveProduct: 'Изменён статус модели',
  productDraft: 'Изменён черновик модели',
  deleteProductDraft: 'Удалён черновик модели',
  productGallery: 'Изменена галерея',
  documentDraft: 'Изменён черновик документа',
  editEquipment: 'Изменена установка',
  resolveServiceContact: 'Связались по обслуживанию',
  changeObject: 'Уточнён объект заявки',
  unlinkDuplicate: 'Снята связь заявок',
  reopen: 'Заявка возвращена в работу',
  publishDocument: 'Опубликован документ',
  restoreDocument: 'Восстановлена редакция',
  grantReviewConsent: 'Получено согласие автора',
  revokeReviewConsent: 'Автор отозвал согласие',
  issueReviewInvite: 'Выдано приглашение',
  revokeReviewInvite: 'Приглашение отозвано',
  publish: 'Отзыв опубликован',
  unpublish: 'Отзыв скрыт',
  accept: 'Отзыв одобрен',
  reject: 'Отзыв отклонён',
  duplicate: 'Заявки связаны',
  estimate: 'Обновлена смета',
  consentLink: 'Выдана ссылка автору отзыва',
};

export async function OfficeAudit({ search }: { search: Search }) {
  const dateError = officeDateRangeError(
    search.from,
    search.to,
    parseOfficeDate(search.from),
    parseOfficeDate(search.to)
  );
  const list = dateError ? null : await auditRows(search);
  const rows = list?.rows ?? [];
  const filtered = search.q || search.operation || search.from || search.to;
  return (
    <>
      <Heading title="Журнал" description="Служебные изменения и их авторы." />
      <OfficeFilterForm className="office-filters" action="/admin/audit">
        <Field
          name="q"
          type="search"
          label="Сотрудник или ID объекта"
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
          name="operation"
          label="Действие"
          initial={search.operation}
          options={[
            { value: '', label: 'Все действия' },
            ...Object.entries(auditLabels).map(([value, label]) => ({
              value,
              label,
            })),
          ]}
        />
        <button className="action-button action-secondary">Найти</button>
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
              columns={[
                'Действие',
                'Сотрудник',
                'Время',
                'Объект',
                'Подробности',
              ]}
              rows={rows.map(({ entry, actor }) => ({
                key: entry.id,
                cells: [
                  auditLabels[entry.operation] ?? entry.operation,
                  actor ?? 'Клиент или система',
                  <time key="time" dateTime={entry.createdAt.toISOString()}>
                    {when.format(entry.createdAt)}
                  </time>,
                  auditTarget(entry),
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
  entry: Awaited<ReturnType<typeof auditRows>>['rows'][number]['entry']
) {
  const { operation, targetId } = entry;
  const change = entry.change as Record<string, unknown>;
  let href: string | undefined;
  if (
    [
      'productDraft',
      'deleteProductDraft',
      'productGallery',
      'publishProduct',
      'archiveProduct',
    ].includes(operation) &&
    change.removedProduct !== true
  )
    href = '/admin/catalog/' + targetId;
  else if (
    ['setService', 'editEquipment', 'resolveServiceContact'].includes(operation)
  )
    href = '/admin/equipment/' + targetId;
  else if (
    ['documentDraft', 'publishDocument', 'restoreDocument'].includes(
      operation
    ) &&
    (change.kind === 'consent' || change.kind === 'privacy')
  )
    href = '/admin/documents/' + change.kind + '/' + targetId;
  else if (operation === 'role') href = '/admin/clients/' + targetId;
  else if (
    [
      'publish',
      'unpublish',
      'accept',
      'reject',
      'consentLink',
      'grantReviewConsent',
      'revokeReviewConsent',
    ].includes(operation)
  )
    href =
      officeHref('/admin/reviews', { review: targetId }) +
      '#review-' +
      targetId;
  else if (
    ['scheduleVisit', 'visitStatus'].includes(operation) &&
    change.to &&
    typeof change.to === 'object' &&
    'requestId' in change.to
  )
    href = '/admin/requests/' + String(change.to.requestId) + '#visits';
  else if (
    [
      'manualRequest',
      'assign',
      'finish',
      'close',
      'correct',
      'linkEquipment',
      'linkAccount',
      'issueClaim',
      'confirmClaim',
      'unlink',
      'duplicate',
      'estimate',
      'issueReviewInvite',
      'changeObject',
      'unlinkDuplicate',
      'reopen',
    ].includes(operation)
  )
    href = '/admin/requests/' + targetId;
  return href ? <Link href={href}>{targetId}</Link> : targetId;
}
