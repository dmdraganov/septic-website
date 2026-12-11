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
  revokedAt: 'Дата фиксации отзыва согласия',
  receivedOn: 'Дата поступления обращения',
  publicationHold: 'Ограничение автора',
  deletedAt: 'Дата архивирования',
  estimateEquipment: 'Оборудование',
  estimateInstallation: 'Монтаж',
  estimateExtras: 'Допработы',
  price: 'Цена',
  summary: 'Краткое описание',
  description: 'Описание',
  slug: 'Адрес модели',
  heightMm: 'Высота, мм',
  widthMm: 'Ширина, мм',
  lengthMm: 'Длина, мм',
  usersMin: 'Минимум пользователей',
  usersMax: 'Максимум пользователей',
  weightKg: 'Масса, кг',
  performanceM3PerDay: 'Производительность, м³/сутки',
  peakFlowL: 'Залповый сброс, л',
  energyConsumptionKwtPerDay: 'Энергопотребление, кВт·ч/сутки',
  depthInflowCm: 'Глубина подводящей трубы, см',
  dischargeType: 'Отвод воды',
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
  linkEquipmentAccount: 'Кабинет установки',
  issueReviewInvite: 'Приглашение',
  revokeReviewInvite: 'Приглашение',
  recordReviewPublicationConditions: 'Условия публикации',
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
      operation === 'scheduleVisit' ||
      operation === 'visitStatus' ||
      operation === 'editVisitDetails'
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
  if (key === 'archiveProduct')
    return value === 'archived' ? 'В архиве' : 'На сайте';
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
  if (typeof value === 'object') return 'См. служебные данные';
  const text = String(value);
  return text.length > 500 ? text.slice(0, 500) + '…' : text;
}

function galleryImages(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.map((image) => {
    const item = record(image);
    return {
      path: typeof item?.path === 'string' ? item.path : '',
      alt: typeof item?.alt === 'string' ? item.alt : '',
    };
  });
}

function galleryLabel(
  image: ReturnType<typeof galleryImages>[number] | undefined
) {
  if (!image) return 'Нет фотографии';
  return (
    <>
      {image.alt || 'Фото без описания'}
      {image.path && <small>{image.path.split('/').at(-1)}</small>}
    </>
  );
}

function DocumentAuditSummary({
  operation,
  values,
}: {
  operation: string;
  values: Record<string, unknown>;
}) {
  const count = new Intl.NumberFormat('ru-RU');
  return (
    <details className="office-audit-details">
      <summary>Посмотреть изменения</summary>
      {operation === 'documentDraft' ? (
        <dl className="office-audit-changes">
          <div>
            <dt>Объём текста в символах</dt>
            <dd>
              <span>Было</span>{' '}
              {typeof values.fromLength === 'number'
                ? count.format(values.fromLength)
                : 'Черновика не было'}
            </dd>
            <dd>
              <span>Стало</span>{' '}
              {typeof values.toLength === 'number'
                ? count.format(values.toLength)
                : 'Не указано'}
            </dd>
          </div>
        </dl>
      ) : (
        <p>
          {operation === 'restoreDocument'
            ? `Из редакции №${values.from} создана новая публикация №${values.to}.`
            : `Черновик №${values.from} стал опубликованной редакцией.`}
        </p>
      )}
    </details>
  );
}

export function OfficeAuditDetails({
  change,
  operation,
}: {
  change: unknown;
  operation: string;
}) {
  const values = record(change) ?? {};
  if (
    ['documentDraft', 'publishDocument', 'restoreDocument'].includes(operation)
  )
    return <DocumentAuditSummary operation={operation} values={values} />;
  const old = record(values.from);
  const next = record(values.to);
  const before = record(old?.data) ?? old;
  const after = record(next?.data) ?? next;
  const fields = Object.keys(labels).filter(
    (key) =>
      (Object.hasOwn(before ?? {}, key) || Object.hasOwn(after ?? {}, key)) &&
      before?.[key] !== after?.[key]
  );
  const scalar =
    !before &&
    !after &&
    operation !== 'productGallery' &&
    (Object.hasOwn(values, 'from') || Object.hasOwn(values, 'to'));
  const oldImages = galleryImages(
    operation === 'productGallery' ? values.from : old?.images
  );
  const newImages = galleryImages(
    operation === 'productGallery' ? values.to : next?.images
  );
  const gallery = Array.from(
    { length: Math.max(oldImages.length, newImages.length) },
    (_, index) => ({
      index,
      oldImage: oldImages[index],
      newImage: newImages[index],
    })
  ).filter(
    ({ oldImage, newImage }) =>
      oldImage?.path !== newImage?.path || oldImage?.alt !== newImage?.alt
  );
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
      {!!gallery.length && (
        <dl className="office-audit-changes">
          {gallery.map(({ index, oldImage, newImage }) => (
            <div key={index}>
              <dt>Фото {index + 1}</dt>
              <dd>
                <span>Было</span> {galleryLabel(oldImage)}
              </dd>
              <dd>
                <span>Стало</span> {galleryLabel(newImage)}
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
      {operation === 'role' &&
        typeof values.affectedAssignments === 'number' && (
          <p>Открытых заявок затронуто — {values.affectedAssignments}.</p>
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
