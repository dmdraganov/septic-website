'use client';

import type { ReactNode } from 'react';
import { OfficeForm } from '../OfficeForm';
import { moscowTime } from '../../../domain/office-date';
import { clock, compactDay, when } from '../office-ui';
import { scheduleVisit } from './visit-actions';
import { visitFormTimes } from './visit-schedule-form';

export function VisitScheduleForm({
  children,
  visit,
  guest,
}: {
  children: ReactNode;
  visit?: { startsAt: Date; endsAt: Date | null; address: string | null };
  guest: boolean;
}) {
  return (
    <OfficeForm
      action={scheduleVisit}
      fieldDependencies={{
        visitDate: ['startsAt', 'endsAt'],
        visitEndDate: ['startsAt', 'endsAt'],
        separateEndDay: ['startsAt', 'endsAt'],
      }}
      submit={visit ? 'Перенести выезд' : 'Назначить выезд'}
      pendingLabel={visit ? 'Переносим выезд…' : 'Назначаем выезд…'}
      successLabel={visit ? 'Выезд перенесён.' : 'Выезд назначен.'}
      confirmationDetails={
        visit
          ? (data) => {
              const fields = Object.fromEntries(data);
              const { startsAt, endsAt } = {
                ...fields,
                ...visitFormTimes(fields),
              };
              if (!startsAt || !endsAt) return;
              const start = moscowTime(startsAt);
              const end = moscowTime(endsAt);
              if (
                visit.startsAt.getTime() === start.getTime() &&
                visit.endsAt?.getTime() === end.getTime()
              )
                return;
              const address = String(data.get('address') ?? '').trim();
              const previous = visit.endsAt
                ? when.formatRange(visit.startsAt, visit.endsAt)
                : when.format(visit.startsAt);
              const notification = guest
                ? 'Появится задача сообщить клиенту о переносе.'
                : 'Система поставит уведомление в очередь. Если доступного канала нет, появится задача связаться с клиентом.';
              const object =
                visit.address && visit.address !== address
                  ? `Адрес изменится с «${visit.address}» на «${address}».`
                  : `Объект — ${address}.`;
              return {
                description: `Было ${previous}. Станет ${when.formatRange(start, end)} по Москве. ${object} Выезд нужно подтвердить снова. ${notification}`,
                submit: `Перенести на ${compactDay.format(start)}, ${clock.format(start)}`,
              };
            }
          : undefined
      }
    >
      {children}
    </OfficeForm>
  );
}
