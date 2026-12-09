import type { ReactNode } from 'react';
import { randomUUID } from 'node:crypto';
import { OfficeDateField } from '../OfficeDateField';
import Link from 'next/link';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import { OfficeForm } from '../OfficeForm';
import {
  closeRequest,
  correctRequestOutcome,
  finishRequest,
  linkRequestEquipment,
  reopenRequest,
  saveRequestEstimate,
} from './request-actions';
import { Disclosure, money, officeHref, Panel, when } from '../office-ui';
import { blank, reasonOptions } from './office-request-ui';

import type {
  RequestDetailData,
  RequestSnapshot,
  Products,
  ActiveVisit,
} from './office-request-detail-types';

export function RequestOutcomePanelFrame({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Panel id="request-outcome" title="Результат обращения">
      {children}
    </Panel>
  );
}
export function RequestOutcomePanelBody({
  request,
  active,
  works,
  data,
  snapshot,
  purchase,
  visit,
  now,
  today,
  products,
  admin,
  returnHref,
  finishOpen,
  installation,
}: {
  request: RequestDetailData['request'];
  active: boolean;
  works: boolean;
  data: Pick<RequestDetailData, 'equipment'>;
  snapshot: RequestSnapshot;
  purchase: boolean;
  visit: ActiveVisit | undefined;
  now: Date;
  today: string;
  products: Products;
  admin: boolean;
  returnHref: string;
  finishOpen?: boolean;
  installation?: string;
}) {
  const selectedEquipment =
    request.equipmentId ??
    data.equipment.find(({ id }) => String(id) === installation)?.id;
  return (
    <>
      {request.outcome && <p>{request.outcome}</p>}
      {request.equipmentId && (
        <Link
          className="office-text-link"
          href={officeHref('/admin/equipment/' + request.equipmentId, {
            back: returnHref + '#request-outcome',
          })}
        >
          Карточка установки
        </Link>
      )}
      {active && works && data.equipment.length > 0 && (
        <Disclosure
          title={
            request.equipmentId ? 'Изменить установку' : 'Привязать установку'
          }
        >
          <OfficeForm
            action={linkRequestEquipment}
            submit="Привязать установку"
          >
            <Hidden fields={{ ...snapshot, operation: 'linkEquipment' }} />
            <Field
              name="equipmentId"
              label="Установка клиента"
              initial={selectedEquipment}
              options={[
                blank,
                ...data.equipment.map((item) => ({
                  value: item.id,
                  label: item.name + ' (' + item.address + ')',
                })),
              ]}
              required
            />
          </OfficeForm>
        </Disclosure>
      )}
      {active && works && !request.equipmentId && (
        <div className="action-row">
          {!data.equipment.length && (
            <small>Для завершения работ нужна установка клиента.</small>
          )}
          <Link
            className="office-text-link"
            href={officeHref('/admin/equipment/new', {
              request: String(request.id),
            })}
          >
            Добавить установку
          </Link>
        </div>
      )}
      {active && (!works || data.equipment.length > 0) && (
        <Disclosure
          id="request-finish"
          open={finishOpen}
          title={purchase ? 'Подтвердить покупку' : 'Завершить заявку'}
        >
          <OfficeForm
            action={finishRequest}
            protectChanges
            submit={purchase ? 'Подтвердить покупку' : 'Завершить заявку'}
            confirmation={
              visit
                ? 'Заявка будет завершена. Если выбран вариант отмены выезда, клиент получит уведомление или появится задача связаться с ним.'
                : undefined
            }
          >
            <Hidden
              fields={{
                ...snapshot,
                operation: 'finish',
                visitId: visit?.id,
                version: visit?.version,
                key: randomUUID(),
              }}
            />
            {visit && (
              <>
                <p>
                  Выезд{' '}
                  <time dateTime={visit.startsAt.toISOString()}>
                    {when.format(visit.startsAt)}
                  </time>
                </p>
                <Field
                  name="visitOutcome"
                  label="Что сделать с выездом"
                  options={[
                    blank,
                    ...(visit.startsAt <= now
                      ? [{ value: 'completed', label: 'Отметить выполненным' }]
                      : []),
                    { value: 'cancelled', label: 'Отменить выезд' },
                  ]}
                  hint="При отмене клиент получит уведомление или появится задача связаться с ним."
                  required
                />
              </>
            )}
            <Field
              name="outcome"
              label={works ? 'Результат работ для клиента' : 'Итог обращения'}
              type="textarea"
              maxLength={2000}
              required
            />
            <OfficeDateField
              name="performedOn"
              label="Фактическая дата"
              initial={today}
              max={today}
              required
            />
            {purchase && (
              <>
                <Field
                  name="productId"
                  label="Модель"
                  initial={request.productId}
                  options={[
                    blank,
                    ...products.map((product) => ({
                      value: product.id,
                      label: product.name,
                    })),
                  ]}
                  required
                />
                <Field
                  name="address"
                  label="Адрес установки"
                  initial={request.address}
                  maxLength={255}
                  required
                />
                <Field
                  name="serialNumber"
                  label="Серийный номер"
                  maxLength={100}
                />
              </>
            )}
            {works && (
              <Field
                name="equipmentId"
                label="Установка"
                initial={selectedEquipment}
                options={[
                  blank,
                  ...data.equipment.map((item) => ({
                    value: item.id,
                    label: item.name + ' (' + item.address + ')',
                  })),
                ]}
                required
              />
            )}
            {(purchase || works) && (
              <OfficeDateField
                name="nextServiceOn"
                label="Следующее обслуживание"
              />
            )}
          </OfficeForm>
        </Disclosure>
      )}
      {active && (
        <Disclosure title="Закрыть без результата">
          <OfficeForm
            action={closeRequest}
            submit="Закрыть заявку"
            confirmation={
              visit
                ? 'Открытый выезд и его напоминания будут отменены.'
                : 'Заявка будет закрыта без результата.'
            }
          >
            <Hidden
              fields={{
                ...snapshot,
                operation: 'close',
                visitId: visit?.id,
                version: visit?.version,
              }}
            />
            <Field
              name="closeReason"
              label="Причина закрытия"
              options={[blank, ...reasonOptions]}
              required
            />
            <Field
              name="summary"
              label="Что произошло"
              type="textarea"
              required
              maxLength={2000}
            />
          </OfficeForm>
        </Disclosure>
      )}
      {!active && admin && (
        <Disclosure title="Исправить записанный итог">
          <OfficeForm
            action={correctRequestOutcome}
            submit="Сохранить исправление"
            protectChanges
          >
            <Hidden fields={{ ...snapshot, operation: 'correct' }} />
            {request.status === 'cancelled' && (
              <Field
                name="closeReason"
                label="Причина закрытия"
                initial={request.closeReason}
                options={[blank, ...reasonOptions]}
              />
            )}
            {works && request.status === 'completed' && request.equipmentId && (
              <Field
                name="equipmentId"
                label="Установка"
                initial={request.equipmentId}
                options={[
                  { value: '', label: 'Оставить текущую' },
                  ...data.equipment.map((item) => ({
                    value: item.id,
                    label: item.name + ' (' + item.address + ')',
                  })),
                ]}
              />
            )}
            {request.status === 'completed' && (
              <OfficeDateField
                name="performedOn"
                label="Фактическая дата"
                initial={request.performedOn}
                max={today}
              />
            )}
            <Field
              name="summary"
              label="Исправленный итог"
              initial={request.outcome}
              type="textarea"
              required
              maxLength={2000}
            />
            <Field
              name="reason"
              label="Причина исправления"
              required
              maxLength={500}
            />
          </OfficeForm>
        </Disclosure>
      )}
    </>
  );
}

