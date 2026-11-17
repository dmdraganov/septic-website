import { randomUUID } from 'node:crypto';
import { OfficeDateField } from '../OfficeDateField';
import Link from 'next/link';
import { Phone } from 'lucide-react';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import { OfficeForm } from '../OfficeForm';
import { officeAction } from '../office-actions';
import {
  datetimeField,
  Disclosure,
  Empty,
  notificationState,
  notificationTime,
  notificationKind,
  Panel,
  Status,
  when,
} from '../office-ui';

import type {
  RequestDetailData,
  RequestSnapshot,
  Staff,
  LastContact,
} from './office-request-detail-types';

export function RequestContactPanel({
  request,
  requestId,
  lastContact,
  snapshot,
  active,
  actorId,
  staff,
  overdue,
}: {
  request: RequestDetailData['request'];
  requestId: number;
  lastContact: LastContact | undefined;
  snapshot: RequestSnapshot;
  active: boolean;
  actorId: number;
  staff: Staff;
  overdue: boolean;
}) {
  return (
    <Panel title="Клиент и связь">
      <dl className="office-definition">
        <div>
          <dt>Клиент</dt>
          <dd>
            {request.userId ? (
              <Link href={'/admin/clients/' + request.userId}>
                {request.name}
              </Link>
            ) : (
              request.name
            )}
          </dd>
        </div>
        <div>
          <dt>Телефон</dt>
          <dd>
            <a href={'tel:' + request.phone}>
              <Phone size={16} aria-hidden />
              {request.phone}
            </a>
          </dd>
        </div>
        <div>
          <dt>Объект</dt>
          <dd>
            {[request.locality, request.address].filter(Boolean).join(', ')}
          </dd>
        </div>
        <div>
          <dt>Согласие на обработку данных</dt>
          <dd>
            <Link href={`/admin/requests/${requestId}/consent`}>
              Редакция №{request.consentDocumentId}
            </Link>
          </dd>
        </div>
        {request.text && (
          <div>
            <dt>Комментарий клиента</dt>
            <dd>{request.text}</dd>
          </div>
        )}
        {lastContact && (
          <div>
            <dt>Последний контакт</dt>
            <dd>
              {when.format(lastContact.at)}
              <br />
              {lastContact.entry.text}
            </dd>
          </div>
        )}
      </dl>
      <Disclosure title="Уточнить объект заявки">
        <OfficeForm
          action={officeAction}
          submit="Сохранить объект"
          protectChanges
        >
          <Hidden fields={{ ...snapshot, operation: 'changeObject' }} />
          <Field
            name="locality"
            label="Населённый пункт"
            initial={request.locality}
            required
            maxLength={50}
          />
          <Field
            name="address"
            label="Адрес объекта"
            initial={request.address}
            maxLength={255}
          />
        </OfficeForm>
      </Disclosure>
      {active && (
        <Disclosure
          id="request-assignment"
          title={
            request.status === 'new'
              ? 'Взять в работу'
              : 'Изменить ответственного или срок'
          }
        >
          <OfficeForm
            action={officeAction}
            protectChanges
            submit={request.status === 'new' ? 'Взять в работу' : 'Сохранить'}
          >
            <Hidden fields={{ ...snapshot, operation: 'assign' }} />
            <div className="office-grid office-grid-two">
              <Field
                name="assigneeId"
                label="Ответственный"
                initial={request.assigneeId ?? actorId}
                options={staff.map((item) => ({
                  value: item.id,
                  label: item.name ?? item.email,
                }))}
                required
              />
              <OfficeDateField
                name="nextContactAt"
                label="Следующий контакт, МСК"
                withTime
                initial={datetimeField(request.nextContactAt)}
              />
            </div>
          </OfficeForm>
        </Disclosure>
      )}
      <Disclosure id="request-contact" title="Записать попытку контакта">
        <OfficeForm
          action={officeAction}
          submit="Записать контакт"
          protectChanges
          resetOnSuccess
        >
          <Hidden
            fields={{
              ...snapshot,
              operation: 'contact',
              key: randomUUID(),
            }}
          />
          <Field
            name="summary"
            label="Результат звонка или сообщения"
            type="textarea"
            required
            maxLength={2000}
          />
          <OfficeDateField
            name="contactAt"
            label="Когда связались, МСК"
            withTime
            hint="Пустое поле означает текущее время."
          />
          {active && (
            <OfficeDateField
              name="nextContactAt"
              label="Следующий контакт, МСК"
              withTime
              initial={overdue ? '' : datetimeField(request.nextContactAt)}
              hint="Укажите новый срок, если потребуется связаться ещё раз."
            />
          )}
        </OfficeForm>
      </Disclosure>
    </Panel>
  );
}

export function RequestNotificationsPanel({
  data,
  task,
  snapshot,
  active,
  overdue,
  request,
}: {
  data: Pick<RequestDetailData, 'notices' | 'manual'>;
  task?: string;
  snapshot: RequestSnapshot;
  active: boolean;
  overdue: boolean;
  request: RequestDetailData['request'];
}) {
  return (
    <Panel title="Уведомления">
      {data.manual
        .filter(({ resolvedAt, visitId }) => !resolvedAt && visitId !== null)
        .map((item) => (
          <Disclosure
            key={item.id}
            id={'manual-contact-' + item.id}
            open={task === String(item.id) || undefined}
            title="Записать результат контакта"
          >
            <p>{item.reason}</p>
            <OfficeForm
              action={officeAction}
              submit="Записать результат"
              protectChanges
            >
              <Hidden
                fields={{
                  ...snapshot,
                  operation: 'contact',
                  key: randomUUID(),
                  manualId: item.id,
                }}
              />
              <Field
                name="summary"
                label="Результат звонка или сообщения"
                type="textarea"
                required
                maxLength={2000}
              />
              <OfficeDateField
                name="contactAt"
                label="Когда связались, МСК"
                withTime
              />
              {active && (
                <OfficeDateField
                  name="nextContactAt"
                  label="Следующий контакт, МСК"
                  withTime
                  initial={overdue ? '' : datetimeField(request.nextContactAt)}
                />
              )}
            </OfficeForm>
          </Disclosure>
        ))}
      {data.notices.length ? (
        <ul className="office-detail-list">
          {data.notices.map((item) => (
            <li key={item.id}>
              <div>
                <div className="office-meta">
                  <strong>{notificationKind[item.kind]}</strong>
                  <Status
                    tone={
                      item.failedAt
                        ? 'danger'
                        : item.deliveredAt
                          ? 'good'
                          : 'neutral'
                    }
                  >
                    {notificationState(item)}
                  </Status>
                </div>
                <small className="office-meta">
                  <time dateTime={item.eventAt.toISOString()}>
                    {when.format(item.eventAt)}
                  </time>
                  {item.visitId && <span>Выезд №{item.visitId}</span>}
                </small>
                <small className="office-meta">
                  <span>{item.channel === 'email' ? 'Email' : 'Кабинет'}</span>
                  <span>{when.format(notificationTime(item))}</span>
                  <span>Попыток: {item.attempts}</span>
                </small>
                {(item.failureReason || item.cancelReason) && (
                  <small>{item.failureReason || item.cancelReason}</small>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>Автоматических уведомлений пока нет.</Empty>
      )}
    </Panel>
  );
}
