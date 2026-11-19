import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import { FieldSkeleton } from '@/shared/presentation/components/DataSkeleton';
import type { ReactNode } from 'react';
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
import { RequestContactTask } from './RequestContactTask';
import {
  datetimeField,
  Disclosure,
  Empty,
  notificationState,
  notificationTime,
  notificationKind,
  officeHref,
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

export function RequestContactPanel(
  props: Parameters<typeof RequestContactPanelBody>[0]
) {
  return (
    <RequestContactPanelFrame>
      <RequestContactPanelBody {...props} />
    </RequestContactPanelFrame>
  );
}
export function RequestContactPanelFrame({
  children,
}: {
  children: ReactNode;
}) {
  return <Panel title="Клиент и связь">{children}</Panel>;
}
export function RequestContactPanelBody({
  request,
  requestId,
  lastContact,
  snapshot,
  active,
  actorId,
  staff,
  overdue,
  sourceContact,
  contactDetails,
  back,
}: {
  request: RequestDetailData['request'];
  requestId: number;
  lastContact: LastContact | undefined;
  snapshot: RequestSnapshot;
  active: boolean;
  actorId: number;
  staff: Staff | Promise<Staff>;
  overdue: boolean;
  sourceContact?: string;
  contactDetails?: ReactNode;
  back: string;
}) {
  return (
    <>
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
            <Link
              href={officeHref(`/admin/requests/${requestId}/consent`, {
                back,
              })}
            >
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
        {contactDetails ?? (
          <>
            {sourceContact && (
              <div>
                <dt>Контакт в мессенджере</dt>
                <dd>{sourceContact}</dd>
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
          </>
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
              <AsyncRegion
                value={Promise.resolve(staff)}
                fallback={
                  <FieldSkeleton
                    label="Ответственный"
                    name="assigneeId"
                    value={request.assigneeId ?? actorId}
                  />
                }
              >
                {(staff) => (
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
                )}
              </AsyncRegion>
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
          successLabel="Попытка контакта записана."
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
              hint="Если оставить поле пустым, текущий срок сохранится."
            />
          )}
        </OfficeForm>
      </Disclosure>
    </>
  );
}

export function RequestNotificationsPanel(
  props: Parameters<typeof RequestNotificationsPanelBody>[0]
) {
  return (
    <RequestNotificationsPanelFrame>
      <RequestNotificationsPanelBody {...props} />
    </RequestNotificationsPanelFrame>
  );
}
export function RequestNotificationsPanelFrame({
  children,
}: {
  children: ReactNode;
}) {
  return <Panel title="Уведомления">{children}</Panel>;
}
export function RequestNotificationsPanelBody({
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
    <>
      {data.manual
        .filter(({ visitId }) => visitId !== null)
        .map((item) => (
          <RequestContactTask
            key={item.id}
            id={'manual-contact-' + item.id}
            resolved={Boolean(item.resolvedAt)}
          >
            {item.resolvedAt ? (
              <small>
                {when.format(item.resolvedAt)}
                {item.resolution && ' · ' + item.resolution}
              </small>
            ) : (
              <Disclosure
                open={task === String(item.id) || undefined}
                title="Записать результат контакта"
              >
                <p>{item.reason}</p>
                <OfficeForm
                  action={officeAction}
                  submit="Записать результат"
                  protectChanges
                  resetOnSuccess
                  successLabel="Результат контакта записан."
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
                  <Field
                    name="manualAction"
                    label="Что сделать с задачей связи"
                    options={[
                      { value: '', label: 'Выберите…' },
                      {
                        value: 'retry',
                        label: 'Оставить для повторного контакта',
                      },
                      { value: 'resolve', label: 'Закрыть задачу' },
                    ]}
                    required
                  />
                  {active && (
                    <OfficeDateField
                      name="nextContactAt"
                      label="Следующий контакт, МСК"
                      withTime
                      initial={
                        overdue ? '' : datetimeField(request.nextContactAt)
                      }
                      hint="Если оставить поле пустым, текущий срок сохранится."
                    />
                  )}
                </OfficeForm>
              </Disclosure>
            )}
          </RequestContactTask>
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
    </>
  );
}