export function ReopenRequestPanel({
  admin,
  request,
  snapshot,
}: {
  admin: boolean;
  request: RequestDetailData['request'];
  snapshot: RequestSnapshot;
}) {
  return (
    <>
      {admin && request.status === 'cancelled' && (
        <Panel title="Вернуть заявку в работу">
          <OfficeForm
            action={reopenRequest}
            submit="Вернуть в работу"
            protectChanges
          >
            <Hidden fields={{ ...snapshot, operation: 'reopen' }} />
            <Field
              name="reason"
              label="Причина исправления"
              required
              maxLength={500}
            />
          </OfficeForm>
        </Panel>
      )}
    </>
  );
}

export function RequestEstimatePanel({
  request,
  snapshot,
}: {
  request: RequestDetailData['request'];
  snapshot: RequestSnapshot;
}) {
  return (
    <Panel title="Смета">
      <dl className="office-definition">
        {(
          [
            ['Оборудование', request.estimateEquipment],
            ['Монтаж', request.estimateInstallation],
            ['Допработы', request.estimateExtras],
          ] as const
        ).map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              {value == null ? 'Не согласовано' : money.format(Number(value))}
            </dd>
          </div>
        ))}
      </dl>
      <Disclosure title="Сохранить согласованные суммы">
        <OfficeForm
          action={saveRequestEstimate}
          submit="Сохранить смету"
          protectChanges
        >
          <Hidden fields={{ ...snapshot, operation: 'estimate' }} />
          <Field
            name="equipment"
            label="Оборудование, ₽"
            inputMode="decimal"
            initial={request.estimateEquipment}
          />
          <Field
            name="installation"
            label="Монтаж, ₽"
            inputMode="decimal"
            initial={request.estimateInstallation}
          />
          <Field
            name="extras"
            label="Допработы, ₽"
            inputMode="decimal"
            initial={request.estimateExtras}
          />
        </OfficeForm>
      </Disclosure>
    </Panel>
  );
}
