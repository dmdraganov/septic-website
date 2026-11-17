import { randomUUID } from 'node:crypto';
import { OfficeDateField } from '../OfficeDateField';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { moscowDate } from '../../../domain/service-account';
import { equipmentDetail } from '../../../infra/office/equipment.queries';
import { productOptions } from '../../../infra/office/lookups.queries';
import { type Search } from '@/modules/service-account/domain/office-search';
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
  Panel,
  Status,
} from '../office-ui';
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
  const { equipment, product, customer, records, phone, tasks } = data;
  const products = await productOptions();
  const source = search.back;
  const fromNotifications =
    source && /^\/admin\/notifications(\?|$)/.test(source);
  const back =
    source && (fromNotifications || /^\/admin\/equipment(\?|$)/.test(source))
      ? source
      : '/admin/equipment';
  const serviceDay = equipment.nextServiceOn;
  const overdue = serviceDay !== null && serviceDay < moscowDate();
  return (
    <>
      <Heading
        title={product + ' №' + id}
        description={equipment.locality + ', ' + equipment.address}
        back={{
          href: back,
          label: fromNotifications ? 'К уведомлениям' : 'К установкам',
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
              initial={equipment.nextServiceOn}
              hint="Очистите поле, чтобы снять напоминание."
            />
          </OfficeForm>
        </Disclosure>
      </Panel>
      {tasks.length > 0 && (
        <Panel title="Связаться с клиентом">
          {tasks.map((task) => (
            <Disclosure
              key={task.id}
              id={'manual-contact-' + task.id}
              open={search.task === String(task.id) || undefined}
              title="Записать результат контакта"
            >
              {task.serviceOn && (
                <p>
                  Обслуживание <OfficeDate day={task.serviceOn} />
                </p>
              )}
              <p>{task.reason}</p>
              <OfficeForm
                action={officeAction}
                submit="Записать результат"
                protectChanges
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
                />
              </OfficeForm>
            </Disclosure>
          ))}
        </Panel>
      )}
      <Panel title="Установка">
        <dl className="office-definition">
          <div>
            <dt>Клиент</dt>
            <dd>
              {equipment.userId ? (
                <Link href={'/admin/clients/' + equipment.userId}>
                  {customer}
                </Link>
              ) : (
                customer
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
        <Disclosure title="Исправить данные установки">
          <EquipmentForm equipment={equipment} products={products} />
        </Disclosure>
      </Panel>
      <Panel title="История работ">
        {records.length ? (
          <ul className="office-detail-list">
            {records.map((item) => (
              <li key={item.id}>
                <div>
                  <Link href={'/admin/requests/' + item.requestId}>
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
