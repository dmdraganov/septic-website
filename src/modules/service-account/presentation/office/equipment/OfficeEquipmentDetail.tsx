import { startResource } from '@/shared/infra/start-resource';
import type { ReactNode } from 'react';
import { LinesSkeleton } from '@/shared/presentation/components/DataSkeleton';
import { Skeleton } from '@/shared/presentation/components/Skeleton';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { FieldSkeleton } from '@/shared/presentation/components/DataSkeleton';
import { formatPhoneInput } from '@/shared/presentation/lib/phone-input';
import { randomUUID } from 'node:crypto';
import { OfficeDateField } from '../OfficeDateField';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { moscowDate } from '../../../domain/service-account';
import { addDays } from '../../../domain/office-date';
import {
  equipmentDetail,
  equipmentDetailResources,
} from '../../../infra/office/equipment.queries';
import { productOptions } from '../../../infra/office/lookups.queries';
import {
  officeClientPath,
  officeReturnHref,
  type Search,
} from '@/modules/service-account/domain/office-search';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import { OfficeForm } from '../OfficeForm';
import {
  clearServiceDate,
  resolveServiceContact,
  saveEquipment,
  setServiceDate,
} from './equipment-actions';
import {
  Disclosure,
  Empty,
  Heading,
  OfficeDate,
  officeHref,
  Panel,
  Status,
  calendarDate,
  when,
} from '../office-ui';
import { RequestContactTask as ContactTask } from '../requests/RequestContactTask';
import {
  EquipmentAccountField,
  EquipmentAccountForm,
  EquipmentModelFields,
} from './OfficeEquipmentFields';

type EquipmentDetailProps = { id: number; search: Search };

