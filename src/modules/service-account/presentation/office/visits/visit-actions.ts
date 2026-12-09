'use server';

import z from 'zod';
import { requireRole } from '@/modules/auth/application/require-role';
import { OfficeError, staffRoles } from '@/shared/domain/office-operation';
import { addDays, isoDay } from '../../../domain/office-date';
import { busyVisitIntervals } from '../../../infra/office/visits.queries';
import { positiveId, token } from '../office-action-support';
import { runOfficeForm } from '../run-office-form';
import { visitFormTimes } from './visit-schedule-form';

export async function scheduleVisit(data: FormData) {
  for (const [field, value] of Object.entries(
    visitFormTimes(Object.fromEntries(data))
  )) {
    data.set(field, value);
  }
  return runOfficeForm(data, 'scheduleVisit');
}

export async function editVisitDetails(data: FormData) {
  return runOfficeForm(data, 'editVisitDetails');
}

export async function changeVisitStatus(data: FormData) {
  return runOfficeForm(data, 'visitStatus');
}

export async function officeVisitAvailability(
  date: string,
  currentVisit?: number,
  through?: string
) {
  await requireRole(await token(), staffRoles);
  const day = isoDay(z.string().parse(date));
  const end = through ? isoDay(z.string().parse(through)) : day;
  if (!day || !end || end < day || end > addDays(day, 30)) {
    throw new OfficeError('Укажите период выезда до 31 дня.');
  }
  const rows = await busyVisitIntervals(
    day,
    end,
    positiveId.optional().parse(currentVisit)
  );
  return rows.flatMap(({ id, startsAt, endsAt }) =>
    endsAt
      ? [{ id, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString() }]
      : []
  );
}
