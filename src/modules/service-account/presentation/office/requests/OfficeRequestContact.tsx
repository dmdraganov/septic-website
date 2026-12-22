import type { ReactNode } from 'react';
import { randomUUID } from 'node:crypto';
import { OfficeDateField } from '../OfficeDateField';
import Link from 'next/link';
import { MapPin, Phone } from 'lucide-react';
import { CopyPhone } from './CopyPhone';
import styles from './request-detail.module.css';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import { OfficeForm } from '../OfficeForm';
import { OfficeActionDialog } from '../OfficeActionDialog';
import { assignRequest, changeRequestObject } from './request-actions';
import { RequestContactForm } from './RequestContactForm';
import { datetimeField, officeHref, Panel, when } from '../office-ui';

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
  return (
    <Panel id="request-message" title="Клиент">
      {children}
    </Panel>
  );
}
export function RequestContactPanelBody({
  request,
  requestId,
  clientHref,
  snapshot,
  contactDetails,
  back,
}: {
  request: RequestDetailData['request'];
  requestId: number;
  clientHref?: string;
  snapshot: RequestSnapshot;
  contactDetails: ReactNode;
  back: string;
}) {
  return (
    <>
      <div className={styles.client}>
        <span className={styles.avatar} aria-hidden>
          {request.name.trim().slice(0, 1).toUpperCase()}
        </span>
        <div>
          <strong>
            {clientHref ? (
              <Link href={clientHref}>{request.name}</Link>
            ) : (
              request.name
            )}
          </strong>
          <div className={styles.phone}>
            <a className="office-text-link" href={'tel:' + request.phone}>
              <Phone size={16} aria-hidden />
              {request.phone}
            </a>
            <CopyPhone phone={request.phone} />
          </div>
        </div>
      </div>
      <div className={styles.address}>
        <MapPin size={20} aria-hidden />
        <span>
          <span className="sr-only">Объект: </span>
          {[request.locality, request.address].filter(Boolean).join(', ') ||
            'Объект не указан'}
        </span>
        <OfficeActionDialog title="Уточнить объект заявки" variant="edit">
          <OfficeForm action={changeRequestObject} submit="Сохранить объект">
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
        </OfficeActionDialog>
      </div>
      {request.text && (
        <div className={styles.message}>
          <h3>Обращение клиента</h3>
          <p className="office-request-message">{request.text}</p>
        </div>
      )}
      <dl className={styles.details}>
        {contactDetails}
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
      </dl>
    </>
  );
}

type RequestActionProps = {
  request: RequestDetailData['request'];
  snapshot: RequestSnapshot;
  initiallyOpen: boolean;
};

function RequestContext({ request }: Pick<RequestActionProps, 'request'>) {
  return (
    <p className="office-pre-wrap">
      <span className="inline-meta">
        <strong>Заявка №{request.id}</strong>
        <strong>{request.name}</strong>
        <span>{request.phone}</span>
      </span>
      <br />
      Текущий срок:{' '}
      {request.nextContactAt
        ? `${when.format(request.nextContactAt)}, МСК`
        : 'не назначен'}
    </p>
  );
}

export function RequestAssignment({
  request,
  snapshot,
  initiallyOpen,
  staff,
  actorId,
}: RequestActionProps & { staff: Staff; actorId: number }) {
  return (
    <OfficeActionDialog
      id="request-assignment"
      initiallyOpen={initiallyOpen}
      title="Ответственный и срок контакта"
      variant={
        request.assigneeId === null && request.status !== 'new'
          ? 'primary'
          : 'secondary'
      }
      label={
        request.assigneeId === null
          ? 'Назначить'
          : 'Изменить ответственного и срок'
      }
    >
      <OfficeForm action={assignRequest} submit="Сохранить">
        <RequestContext request={request} />
        <Hidden fields={{ ...snapshot, operation: 'assign' }} />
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
      </OfficeForm>
    </OfficeActionDialog>
  );
}

export function RequestContactAction({
  request,
  snapshot,
  initiallyOpen,
  active,
  overdue,
  back,
  primary,
}: RequestActionProps & {
  active: boolean;
  overdue: boolean;
  back: string;
  primary: boolean;
}) {
  return (
    <OfficeActionDialog
      id="request-contact"
      title="Записать контакт"
      initiallyOpen={initiallyOpen}
      variant={primary ? 'primary' : 'secondary'}
    >
      <RequestContext request={request} />
      <RequestContactForm
        snapshot={snapshot}
        commandKey={randomUUID()}
        active={active}
        overdue={overdue}
        deadline={
          (request.nextContactAt && when.format(request.nextContactAt)) ||
          undefined
        }
        back={back}
      />
    </OfficeActionDialog>
  );
}