export function OfficeEquipmentDetail({ id, search }: EquipmentDetailProps) {
  const back =
    officeReturnHref(search.back, [
      '/admin/equipment',
      '/admin/notifications',
      '/admin/notifications/deliveries',
      '/admin/audit',
      officeClientPath,
      /^\/admin\/requests\/[1-9]\d*$/u,
    ]) ?? '/admin/equipment';
  const backSection = back.split('/')[2].split(/[?#]/u, 1)[0];
  const backLabels: Record<string, string> = {
    equipment: 'К установкам',
    notifications: 'К уведомлениям',
    audit: 'К журналу',
    clients: 'К клиенту',
    access: 'К аккаунту',
    requests: 'К заявке',
  };
  const view = getEquipmentDetailView(equipmentDetailResources(id), {
    id,
    search,
  });
  function region(
    render: (data: Awaited<typeof view>) => ReactNode,
    fallback: ReactNode,
    options?: { label: null; errorFallback: ReactNode }
  ) {
    return (
      <AsyncRegion value={view} fallback={fallback} {...options}>
        {render}
      </AsyncRegion>
    );
  }

  return (
    <>
      <Heading
        title={region(
          ({ product }) => product + ' №' + id,
          <Skeleton className="h-8 w-56" />,
          { label: null, errorFallback: 'Установка №' + id }
        )}
        description={region(
          ({ equipment }) => equipment.locality + ', ' + equipment.address,
          <Skeleton className="h-4 w-52" />,
          { label: null, errorFallback: null }
        )}
        back={{
          href: back,
          label: backLabels[backSection],
        }}
      />
      <Panel title="Следующее обслуживание" className="office-service-summary">
        {region(
          ({ equipment, serviceDay, overdue, tomorrow }) => (
            <>
              <dl className="office-definition">
                <div>
                  <dt>Статус</dt>
                  <dd>
                    <Status tone={overdue ? 'attention' : 'neutral'}>
                      {overdue
                        ? 'Просрочено'
                        : serviceDay
                          ? 'Запланировано'
                          : 'Дата не назначена'}
                    </Status>
                  </dd>
                </div>
                {serviceDay && (
                  <div>
                    <dt>Дата обслуживания</dt>
                    <dd>
                      <OfficeDate day={serviceDay} />
                    </dd>
                  </div>
                )}
              </dl>
              <Disclosure
                title={
                  serviceDay
                    ? 'Изменить дату обслуживания'
                    : 'Назначить обслуживание'
                }
              >
                <OfficeForm
                  action={setServiceDate}
                  submit="Сохранить дату"
                  protectChanges
                >
                  <Hidden
                    fields={{
                      operation: 'setService',
                      equipmentId: id,
                      revision: equipment.revision,
                    }}
                  />
                  <OfficeDateField
                    name="nextServiceOn"
                    label="Дата обслуживания"
                    initial={
                      serviceDay && serviceDay >= tomorrow
                        ? serviceDay
                        : undefined
                    }
                    min={tomorrow}
                    hint="Выберите дату начиная с завтрашнего дня по Москве."
                    required
                  />
                </OfficeForm>
              </Disclosure>
              {serviceDay && (
                <OfficeForm
                  action={clearServiceDate}
                  submit="Снять дату обслуживания"
                  secondary
                  confirmation={`Дата ${calendarDate.format(new Date(serviceDay + 'T00:00:00+03:00'))} будет снята. Запланированные напоминания отменятся, а открытые задачи связи по этой дате закроются.`}
                >
                  <Hidden
                    fields={{
                      operation: 'clearService',
                      equipmentId: id,
                      revision: equipment.revision,
                    }}
                  />
                </OfficeForm>
              )}
            </>
          ),
          <LinesSkeleton />
        )}
      </Panel>
      {region(({ slot }) => slot('tasks', null), null)}
      <Panel title="Установка">
        {region(
          ({ equipment, customer, phone, account, products, slot }) => (
            <>
              <dl className="office-definition">
                <div>
                  <dt>Клиент</dt>
                  <dd>{customer}</dd>
                </div>
                <div>
                  <dt>Личный кабинет</dt>
                  <dd>
                    {equipment.userId && account ? (
                      <Link href={'/admin/clients/' + equipment.userId}>
                        {account.name} ({account.email})
                      </Link>
                    ) : (
                      'Не привязан'
                    )}
                  </dd>
                </div>
                {phone && (
                  <div>
                    <dt>Телефон</dt>
                    <dd>
                      <a href={'tel:' + phone}>{phone}</a>
                    </dd>
                  </div>
                )}
                {equipment.purchaseRequestId && (
                  <div>
                    <dt>Покупка</dt>
                    <dd>
                      <Link
                        href={'/admin/requests/' + equipment.purchaseRequestId}
                      >
                        Заявка №{equipment.purchaseRequestId}
                      </Link>
                    </dd>
                  </div>
                )}
                <div>
                  <dt>Дата монтажа</dt>
                  <dd>
                    {equipment.installedOn ? (
                      <OfficeDate day={equipment.installedOn} />
                    ) : (
                      'Не указана'
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Серийный номер</dt>
                  <dd>{equipment.serialNumber ?? 'Не указан'}</dd>
                </div>
              </dl>
              {!equipment.purchaseRequestId && (
                <Disclosure
                  title={
                    account
                      ? 'Сменить личный кабинет'
                      : 'Привязать личный кабинет'
                  }
                >
                  {slot(
                    'candidates',
                    <FieldSkeleton label="Личный кабинет клиента" />
                  )}
                </Disclosure>
              )}
              <Disclosure title="Исправить данные установки">
                <EquipmentForm equipment={equipment} products={products} />
              </Disclosure>
            </>
          ),
          <LinesSkeleton lines={5} />
        )}
      </Panel>
      {region(({ slot }) => slot('history', null), null)}
      <Panel id="service-history" title="История работ">
        {region(
          ({ slot }) => slot('records', <LinesSkeleton lines={4} />),
          <LinesSkeleton lines={4} />
        )}
      </Panel>
    </>
  );
}
async function getEquipmentDetailView(
  value: ReturnType<typeof equipmentDetailResources>,
  { id, search }: EquipmentDetailProps
) {
  const loaded = await value;
  if (!loaded) notFound();
  const resources = loaded;
  const data: NonNullable<Awaited<ReturnType<typeof equipmentDetail>>> = {
    ...resources,
    records: [],
    tasks: [],
    history: [],
    candidates: [],
  };
  const {
    equipment,
    product,
    customer,

    phone,

    account,
  } = data;
  const products = startResource(productOptions());

  function slot(
    name: keyof ReturnType<typeof equipmentSlots>,
    fallback: ReactNode
  ) {
    return (
      <AsyncRegion
        value={resources[name].then((value) => ({ ...data, [name]: value }))}
        resetKey={JSON.stringify([id, search])}
        fallback={fallback}
      >
        {(data) => equipmentSlots({ id, search, data, products })[name]}
      </AsyncRegion>
    );
  }
  const serviceDay = equipment.nextServiceOn;
  const today = moscowDate();
  const tomorrow = addDays(today, 1);
  const overdue = serviceDay !== null && serviceDay < today;

  return {
    equipment,
    product,
    customer,
    phone,
    account,
    products,
    slot,
    serviceDay,
    tomorrow,
    overdue,
  };
}

function equipmentSlots({
  id,
  search,
  data,
}: {
  id: number;
  search: Search;
  data: NonNullable<Awaited<ReturnType<typeof equipmentDetail>>>;
  products: Promise<Awaited<ReturnType<typeof productOptions>>>;
}) {
  const {
    equipment,

    records,

    tasks,
    account,
    candidates,
    history,
  } = data;
  const back =
    officeReturnHref(search.back, [
      '/admin/equipment',
      '/admin/notifications',
      '/admin/notifications/deliveries',
      '/admin/audit',
      officeClientPath,
      /^\/admin\/requests\/[1-9]\d*$/u,
    ]) ?? '/admin/equipment';

  const serviceDay = equipment.nextServiceOn;

  const shownTasks = tasks.filter(
    (task) =>
      !task.resolvedAt ||
      task.serviceOn === serviceDay ||
      String(task.id) === search.task
  );
  return {
    tasks: (
      <>
        {shownTasks.length > 0 && (
          <Panel title="Связаться с клиентом">
            {shownTasks.map((task) => (
              <ContactTask
                key={task.id}
                id={'manual-contact-' + task.id}
                resolved={Boolean(task.resolvedAt)}
              >
                {task.resolvedAt ? (
                  <p>{task.resolution}</p>
                ) : (
                  <Disclosure
                    open={search.task === String(task.id) || undefined}
                    title={
                      task.serviceOn ? (
                        <>
                          Связаться по обслуживанию{' '}
                          <OfficeDate day={task.serviceOn} />
                        </>
                      ) : (
                        'Записать попытку связи'
                      )
                    }
                  >
                    <p>{task.reason}</p>
                    <OfficeForm
                      action={resolveServiceContact}
                      submit="Записать результат"
                      protectChanges
                      resetOnSuccess
                    >
                      <Hidden
                        fields={{
                          operation: 'resolveServiceContact',
                          equipmentId: id,
                          manualId: task.id,
                          key: randomUUID(),
                        }}
                      />
                      <Field
                        name="summary"
                        label="Результат контакта"
                        type="textarea"
                        required
                        maxLength={2000}
                        hint="До 2 000 символов."
                      />
                      <Field
                        name="manualAction"
                        label="Что сделать с задачей"
                        required
                        options={[
                          { value: '', label: 'Выберите действие' },
                          {
                            value: 'retry',
                            label: 'Оставить открытой для повторной связи',
                          },
                          { value: 'resolve', label: 'Закрыть задачу' },
                        ]}
                      />
                    </OfficeForm>
                  </Disclosure>
                )}
              </ContactTask>
            ))}
          </Panel>
        )}
      </>
    ),
    history: (
      <>
        {history.length > 0 && (
          <Panel title="История связи по обслуживанию">
            <ul className="office-detail-list">
              {history.map((item) => (
                <li key={item.id}>
                  <div>
                    <strong>
                      {item.manualAction === 'retry'
                        ? 'Записана попытка, задача открыта'
                        : 'Задача связи закрыта'}
                    </strong>
                    {item.summary && <p>{item.summary}</p>}
                    <small>
                      <time dateTime={item.createdAt.toISOString()}>
                        {when.format(item.createdAt)}
                      </time>
                      {' МСК. '}
                      {item.actor ?? 'Сотрудник не указан'}
                    </small>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </>
    ),
    records: (
      <>
        {records.length ? (
          <ul className="office-detail-list">
            {records.map((item) => (
              <li key={item.id}>
                <div>
                  <Link
                    href={officeHref('/admin/requests/' + item.requestId, {
                      back:
                        officeHref('/admin/equipment/' + id, { back }) +
                        '#service-history',
                    })}
                  >
                    Заявка №{item.requestId}
                  </Link>
                  <p>{item.summary}</p>
                  <small>
                    <OfficeDate day={item.performedOn} />
                  </small>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>По этой установке ещё нет записей о работах.</Empty>
        )}
      </>
    ),
    candidates: (
      <>
        {candidates.length ? (
          <EquipmentAccountForm
            key={equipment.revision}
            equipment={equipment}
            candidates={candidates}
            linked={Boolean(account)}
          />
        ) : (
          <Empty>
            {account
              ? 'Других кабинетов с этим телефоном нет.'
              : 'Кабинет с этим телефоном не найден.'}{' '}
            Сверьте телефон в карточке установки с телефоном в кабинете клиента.
          </Empty>
        )}
      </>
    ),
  };
}

export function OfficeNewEquipment() {
  const products = startResource(productOptions());
  return (
    <>
      <Heading
        title="Новая установка"
        back={{ href: '/admin/equipment', label: 'К установкам' }}
      />
      <Panel title="Объект и оборудование">
        <EquipmentForm products={products} />
      </Panel>
    </>
  );
}

function EquipmentForm({
  equipment,
  products,
}: {
  equipment?: NonNullable<
    Awaited<ReturnType<typeof equipmentDetail>>
  >['equipment'];
  products: Promise<Awaited<ReturnType<typeof productOptions>>>;
}) {
  const linked = Boolean(equipment?.purchaseRequestId);
  return (
    <OfficeForm
      action={saveEquipment}
      submit="Сохранить установку"
      protectChanges
    >
      <Hidden
        fields={{
          operation: 'editEquipment',
          equipmentId: equipment?.id,
          revision: equipment?.revision,
          key: randomUUID(),
          ...(linked
            ? { customerName: '', contactPhone: '', externalModel: '' }
            : {}),
        }}
      />
      {!linked && (
        <>
          <Field
            name="customerName"
            label="Имя клиента"
            initial={equipment?.customerName}
            required
            maxLength={100}
          />
          <Field
            name="contactPhone"
            label="Телефон клиента"
            type="tel"
            initial={
              formatPhoneInput(equipment?.contactPhone ?? null) ||
              equipment?.contactPhone
            }
            required
            maxLength={30}
          />
          {!equipment && <EquipmentAccountField />}
          <AsyncRegion
            value={products}
            fallback={
              <>
                <FieldSkeleton label="Модель каталога" />
                <FieldSkeleton label="Название модели вне каталога" />
              </>
            }
          >
            {(products) => (
              <EquipmentModelFields
                products={products}
                initial={equipment?.productId}
                externalModel={equipment?.externalModel}
              />
            )}
          </AsyncRegion>
        </>
      )}
      <Field
        name="locality"
        label="Населённый пункт"
        initial={equipment?.locality}
        required
        maxLength={50}
      />
      <Field
        name="address"
        label="Адрес установки"
        initial={equipment?.address}
        required
        maxLength={255}
      />
      <Field
        name="serialNumber"
        label="Серийный номер"
        initial={equipment?.serialNumber}
        maxLength={100}
      />
      <OfficeDateField
        name="installedOn"
        label="Дата монтажа"
        initial={equipment?.installedOn}
        max={moscowDate()}
      />
    </OfficeForm>
  );
}
