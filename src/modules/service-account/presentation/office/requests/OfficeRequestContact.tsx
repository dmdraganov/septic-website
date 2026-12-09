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
import { assignRequest, changeRequestObject } from './request-actions';
import { RequestContactTask } from './RequestContactTask';
import { RequestContactForm } from './RequestContactForm';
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
} from './office-request-detail-types';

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
  snapshot,
  active,
  actorId,
  staff,
  recordOpen,
  contactDetails,
  back,
}: {
  request: RequestDetailData['request'];
  requestId: number;
  snapshot: RequestSnapshot;
  active: boolean;
  actorId: number;
  staff: Promise<Staff>;
  recordOpen?: boolean;
  contactDetails: ReactNode;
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
        {contactDetails}
      </dl>
      <Disclosure title="Уточнить объект заявки">
        <OfficeForm
          action={changeRequestObject}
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
              ? 'Назначить ответственного'
              : 'Изменить ответственного или срок'
          }
        >
          <OfficeForm
            action={assignRequest}
            protectChanges
            submit="Сохранить ответственного и срок"
          >
            <Hidden fields={{ ...snapshot, operation: 'assign' }} />
            <div className="office-grid office-grid-two">
              <AsyncRegion
                value={staff}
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
      <Disclosure
        id="request-contact"
        title="Записать контакт"
        open={recordOpen}
      >
        <RequestContactForm
          snapshot={snapshot}
          commandKey={randomUUID()}
          active={active}
          overdue={Boolean(
            request.nextContactAt && request.nextContactAt <= new Date()
          )}
          deadline={
            (request.nextContactAt && when.format(request.nextContactAt)) ||
            undefined
          }
          back={back}
        />
      </Disclosure>
    </>
  );
}

export function RequestNotificationsPanelFrame({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Panel id="request-notifications" title="Связь по выездам">
      {children}
    </Panel>
  );
}
export function RequestNotificationsPanelBody({
  data,
  task,
  snapshot,
  active,
  nextContactAt,
  staff,
  back,
}: {
  data: Pick<RequestDetailData, 'notices' | 'manual'>;
  task?: string;
  snapshot: RequestSnapshot;
  active: boolean;
  nextContactAt: Date | null;
  staff: Staff;
  back?: string;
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
                {item.visitAt && (
                  <p className="office-muted">
                    Выезд №{item.visitId} —{' '}
                    <time dateTime={item.visitAt.toISOString()}>
                      {when.format(item.visitAt)}, МСК
                    </time>
                  </p>
                )}
                <RequestContactForm
                  snapshot={snapshot}
                  commandKey={randomUUID()}
                  manualTask={{
                    id: item.id,
                    retryAt: item.retryAt,
                    retryAssigneeId: item.retryAssigneeId,
                  }}
                  staff={staff}
                  active={active}
                  overdue={Boolean(
                    nextContactAt && nextContactAt <= new Date()
                  )}
                  deadline={
                    (nextContactAt && when.format(nextContactAt)) || undefined
                  }
                  back={back}
                />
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
