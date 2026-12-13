import type { ReactNode } from 'react';
import { randomUUID } from 'node:crypto';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import { OfficeDateField } from '../OfficeDateField';
import { OfficeForm } from '../OfficeForm';
import { money, Panel } from '../office-ui';
import { OfficeActionDialog } from '../OfficeActionDialog';
import { blank, reasonOptions } from './office-request-ui';
import {
  closeRequest,
  correctRequestOutcome,
  finishRequest,
  reopenRequest,
  saveRequestEstimate,
} from './request-actions';
import type {
  Products,
  RequestDetailData,
  RequestSnapshot,
} from './office-request-detail-types';

type RequestProps = {
  request: RequestDetailData['request'];
  snapshot: RequestSnapshot;
};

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
  snapshot,
  active,
  purchase,
  productName,
  today,
  products,
  admin,
  finishOpen,
}: RequestProps & {
  active: boolean;
  purchase: boolean;
  productName: string | null;
  today: string;
  products: Products;
  admin: boolean;
  finishOpen?: boolean;
}) {
  const finishLabel = purchase ? 'Подтвердить покупку' : 'Завершить заявку';
  const productChoices = products.map(({ id, name }) => ({
    value: id,
    label: name,
  }));
  if (request.productId && !products.some(({ id }) => id === request.productId))
    productChoices.unshift({
      value: request.productId,
      label: productName ?? `Модель №${request.productId}`,
    });

  return (
    <>
      {request.outcome && <p>{request.outcome}</p>}
      {request.clientClosureNote && (
        <p>Пояснение для клиента: {request.clientClosureNote}</p>
      )}
      {productName && <p className="office-muted">Модель: {productName}</p>}
      {request.closeReason && (
        <p>
          {
            reasonOptions.find(({ value }) => value === request.closeReason)
              ?.label
          }
        </p>
      )}
      {active ? (
        <div className="action-row">
          <OfficeActionDialog
            key={finishOpen ? 'focused' : 'finish'}
            title={finishLabel}
            initiallyOpen={finishOpen}
            variant="primary"
          >
            <OfficeForm
              action={finishRequest}
              submit={finishLabel}
              protectChanges
            >
              <Hidden
                fields={{ ...snapshot, operation: 'finish', key: randomUUID() }}
              />
              {purchase && (
                <Field
                  name="productId"
                  label="Модель"
                  initial={request.productId}
                  options={[blank, ...productChoices]}
                  required
                />
              )}
              <Field
                name="outcome"
                label="Итог обращения"
                type="textarea"
                required
                maxLength={2000}
              />
              <OfficeDateField
                name="performedOn"
                label="Фактическая дата"
                initial={today}
                max={today}
              />
            </OfficeForm>
          </OfficeActionDialog>
          <OfficeActionDialog title="Закрыть без результата">
            <OfficeForm
              action={closeRequest}
              submit="Закрыть без результата"
              protectChanges
            >
              <Hidden fields={{ ...snapshot, operation: 'close' }} />
              <Field
                name="closeReason"
                label="Причина закрытия"
                options={[blank, ...reasonOptions]}
                required
              />
              <Field
                name="summary"
                label="Внутренний комментарий"
                type="textarea"
                required
                maxLength={2000}
              />
              <Field
                name="clientClosureNote"
                label="Пояснение для клиента"
                type="textarea"
                maxLength={500}
                hint="Если заполнить, клиент увидит этот текст в личном кабинете."
              />
            </OfficeForm>
          </OfficeActionDialog>
        </div>
      ) : (
        admin && (
          <OfficeActionDialog title="Исправить записанный итог">
            <OfficeForm
              action={correctRequestOutcome}
              submit="Сохранить исправление"
              protectChanges
            >
              <Hidden fields={{ ...snapshot, operation: 'correct' }} />
              {request.status === 'cancelled' ? (
                <>
                  <Field
                    name="closeReason"
                    label="Причина закрытия"
                    initial={request.closeReason}
                    options={[blank, ...reasonOptions]}
                  />
                  <Field
                    name="clientClosureNote"
                    label="Пояснение для клиента"
                    initial={request.clientClosureNote}
                    type="textarea"
                    maxLength={500}
                    hint="Очистите поле, чтобы убрать пояснение из личного кабинета."
                  />
                </>
              ) : (
                <>
                  <OfficeDateField
                    name="performedOn"
                    label="Фактическая дата"
                    initial={request.performedOn}
                    max={today}
                  />
                  <Field
                    name="productId"
                    label="Модель"
                    initial={request.productId}
                    options={[blank, ...productChoices]}
                  />
                </>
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
          </OfficeActionDialog>
        )
      )}
    </>
  );
}

export function ReopenRequestPanel({
  admin,
  request,
  snapshot,
}: RequestProps & { admin: boolean }) {
  if (!admin || request.status !== 'cancelled') return null;
  return (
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
  );
}

export function RequestEstimatePanel({ request, snapshot }: RequestProps) {
  const amounts = [
    {
      name: 'equipment',
      label: 'Оборудование',
      value: request.estimateEquipment,
    },
    {
      name: 'installation',
      label: 'Монтаж',
      value: request.estimateInstallation,
    },
    { name: 'extras', label: 'Допработы', value: request.estimateExtras },
  ];
  const empty = amounts.every(({ value }) => value == null);
  return (
    <Panel title="Смета">
      {empty ? (
        <p className="office-muted">Суммы пока не согласованы.</p>
      ) : (
        <dl className="office-definition">
          {amounts.map(({ name, label, value }) => (
            <div key={name}>
              <dt>{label}</dt>
              <dd>
                {value == null ? 'Не согласовано' : money.format(Number(value))}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <OfficeActionDialog title={empty ? 'Добавить суммы' : 'Изменить смету'}>
        <OfficeForm
          action={saveRequestEstimate}
          submit="Сохранить смету"
          protectChanges
        >
          <Hidden fields={{ ...snapshot, operation: 'estimate' }} />
          {amounts.map(({ name, label, value }) => (
            <Field
              key={name}
              name={name}
              label={`${label}, ₽`}
              inputMode="decimal"
              initial={value}
            />
          ))}
        </OfficeForm>
      </OfficeActionDialog>
    </Panel>
  );
}
