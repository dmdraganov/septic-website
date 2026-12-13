import type { ReactNode } from 'react';
import { closeReasons } from '../../../domain/office-request';
import { officeRoleLabels, requestLabels, sources } from '../labels';
import { money, OfficeDate, when } from '../office-ui';
import styles from './audit.module.css';
import { OfficeSummary } from '../OfficeSummary';

const labels: Record<string, string> = {
  assigneeId: 'Ответственный',
  nextContactAt: 'Следующий контакт',
  status: 'Статус',
  requestId: 'Заявка',
  userId: 'Аккаунт',
  productId: 'Модель',
  address: 'Адрес',
  locality: 'Населённый пункт',
  outcome: 'Итог обращения',
  performedOn: 'Дата работ',
  closeReason: 'Причина закрытия',
  clientClosureNote: 'Пояснение для клиента',
  closedAt: 'Дата закрытия',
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
  linkAccount: 'Аккаунт клиента',
  issueReviewInvite: 'Приглашение',
  revokeReviewInvite: 'Приглашение',
  recordReviewPublicationConditions: 'Условия публикации',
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
    const statuses: Record<string, string> = {
      ...requestLabels,
      accepted: 'Одобрен',
      rejected: 'Отклонён',
    };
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
  return String(value);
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

const count = new Intl.NumberFormat('ru-RU');

export function OfficeAuditDetails({
  change,
  operation,
  names,
}: {
  change: unknown;
  operation: string;
  names: ReadonlyMap<number, string | null>;
}) {
  const values = record(change) ?? {};
  function display(key: string, value: unknown) {
    if (key !== 'assigneeId' && key !== 'assign')
      return labelValue(key, value, operation);
    if (value == null) return 'Не назначен';
    const name = names.get(Number(value))?.trim();
    return name ? (
      <>
        {name} (№{String(value)}) <small>Текущее имя</small>
      </>
    ) : (
      `№${String(value)}`
    );
  }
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
  const changes: [string, ReactNode, ReactNode][] = [];
  if (operation === 'documentDraft') {
    changes.push([
      'Объём текста, символов',
      typeof values.fromLength === 'number'
        ? count.format(values.fromLength)
        : 'Черновика не было',
      typeof values.toLength === 'number'
        ? count.format(values.toLength)
        : 'Не указано',
    ]);
  } else if (
    operation === 'restoreDocument' ||
    operation === 'publishDocument'
  ) {
    changes.push([
      'Редакция',
      `${operation === 'restoreDocument' ? 'Источник' : 'Черновик'} №${values.from}`,
      `Публикация №${values.to}`,
    ]);
  } else if (scalar) {
    changes.push([
      scalarLabels[operation] ?? 'Значение',
      display(operation, values.from),
      display(operation, values.to),
    ]);
  }
  for (const key of fields)
    changes.push([
      labels[key],
      display(key, before?.[key]),
      display(key, after?.[key]),
    ]);
  for (const { index, oldImage, newImage } of gallery)
    changes.push([
      `Фото ${index + 1}`,
      galleryLabel(oldImage),
      galleryLabel(newImage),
    ]);
  return (
    <div className={styles.details}>
      {changes.length > 0 && (
        <dl className={styles.changes}>
          <div aria-hidden="true" className={styles.columns}>
            <dt>Поле</dt>
            <dd>Было</dd>
            <dd>Стало</dd>
          </div>
          {changes.map(([field, from, to]) => (
            <div key={field}>
              <dt>{field}</dt>
              <dd>
                <span>Было</span>
                {from}
              </dd>
              <dd>
                <span>Стало</span>
                {to}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {operation === 'documentDraft' && (
        <p>
          Здесь показан объём текста на момент сохранения. Сравнение текстов
          черновика недоступно.
        </p>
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
      <details>
        <OfficeSummary>Служебные данные</OfficeSummary>
        <pre className="office-audit-data">
          {JSON.stringify(change, null, 2)}
        </pre>
      </details>
    </div>
  );
}
