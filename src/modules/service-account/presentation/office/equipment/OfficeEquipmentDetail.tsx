import { randomUUID } from 'node:crypto';
import { OfficeDateField } from '../OfficeDateField';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { moscowDate } from '../../../domain/service-account';
import { addDays } from '../../../domain/office-date';
import { equipmentDetail } from '../../../infra/office/equipment.queries';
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
import { officeAction } from '../office-actions';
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
  EquipmentModelFields,
} from './OfficeEquipmentFields';

export async function OfficeEquipmentDetail({
  id,
  search,
}: {
  id: number;
  search: Search;
}) {
  const data = await equipmentDetail(id);
  if (!data) notFound();
  const {
    equipment,
    product,
    customer,
    records,
    phone,
    tasks,
    account,
    candidates,
    history,
  } = data;
  const products = await productOptions();
  const back =
    officeReturnHref(search.back, [
      '/admin/equipment',
      '/admin/notifications',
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
  const serviceDay = equipment.nextServiceOn;
  const today = moscowDate();
  const tomorrow = addDays(today, 1);
  const overdue = serviceDay !== null && serviceDay < today;
  const shownTasks = tasks.filter(
    (task) =>
      !task.resolvedAt ||
      task.serviceOn === serviceDay ||
      String(task.id) === search.task
  );
  return (
    <>
      <Heading
        title={product + ' №' + id}
        description={equipment.locality + ', ' + equipment.address}
        back={{
          href: back,
          label: backLabels[backSection],
        }}
      />
      <Panel title="Следующее обслуживание" className="office-service-summary">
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
            serviceDay ? 'Изменить дату обслуживания' : 'Назначить обслуживание'
          }
        >
          <OfficeForm
            action={officeAction}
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
                serviceDay && serviceDay >= tomorrow ? serviceDay : undefined
              }
              min={tomorrow}
              hint="Выберите дату начиная с завтрашнего дня по Москве."
              required
            />
          </OfficeForm>
        </Disclosure>
        {serviceDay && (
          <OfficeForm
            action={officeAction}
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
      </Panel>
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
                    action={officeAction}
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
      <Panel title="Установка">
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
                <Link href={'/admin/requests/' + equipment.purchaseRequestId}>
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
              account ? 'Сменить личный кабинет' : 'Привязать личный кабинет'
            }
          >
            {candidates.length ? (
              <OfficeForm
                action={officeAction}
                submit={account ? 'Сменить кабинет' : 'Привязать кабинет'}
                confirmation={
                  account
                    ? 'Прежний кабинет потеряет доступ к установке. Новые напоминания о её обслуживании получит выбранный аккаунт. Перед подтверждением сверьте имя и почту клиента.'
                    : 'Установка и напоминания о её обслуживании станут доступны в выбранном кабинете. Перед подтверждением сверьте имя и почту клиента.'
                }
                protectChanges
              >
                <Hidden
                  fields={{
                    operation: 'linkEquipmentAccount',
                    equipmentId: id,
                    revision: equipment.revision,
                  }}
                />
                <Field
                  name="userId"
                  label="Личный кабинет клиента"
                  required
                  hint="Здесь только аккаунты с телефоном из карточки установки."
                  options={[
                    { value: '', label: 'Выберите кабинет' },
                    ...candidates.map((candidate) => ({
                      value: candidate.id,
                      label: `${candidate.name} (${candidate.email}), №${candidate.id}`,
                    })),
                  ]}
                />
              </OfficeForm>
            ) : (
              <Empty>
                {account
                  ? 'Других кабинетов с этим телефоном нет.'
                  : 'Кабинет с этим телефоном не найден.'}{' '}
                Сверьте телефон в карточке установки с телефоном в кабинете
                клиента.
              </Empty>
            )}
          </Disclosure>
        )}
        <Disclosure title="Исправить данные установки">
          <EquipmentForm equipment={equipment} products={products} />
        </Disclosure>
      </Panel>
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
      <Panel id="service-history" title="История работ">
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
      </Panel>
    </>
  );
}

export async function OfficeNewEquipment() {
  const products = await productOptions();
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
  products: Awaited<ReturnType<typeof productOptions>>;
}) {
  const linked = Boolean(equipment?.purchaseRequestId);
  return (
    <OfficeForm
      action={officeAction}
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
            initial={equipment?.contactPhone}
            required
            maxLength={30}
          />
          {!equipment && <EquipmentAccountField />}
          <EquipmentModelFields
            products={products}
            initial={equipment?.productId}
            externalModel={equipment?.externalModel}
          />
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
