import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import { visitLabels } from '../labels';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import { OfficeForm } from '../OfficeForm';
import { OfficeVisitTiming } from '../visits/OfficeVisitTiming';
import { officeAction } from '../office-actions';
import {
  datetimeField,
  Disclosure,
  Empty,
  Panel,
  Status,
  when,
} from '../office-ui';
import { blank } from './office-request-ui';

import type {
  RequestDetailData,
  RequestSnapshot,
  Crews,
  ActiveVisit,
} from './office-request-detail-types';

export function RequestVisitsPanel({
  data,
  active,
  activeCrews,
  visit,
  snapshot,
  request,
  admin,
  now,
}: {
  data: Pick<RequestDetailData, 'visits'>;
  active: boolean;
  activeCrews: Crews;
  visit: ActiveVisit | undefined;
  snapshot: RequestSnapshot;
  request: RequestDetailData['request'];
  admin: boolean;
  now: Date;
}) {
  const canConfirm =
    visit?.status === 'scheduled' &&
    visit.crewId &&
    visit.endsAt &&
    visit.endsAt > now &&
    visit.address &&
    visit.contact;
  return (
    <div id="visits">
      <Panel title="Выезды">
        {data.visits.length ? (
          <ul className="office-detail-list">
            {data.visits.map(({ visit, crew }) => (
              <li key={visit.id} id={'visit-' + visit.id} tabIndex={-1}>
                <div>
                  <strong>
                    {when.format(visit.startsAt)}
                    {visit.endsAt ? ' — ' + when.format(visit.endsAt) : ''}
                  </strong>
                  <small>{crew ?? 'Уточнить бригаду'}</small>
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
        {active &&
          (activeCrews.length ? (
            <Disclosure
              id="request-schedule"
              title={
                visit
                  ? 'Перенести выезд или сменить бригаду'
                  : 'Назначить выезд'
              }
            >
              <OfficeForm
                action={officeAction}
                protectChanges
                submit={
                  visit ? 'Изменить расписание выезда' : 'Назначить выезд'
                }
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
                  crew={String(
                    activeCrews.find(({ id }) => id === visit?.crewId)?.id ?? ''
                  )}
                  crews={[
                    blank,
                    ...activeCrews.map(({ id, name }) => ({
                      value: id,
                      label: name,
                    })),
                  ]}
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
          ) : (
            <p className="office-muted">
              {admin ? (
                <Link className="office-text-link" href="/admin/visits#crews">
                  Добавьте действующую бригаду в календаре, чтобы назначить
                  выезд.
                </Link>
              ) : (
                'Попросите администратора добавить действующую бригаду, чтобы назначить выезд.'
              )}
            </p>
          ))}
        {visit && active && (
          <div className="office-stack">
            <Disclosure title="Уточнить адрес и контакт">
              <OfficeForm
                action={officeAction}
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
                <p className="office-muted">
                  Дата, бригада и статус выезда сохранятся.
                </p>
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
                action={officeAction}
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
                action={officeAction}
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
      </Panel>
    </div>
  );
}
