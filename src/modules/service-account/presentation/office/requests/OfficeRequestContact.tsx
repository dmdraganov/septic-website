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
import { RequestContactForm } from './RequestContactForm';
import {
  datetimeField,
  Disclosure,
  officeHref,
  Panel,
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
