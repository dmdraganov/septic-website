import { closeReasons } from '../../../domain/office-request';
import {
  officeRoleLabels,
  requestLabels,
  sources,
  visitLabels,
} from '../labels';
import { money, OfficeDate, when } from '../office-ui';

const labels: Record<string, string> = {
  assigneeId: 'Ответственный',
  nextContactAt: 'Следующий контакт',
  status: 'Статус',
  startsAt: 'Начало выезда',
  endsAt: 'Окончание выезда',
  crewId: 'Бригада',
  requestId: 'Заявка',
  equipmentId: 'Установка',
  userId: 'Аккаунт',
  productId: 'Модель',
  contact: 'Контакт на объекте',
  contactPhone: 'Телефон',
  customerName: 'Клиент',
  address: 'Адрес',
  locality: 'Населённый пункт',
  outcome: 'Итог обращения',
  performedOn: 'Дата работ',
  closeReason: 'Причина закрытия',
  closedAt: 'Дата закрытия',
  installedOn: 'Дата установки',
  nextServiceOn: 'Дата обслуживания',
  serialNumber: 'Серийный номер',
  externalModel: 'Название модели',
  name: 'Название',
  active: 'Доступность',
  publishedAt: 'Дата публикации',
  deletedAt: 'Дата архивирования',
  estimateEquipment: 'Оборудование',
  estimateInstallation: 'Монтаж',
  estimateExtras: 'Допработы',
  price: 'Цена',
  source: 'Источник',
  consentDocumentId: 'Редакция согласия',
};

const scalarLabels: Record<string, string> = {
  role: 'Роль',
  assign: 'Ответственный',
  setService: 'Дата обслуживания',
  linkEquipment: 'Установка',
  linkAccount: 'Аккаунт клиента',
  duplicate: 'Связанная заявка',
  unlinkDuplicate: 'Связанная заявка',
  publishDocument: 'Редакция документа',
  restoreDocument: 'Редакция документа',
  issueReviewInvite: 'Приглашение',
  revokeReviewInvite: 'Приглашение',
  resolveServiceContact: 'Результат контакта',
};

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function labelValue(key: string, value: unknown, operation: string) {
  if (value == null || value === '') return 'Не указано';
  if (typeof value === 'boolean') return value ? 'Да' : 'Нет';
  if (key === 'role') return officeRoleLabels[String(value)] ?? String(value);
  if (key === 'status') {
    const statuses: Record<string, string> =
      operation === 'scheduleVisit' || operation === 'visitStatus'
        ? visitLabels
        : { ...requestLabels, accepted: 'Одобрен', rejected: 'Отклонён' };
    if (
      value === 'new' &&
      ['accept', 'reject', 'publish', 'unpublish'].includes(operation)
    )
      return 'На модерации';
    return statuses[String(value)] ?? String(value);
  }
  if (key === 'source')
    return sources[value as keyof typeof sources] ?? String(value);
  if (key === 'closeReason')
    return closeReasons[value as keyof typeof closeReasons] ?? String(value);
  if (
    (key === 'price' || key.startsWith('estimate')) &&
    Number.isFinite(Number(value))
  )
    return money.format(Number(value));
  if (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value))
  )
    return <OfficeDate day={value} />;
  if (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}T/.test(value) &&
    !Number.isNaN(Date.parse(value))
  )
    return <time dateTime={value}>{when.format(new Date(value))}</time>;
  if (typeof value === 'number' && key.endsWith('Id')) return '№' + value;
  return typeof value === 'object' ? 'См. служебные данные' : String(value);
}

export function OfficeAuditDetails({
  change,
  operation,
}: {
  change: unknown;
  operation: string;
}) {
  const values = record(change) ?? {};
  const before = record(values.from);
  const after = record(values.to);
  const fields = Object.keys(labels).filter(
    (key) =>
      (Object.hasOwn(before ?? {}, key) || Object.hasOwn(after ?? {}, key)) &&
      before?.[key] !== after?.[key]
  );
  const scalar =
    !before &&
    !after &&
    (Object.hasOwn(values, 'from') || Object.hasOwn(values, 'to'));
  const reason = typeof values.reason === 'string' ? values.reason : undefined;
  return (
    <details className="office-audit-details">
      <summary>Посмотреть изменения</summary>
      {!!fields.length && (
        <dl className="office-audit-changes">
          {fields.map((key) => (
            <div key={key}>
              <dt>{labels[key]}</dt>
              <dd>
                <span>Было</span> {labelValue(key, before?.[key], operation)}
              </dd>
              <dd>
                <span>Стало</span> {labelValue(key, after?.[key], operation)}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {scalar && (
        <dl className="office-audit-changes">
          <div>
            <dt>{scalarLabels[operation] ?? 'Значение'}</dt>
            <dd>
              <span>Было</span> {labelValue(operation, values.from, operation)}
            </dd>
            <dd>
              <span>Стало</span> {labelValue(operation, values.to, operation)}
            </dd>
          </div>
        </dl>
      )}
      {reason && (
        <p className="office-pre-wrap">
          <strong>Причина</strong> {reason}
        </p>
      )}
      <details className="office-audit-raw">
        <summary>Служебные данные</summary>
        <pre className="office-audit-data">
          {JSON.stringify(change, null, 2)}
        </pre>
      </details>
    </details>
  );
}
