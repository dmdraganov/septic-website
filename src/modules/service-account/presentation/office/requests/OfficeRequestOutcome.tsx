import type { ReactNode } from 'react';
import { randomUUID } from 'node:crypto';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import { OfficeDateField } from '../OfficeDateField';
import { OfficeForm } from '../OfficeForm';
import { Panel } from '../office-ui';
import { OfficeActionDialog } from '../OfficeActionDialog';
import { blank, reasonOptions } from './office-request-ui';
import {
  closeRequest,
  correctRequestOutcome,
  finishRequest,
  reopenRequest,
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

const clientOutcome = {
  label: 'Итог для клиента',
  hint: 'Этот текст будет виден в личном кабинете клиента, когда у него есть доступ к заявке',
};
const internalOutcome = {
  label: 'Внутренний итог',
  hint: 'Виден только сотрудникам',
};

export function RecordedOutcome({
  request,
  productName,
}: Pick<RequestDetailData, 'request' | 'productName'>) {
  const completed = request.status === 'completed';
  const audience = completed ? clientOutcome : internalOutcome;
  return (
    <div className="office-stack">
      {request.outcome && (
        <div>
          <strong>{audience.label}</strong>
          <p className="office-pre-wrap">{request.outcome}</p>
          <small className="office-muted">{audience.hint}</small>
        </div>
      )}
      {!completed && request.clientClosureNote && (
        <div>
          <strong>Пояснение для клиента</strong>
          <p className="office-pre-wrap">{request.clientClosureNote}</p>
        </div>
      )}
      {productName && <p>Модель: {productName}</p>}
      {request.closeReason && (
        <p>
          Причина закрытия:{' '}
          {reasonOptions.find(({ value }) => value === request.closeReason)
            ?.label ?? request.closeReason}
        </p>
      )}
    </div>
  );
}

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
      {active && productName && <p>Модель: {productName}</p>}
      {active ? (
        <div className="action-row">
          <OfficeActionDialog
            key={finishOpen ? 'focused' : 'finish'}
            title={finishLabel}
            initiallyOpen={finishOpen}
            variant="secondary"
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
                {...clientOutcome}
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
                {...internalOutcome}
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
                    hint="Очистите поле, чтобы убрать пояснение из кабинета"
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
                {...(request.status === 'completed'
                  ? clientOutcome
                  : internalOutcome)}
                initial={request.outcome}
                type="textarea"
                required
                maxLength={2000}
              />
              <Field
                name="reason"
                label="Причина исправления"
                hint="Только для сотрудников"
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
          hint="Только для сотрудников"
          required
          maxLength={500}
        />
      </OfficeForm>
    </Panel>
  );
}
