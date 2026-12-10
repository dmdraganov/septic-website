import { startResource } from '@/shared/infra/start-resource';
import type { ReactNode } from 'react';
import {
  OfficeDefinitionSkeleton,
  OfficeListSkeleton,
  OfficeRegionLoading,
} from '../OfficeSkeletons';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { FieldSkeleton } from '@/shared/presentation/components/DataSkeleton';
import { formatPhoneInput } from '@/shared/presentation/lib/phone-input';
import { randomUUID } from 'node:crypto';
import { OfficeDateField } from '../OfficeDateField';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { isClosedRequest } from '@/modules/requests/domain/request-status';
import { REQUEST_TOPICS } from '@/modules/requests/domain/request-topic';
import { normalizePhone } from '@/shared/domain/phone';
import { moscowDate } from '../../../domain/service-account';
import { addDays } from '../../../domain/office-date';
import {
  equipmentDetail,
  equipmentDetailResources,
} from '../../../infra/office/equipment.queries';
import {
  productOptions,
  staffDirectory,
} from '../../../infra/office/lookups.queries';
import { requestOverview } from '../../../infra/office/requests.queries';
import { officeReturnHref, type Search } from '@/shared/domain/office-search';
import { officeClientPath } from '../../../domain/office-request';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import { OfficeForm } from '../OfficeForm';
import { OfficeActionTrigger } from '../OfficeActionTrigger';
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
import { ManualContactOutcomeFields } from '../requests/ManualContactOutcomeFields';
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
      '/admin',
      '/admin/notifications',
      '/admin/notifications/deliveries',
      '/admin/audit',
      officeClientPath,
      /^\/admin\/requests\/[1-9]\d*$/u,
    ]) ?? '/admin/equipment';
  const backSection = back.split(/[?#]/u, 1)[0].split('/')[2] ?? '';
  const backLabels: Record<string, string> = {
    '': 'К задачам на сегодня',
    equipment: 'К установкам',
    notifications: 'К задачам связи',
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
          'Установка №' + id,
          { label: null, errorFallback: 'Установка №' + id }
        )}
        description={region(
          ({ equipment }) => equipment.locality + ', ' + equipment.address,
          null,
          { label: null, errorFallback: null }
        )}
        back={{
          href: back,
          label: back.startsWith('/admin/notifications/deliveries')
            ? 'К истории отправок'
            : backLabels[backSection],
        }}
      />
      <Panel
        title="Следующее обслуживание"
        className="office-service-summary"
        action={region(
          ({ phone }) =>
            normalizePhone(phone ?? '') ? (
              <Link
                className="action-button action-secondary"
                href={officeHref('/admin/requests/new', {
                  installation: String(id),
                })}
              >
                Создать заявку на обслуживание
              </Link>
            ) : (
              <OfficeActionTrigger
                id="equipment-edit"
                label="Добавить телефон для заявки"
                secondary
              />
            ),
          null
        )}
      >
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
          <OfficeDefinitionSkeleton labels={['Статус']} />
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
              <Disclosure
                id="equipment-edit"
                title="Исправить данные установки"
              >
                <EquipmentForm equipment={equipment} products={products} />
              </Disclosure>
            </>
          ),
          <OfficeDefinitionSkeleton
            labels={[
              'Клиент',
              'Личный кабинет',
              'Дата монтажа',
              'Серийный номер',
            ]}
          />
        )}
      </Panel>
      {region(({ slot }) => slot('history', null), null)}
      <Panel id="service-history" title="История работ">
        {region(
          ({ slot }) => slot('records', <OfficeListSkeleton />),
          <OfficeListSkeleton />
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
  const staff = startResource(
    resources.tasks.then((tasks) =>
      tasks.some((task) => !task.resolvedAt) ? staffDirectory() : []
    )
  );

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
        {(data) => equipmentSlots({ id, search, data, products, staff })[name]}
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
  staff,
}: {
  id: number;
  search: Search;
  data: NonNullable<Awaited<ReturnType<typeof equipmentDetail>>>;
  products: Promise<Awaited<ReturnType<typeof productOptions>>>;
  staff: Promise<Awaited<ReturnType<typeof staffDirectory>>>;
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
                      <AsyncRegion
                        value={staff}
                        fallback={
                          <OfficeRegionLoading>
                            Загружаем форму контакта…
                          </OfficeRegionLoading>
                        }
                      >
                        {(staff) => (
                          <ManualContactOutcomeFields
                            task={task}
                            staff={staff}
                          />
                        )}
                      </AsyncRegion>
                      <Field
                        name="summary"
                        label="Результат контакта"
                        type="textarea"
                        required
                        maxLength={2000}
                        hint="До 2 000 символов."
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

export function OfficeNewEquipment({ requestId }: { requestId?: number }) {
  const products = startResource(productOptions());
  const context = requestId
    ? requestOverview(requestId).then((row) => {
        if (
          !row ||
          isClosedRequest(row.request.status) ||
          (row.topicCode !== REQUEST_TOPICS.installation &&
            row.topicCode !== REQUEST_TOPICS.maintenance)
        )
          notFound();
        return row;
      })
    : Promise.resolve(null);
  return (
    <>
      <Heading
        title="Новая установка"
        back={
          requestId
            ? {
                href: '/admin/requests/' + requestId + '#request-outcome',
                label: 'К заявке',
              }
            : { href: '/admin/equipment', label: 'К установкам' }
        }
      />
      <Panel title="Объект и оборудование">
        <AsyncRegion
          value={context}
          fallback={
            <OfficeRegionLoading>
              Загружаем данные для формы установки…
            </OfficeRegionLoading>
          }
        >
          {(request) => <EquipmentForm products={products} context={request} />}
        </AsyncRegion>
      </Panel>
    </>
  );
}

function EquipmentForm({
  equipment,
  products,
  context,
}: {
  equipment?: NonNullable<
    Awaited<ReturnType<typeof equipmentDetail>>
  >['equipment'];
  products: Promise<Awaited<ReturnType<typeof productOptions>>>;
  context?: Awaited<ReturnType<typeof requestOverview>> | null;
}) {
  const linked = Boolean(equipment?.purchaseRequestId);
  const request = context?.request;
  const account = context?.account;
  const useAccount =
    account?.phone &&
    normalizePhone(account.phone) === normalizePhone(request?.phone ?? '');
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
          fromRequestId: request?.id,
          userId: useAccount ? account.id : undefined,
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
            initial={equipment?.customerName ?? request?.name}
            required
            maxLength={100}
          />
          <Field
            name="contactPhone"
            label="Телефон клиента"
            type="tel"
            initial={
              formatPhoneInput(
                equipment?.contactPhone ?? request?.phone ?? null
              ) ||
              (equipment?.contactPhone ?? request?.phone)
            }
            required
            maxLength={30}
          />
          {!equipment &&
            (useAccount ? (
              <p className="office-muted">
                Установка будет доступна в кабинете {account.email}.
              </p>
            ) : (
              <EquipmentAccountField />
            ))}
          <AsyncRegion
            value={products}
            fallback={
              <>
                <FieldSkeleton label="Модель каталога" />
                {!equipment?.productId && (
                  <FieldSkeleton label="Название модели вне каталога" />
                )}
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
        initial={equipment?.locality ?? request?.locality}
        required
        maxLength={50}
      />
      <Field
        name="address"
        label="Адрес установки"
        initial={equipment?.address ?? request?.address}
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
