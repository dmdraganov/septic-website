import type { ReactNode } from 'react';
import { randomUUID } from 'node:crypto';
import { visitLabels } from '../labels';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import { OfficeForm } from '../OfficeForm';
import { OfficeVisitTiming } from '../visits/OfficeVisitTiming';
import {
  changeVisitStatus,
  editVisitDetails,
  scheduleVisit,
} from '../visits/visit-actions';
import {
  datetimeField,
  Disclosure,
  Empty,
  Panel,
  Status,
  when,
} from '../office-ui';

import type {
  RequestDetailData,
  RequestSnapshot,
  ActiveVisit,
} from './office-request-detail-types';

export function RequestVisitsPanelFrame({ children }: { children: ReactNode }) {
  return <Panel title="Выезды">{children}</Panel>;
}
export function RequestVisitsPanelBody({
  data,
  active,
  visit,
  snapshot,
  request,
  now,
}: {
  data: Pick<RequestDetailData, 'visits'>;
  active: boolean;
  visit: ActiveVisit | undefined;
  snapshot: RequestSnapshot;
  request: RequestDetailData['request'];
  now: Date;
}) {
  const canConfirm =
    visit?.status === 'scheduled' &&
    visit.endsAt &&
    visit.endsAt > now &&
    visit.address &&
    visit.contact;
  return (
    <>
      {data.visits.length ? (
        <ul className="office-detail-list">
          {data.visits.map((visit) => (
            <li key={visit.id} id={'visit-' + visit.id} tabIndex={-1}>
              <div>
                <strong>
                  {when.format(visit.startsAt)}
                  {visit.endsAt ? ' — ' + when.format(visit.endsAt) : ''}
                </strong>
                {visit.address && <small>{visit.address}</small>}
                {visit.contact && <small>На объекте: {visit.contact}</small>}
                {visit.reason && <small>{visit.reason}</small>}
              </div>
              <Status
                tone={
                  visit.status === 'scheduled'
                    ? 'attention'
                    : visit.status === 'confirmed' ||
                        visit.status === 'completed'
                      ? 'good'
                      : 'neutral'
                }
              >
                {visitLabels[visit.status]}
              </Status>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>Выезды по этой заявке ещё не назначены.</Empty>
      )}
      {active && (
        <Disclosure
          id="request-schedule"
          title={visit ? 'Перенести выезд' : 'Назначить выезд'}
        >
          <OfficeForm
            action={scheduleVisit}
            protectChanges
            submit={visit ? 'Изменить расписание выезда' : 'Назначить выезд'}
            pendingLabel={visit ? 'Переносим выезд…' : 'Назначаем выезд…'}
            successLabel={
              visit ? 'Расписание выезда изменено.' : 'Выезд назначен.'
            }
            confirmation={
              visit
                ? 'Выезд нужно будет подтвердить снова. Клиент получит уведомление или появится задача связаться с ним.'
                : undefined
            }
          >
            <Hidden
              fields={{
                ...snapshot,
                operation: 'scheduleVisit',
                visitId: visit?.id,
                version: visit?.version,
                key: randomUUID(),
              }}
            />
            <OfficeVisitTiming
              startsAt={datetimeField(visit?.startsAt)}
              endsAt={datetimeField(visit?.endsAt)}
              visitId={visit?.id}
            />
            <Field
              name="contact"
              label="Контакт на объекте"
              initial={visit?.contact ?? request.phone}
              required
              maxLength={150}
            />
            <Field
              name="address"
              label="Адрес выезда"
              initial={visit?.address ?? request.address}
              required
              maxLength={255}
            />
            {visit && (
              <Field
                name="reason"
                label="Причина изменения"
                required
                maxLength={500}
              />
            )}
          </OfficeForm>
        </Disclosure>
      )}
      {visit && active && (
        <div className="office-stack">
          <Disclosure title="Уточнить адрес и контакт">
            <OfficeForm
              action={editVisitDetails}
              protectChanges
              submit="Сохранить адрес и контакт"
              pendingLabel="Сохраняем адрес и контакт…"
              successLabel="Адрес и контакт выезда сохранены."
            >
              <Hidden
                fields={{
                  ...snapshot,
                  operation: 'editVisitDetails',
                  visitId: visit.id,
                  version: visit.version,
                }}
              />
              <p className="office-muted">Дата и статус выезда сохранятся.</p>
              <Field
                name="address"
                label="Адрес выезда"
                initial={visit.address ?? request.address}
                required
                maxLength={255}
              />
              <Field
                name="contact"
                label="Контакт на объекте"
                initial={visit.contact ?? request.phone}
                required
                maxLength={150}
              />
            </OfficeForm>
          </Disclosure>
          {canConfirm && (
            <OfficeForm
              action={changeVisitStatus}
              submit="Подтвердить выезд"
              pendingLabel="Подтверждаем выезд…"
              successLabel="Выезд подтверждён."
              secondary
              inline
            >
              <Hidden
                fields={{
                  operation: 'visitStatus',
                  requestId: request.id,
                  visitId: visit.id,
                  version: visit.version,
                  status: 'confirmed',
                }}
              />
            </OfficeForm>
          )}
          <Disclosure
            title={
              visit.startsAt <= now
                ? 'Отменить или отметить несостоявшимся'
                : 'Отменить выезд'
            }
          >
            <OfficeForm
              action={changeVisitStatus}
              submit="Обновить статус выезда"
              confirmation="Клиент получит уведомление или появится задача связаться с ним."
            >
              <Hidden
                fields={{
                  operation: 'visitStatus',
                  requestId: request.id,
                  visitId: visit.id,
                  version: visit.version,
                }}
              />
              <Field
                name="status"
                label="Статус"
                options={[
                  { value: 'cancelled', label: 'Отменён' },
                  ...(visit.startsAt <= now
                    ? [{ value: 'missed', label: 'Не состоялся' }]
                    : []),
                ]}
                required
              />
              <Field name="reason" label="Причина" required maxLength={500} />
            </OfficeForm>
          </Disclosure>
        </div>
      )}
    </>
  );
}
